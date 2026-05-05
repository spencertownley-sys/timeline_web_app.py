'use strict';

const { program } = require('commander');
const config = require('./config');
const { crawl } = require('./crawler');
const { verifyImage, delay } = require('./verifier');
const { createScan, finishScan, insertResult } = require('./db');

program
  .name('photoverify')
  .description('AI-powered travel photo location verifier')
  .option('--url <url>', 'URL to crawl')
  .option('--location <location>', 'Claimed/target location (e.g. "Paris, France")')
  .option('--depth <n>', 'Crawl depth', String(config.crawlDepth))
  .parse(process.argv);

const opts = program.opts();

if (!opts.url) {
  console.error('Error: --url is required');
  process.exit(1);
}

const targetUrl  = opts.url;
const location   = opts.location || '';
const depth      = parseInt(opts.depth, 10) || 1;

(async () => {
  console.log(`\nPhotoVerify CLI`);
  console.log(`───────────────────────────────`);
  console.log(`URL:      ${targetUrl}`);
  console.log(`Location: ${location || '(auto-detect from captions)'}`);
  console.log(`Depth:    ${depth}`);
  console.log('');

  const scanId = createScan(targetUrl, location, depth);
  console.log(`Scan #${scanId} created.\n`);

  let pagesVisited = 0;
  console.log('Crawling...');
  const images = await crawl(targetUrl, depth, (pageUrl, n) => {
    pagesVisited = n;
    process.stdout.write(`\r  Pages visited: ${n}  (latest: ${pageUrl.slice(0, 60)})`);
  });
  console.log(`\n\nFound ${images.length} images across ${pagesVisited} page(s).\n`);

  let done = 0;
  let mismatches = 0;

  for (const img of images) {
    const claimedLocation = location ||
      [img.caption, img.nearestHeading, img.alt, img.pageTitle].find(t => t && t.trim()) ||
      '(unknown)';

    process.stdout.write(`[${done + 1}/${images.length}] Verifying: ${img.src.slice(0, 70)}...`);

    let result;
    try {
      result = await verifyImage(img.src, claimedLocation);
    } catch (err) {
      result = {
        match: null, confidence: null,
        claimedLocation, detectedLocation: '', reason: `Error: ${err.message}`, method: 'error',
      };
    }

    const icon = result.match === true ? '✓' : result.match === false ? '✗' : '?';
    const confStr = result.confidence != null ? `conf=${result.confidence}/10` : 'conf=?';
    console.log(` ${icon} [${confStr}] method=${result.method}`);

    if (result.match === false) {
      mismatches++;
      console.log(`  Claimed:  ${result.claimedLocation}`);
      console.log(`  Detected: ${result.detectedLocation}`);
      console.log(`  Reason:   ${result.reason}`);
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

    done++;
    await delay(config.requestDelayMs);
  }

  finishScan(scanId, 'done');

  console.log('\n───────────────────────────────');
  console.log(`Scan complete.`);
  console.log(`Total images: ${done}`);
  console.log(`Mismatches:   ${mismatches} (${done > 0 ? Math.round(mismatches / done * 100) : 0}%)`);
  console.log(`\nView full report: npm start  →  http://localhost:${config.port}/scan/${scanId}`);
})().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
