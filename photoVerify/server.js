'use strict';

const express = require('express');
const path = require('path');
const { createScan, finishScan, getScan, listScans, insertResult, getResultsByScan, getScanStats } = require('./db');
const { crawl } = require('./crawler');
const { verifyImage, delay } = require('./verifier');
const config = require('./config');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// In-memory map of running scans for progress polling
const runningScans = new Map(); // scanId -> { total, done, errors }

// ── Routes ───────────────────────────────────────────────────────────────────

// Dashboard
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Scan detail page
app.get('/scan/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'report.html'));
});

// API: list scans
app.get('/api/scans', (req, res) => {
  try {
    res.json(listScans());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: start a new scan
app.post('/api/scan', async (req, res) => {
  const { url, depth, targetLocation } = req.body;
  if (!url) return res.status(400).json({ error: 'url is required' });

  const scanDepth = parseInt(depth, 10) || config.crawlDepth;
  const scanId = createScan(url, targetLocation, scanDepth);

  runningScans.set(scanId, { total: 0, done: 0, errors: 0 });
  res.json({ scanId });

  // Run asynchronously
  runScan(scanId, url, scanDepth, targetLocation).catch(err => {
    console.error('[server] Scan error:', err.message);
    finishScan(scanId, 'error');
    runningScans.delete(scanId);
  });
});

// API: scan progress
app.get('/api/scan/:id/progress', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const progress = runningScans.get(id);
  const scan = getScan(id);
  if (!scan) return res.status(404).json({ error: 'Scan not found' });

  res.json({
    status: scan.status,
    progress: progress || null,
  });
});

// API: scan details
app.get('/api/scan/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const scan = getScan(id);
  if (!scan) return res.status(404).json({ error: 'Scan not found' });

  const results = getResultsByScan(id);
  const stats = getScanStats(id);
  res.json({ scan, results, stats });
});

// API: export CSV
app.get('/api/scan/:id/export', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const scan = getScan(id);
  if (!scan) return res.status(404).json({ error: 'Scan not found' });

  const results = getResultsByScan(id);
  const rows = [
    ['page_url', 'image_url', 'caption', 'claimed_location', 'match', 'confidence', 'detected_location', 'reason', 'method'],
    ...results.map(r => [
      r.page_url, r.image_url, r.caption || '', r.claimed_location || '',
      r.match === null ? '' : r.match ? 'true' : 'false',
      r.confidence || '', r.detected_location || '', r.reason || '', r.method || '',
    ]),
  ];

  const csv = rows.map(row =>
    row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
  ).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="scan_${id}_report.csv"`);
  res.send(csv);
});

// ── Background scan runner ────────────────────────────────────────────────────

async function runScan(scanId, url, depth, targetLocation) {
  console.log(`[server] Starting scan #${scanId}: ${url} (depth=${depth})`);
  const progress = runningScans.get(scanId);

  let images;
  try {
    images = await crawl(url, depth, (pageUrl, pagesVisited) => {
      console.log(`[server] Crawling page ${pagesVisited}: ${pageUrl}`);
    });
  } catch (err) {
    console.error('[server] Crawl failed:', err.message);
    finishScan(scanId, 'error');
    runningScans.delete(scanId);
    return;
  }

  console.log(`[server] Scan #${scanId}: found ${images.length} images`);
  progress.total = images.length;

  for (const img of images) {
    const claimedLocation = targetLocation ||
      [img.caption, img.nearestHeading, img.alt, img.pageTitle].find(t => t && t.trim()) ||
      '(unknown)';

    let result;
    try {
      result = await verifyImage(img.src, claimedLocation);
    } catch (err) {
      console.error(`[server] Verify error for ${img.src}:`, err.message);
      result = {
        match: null, confidence: null,
        claimedLocation, detectedLocation: '', reason: `Error: ${err.message}`, method: 'error',
      };
      progress.errors++;
    }

    insertResult(scanId, {
      pageUrl:          img.pageUrl,
      imageUrl:         img.src,
      caption:          [img.caption, img.alt].filter(Boolean).join(' | ') || null,
      claimedLocation:  result.claimedLocation,
      match:            result.match,
      confidence:       result.confidence,
      detectedLocation: result.detectedLocation,
      reason:           result.reason,
      method:           result.method,
    });

    progress.done++;
    console.log(`[server] [${progress.done}/${progress.total}] ${result.match ? '✓' : '✗'} conf=${result.confidence} method=${result.method}`);

    await delay(config.requestDelayMs);
  }

  finishScan(scanId, 'done');
  runningScans.delete(scanId);
  console.log(`[server] Scan #${scanId} complete.`);
}

// ── Start ─────────────────────────────────────────────────────────────────────

const PORT = config.port;
app.listen(PORT, () => {
  console.log(`PhotoVerify running at http://localhost:${PORT}`);
});

module.exports = app;
