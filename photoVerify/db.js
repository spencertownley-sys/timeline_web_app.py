'use strict';

const Database = require('better-sqlite3');
const config = require('./config');

let _db = null;

function getDb() {
  if (_db) return _db;

  _db = new Database(config.dbPath);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');

  _db.exec(`
    CREATE TABLE IF NOT EXISTS scans (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      url         TEXT NOT NULL,
      location    TEXT,
      depth       INTEGER DEFAULT 1,
      started_at  TEXT NOT NULL,
      finished_at TEXT,
      status      TEXT NOT NULL DEFAULT 'running'
    );

    CREATE TABLE IF NOT EXISTS results (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      scan_id           INTEGER NOT NULL REFERENCES scans(id),
      page_url          TEXT NOT NULL,
      image_url         TEXT NOT NULL,
      caption           TEXT,
      claimed_location  TEXT,
      match             INTEGER,
      confidence        REAL,
      detected_location TEXT,
      reason            TEXT,
      method            TEXT,
      created_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_results_scan_id ON results(scan_id);
  `);

  return _db;
}

// ── Scans ──────────────────────────────────────────────────────────────────

function createScan(url, location, depth) {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO scans (url, location, depth, started_at, status)
     VALUES (?, ?, ?, datetime('now'), 'running')`
  );
  const info = stmt.run(url, location || null, depth || 1);
  return info.lastInsertRowid;
}

function finishScan(id, status = 'done') {
  const db = getDb();
  db.prepare(
    `UPDATE scans SET finished_at = datetime('now'), status = ? WHERE id = ?`
  ).run(status, id);
}

function getScan(id) {
  return getDb().prepare('SELECT * FROM scans WHERE id = ?').get(id);
}

function listScans() {
  return getDb().prepare(`
    SELECT s.*,
           COUNT(r.id)                              AS total_images,
           SUM(CASE WHEN r.match = 0 THEN 1 ELSE 0 END) AS mismatches
    FROM scans s
    LEFT JOIN results r ON r.scan_id = s.id
    GROUP BY s.id
    ORDER BY s.started_at DESC
  `).all();
}

// ── Results ────────────────────────────────────────────────────────────────

function insertResult(scanId, data) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO results
      (scan_id, page_url, image_url, caption, claimed_location, match,
       confidence, detected_location, reason, method)
    VALUES
      (@scanId, @pageUrl, @imageUrl, @caption, @claimedLocation, @match,
       @confidence, @detectedLocation, @reason, @method)
  `);
  return stmt.run({
    scanId,
    pageUrl:          data.pageUrl          || '',
    imageUrl:         data.imageUrl         || '',
    caption:          data.caption          || null,
    claimedLocation:  data.claimedLocation  || null,
    match:            data.match == null ? null : (data.match ? 1 : 0),
    confidence:       data.confidence       || null,
    detectedLocation: data.detectedLocation || null,
    reason:           data.reason           || null,
    method:           data.method           || null,
  }).lastInsertRowid;
}

function getResultsByScan(scanId) {
  return getDb().prepare('SELECT * FROM results WHERE scan_id = ? ORDER BY id').all(scanId);
}

function getScanStats(scanId) {
  return getDb().prepare(`
    SELECT
      COUNT(*)                                          AS total,
      SUM(CASE WHEN match = 0 THEN 1 ELSE 0 END)       AS mismatches,
      SUM(CASE WHEN match = 1 THEN 1 ELSE 0 END)       AS matches,
      AVG(confidence)                                   AS avg_confidence,
      SUM(CASE WHEN confidence >= 7 THEN 1 ELSE 0 END) AS high_conf,
      SUM(CASE WHEN confidence BETWEEN 4 AND 6 THEN 1 ELSE 0 END) AS mid_conf,
      SUM(CASE WHEN confidence <= 3 THEN 1 ELSE 0 END) AS low_conf
    FROM results WHERE scan_id = ?
  `).get(scanId);
}

module.exports = {
  getDb,
  createScan,
  finishScan,
  getScan,
  listScans,
  insertResult,
  getResultsByScan,
  getScanStats,
};
