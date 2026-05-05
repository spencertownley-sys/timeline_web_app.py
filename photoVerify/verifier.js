'use strict';

const Anthropic = require('@anthropic-ai/sdk');
const fetch = require('node-fetch');
const https = require('https');
const http = require('http');
const config = require('./config');

let _client = null;
function getClient() {
  if (!_client) {
    _client = new Anthropic({ apiKey: config.anthropicApiKey });
  }
  return _client;
}

/**
 * @typedef {Object} VerifyResult
 * @property {boolean|null} match
 * @property {number|null}  confidence
 * @property {string}       claimedLocation
 * @property {string}       detectedLocation
 * @property {string}       reason
 * @property {'exif'|'vision'|'error'} method
 */

/**
 * Verify whether an image matches its claimed location.
 * @param {string} imageUrl
 * @param {string} claimedLocation  - The text label / caption associated with the image
 * @returns {Promise<VerifyResult>}
 */
async function verifyImage(imageUrl, claimedLocation) {
  const base = {
    claimedLocation: claimedLocation || '(unknown)',
    detectedLocation: '',
    reason: '',
    match: null,
    confidence: null,
    method: 'error',
  };

  // ── Step 1: Try EXIF GPS ──────────────────────────────────────────────────
  try {
    const exifResult = await tryExifVerification(imageUrl, claimedLocation);
    if (exifResult) return exifResult;
  } catch (err) {
    console.warn(`[verifier] EXIF check failed for ${imageUrl}:`, err.message);
  }

  // ── Step 2: Claude Vision ─────────────────────────────────────────────────
  try {
    return await tryVisionVerification(imageUrl, claimedLocation);
  } catch (err) {
    console.error(`[verifier] Vision check failed for ${imageUrl}:`, err.message);
    return { ...base, reason: `Verification failed: ${err.message}` };
  }
}

// ── EXIF ────────────────────────────────────────────────────────────────────

async function tryExifVerification(imageUrl, claimedLocation) {
  // exifr works with Buffer
  let exifr;
  try {
    exifr = require('exifr');
  } catch {
    return null;
  }

  const buf = await fetchImageBuffer(imageUrl);
  if (!buf) return null;

  let gps;
  try {
    gps = await exifr.gps(buf);
  } catch {
    return null;
  }
  if (!gps || gps.latitude == null || gps.longitude == null) return null;

  const { latitude, longitude } = gps;

  // Reverse geocode via Nominatim
  const geoUrl = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`;
  const geoResp = await fetch(geoUrl, {
    headers: { 'User-Agent': 'PhotoVerify/1.0 (local-app)' },
    timeout: 8000,
  });
  if (!geoResp.ok) return null;

  const geo = await geoResp.json();
  const detectedLocation = geo.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

  // Loose text match between claimed and detected
  const claimed = (claimedLocation || '').toLowerCase();
  const detected = detectedLocation.toLowerCase();

  const claimedTokens = claimed.split(/[\s,]+/).filter(t => t.length > 3);
  const matchedTokens = claimedTokens.filter(t => detected.includes(t));
  const match = claimedTokens.length === 0
    ? null
    : matchedTokens.length / claimedTokens.length >= 0.4;

  const confidence = match ? 8 : 3;

  return {
    match,
    confidence,
    claimedLocation: claimedLocation || '(unknown)',
    detectedLocation,
    reason: `GPS coordinates (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) reverse-geocoded to: ${detectedLocation}`,
    method: 'exif',
  };
}

// ── Vision ──────────────────────────────────────────────────────────────────

async function tryVisionVerification(imageUrl, claimedLocation) {
  const buf = await fetchImageBuffer(imageUrl);
  const base64 = buf ? buf.toString('base64') : null;
  const mediaType = detectMediaType(imageUrl);

  const client = getClient();

  const userContent = [];

  if (base64 && mediaType) {
    userContent.push({
      type: 'image',
      source: { type: 'base64', media_type: mediaType, data: base64 },
    });
  } else {
    // Fall back to URL source if we couldn't fetch the buffer
    userContent.push({
      type: 'image',
      source: { type: 'url', url: imageUrl },
    });
  }

  userContent.push({
    type: 'text',
    text: `This photo is labeled as showing: "${claimedLocation || '(no label provided)'}". Does this image actually depict that location? Respond in JSON only: { "match": boolean, "confidence": number (1-10), "detectedLocation": string, "reason": string }`,
  });

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 512,
    system: 'You are a travel photo verification expert. Your job is to determine if a photo matches its claimed destination. Analyze visual cues like architecture, landscape, signage, vegetation, climate indicators, and cultural elements. Be precise and skeptical.',
    messages: [{ role: 'user', content: userContent }],
  });

  const raw = response.content[0]?.text || '';
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`Unexpected API response: ${raw.slice(0, 200)}`);
  }

  const parsed = JSON.parse(jsonMatch[0]);

  return {
    match:            typeof parsed.match === 'boolean' ? parsed.match : null,
    confidence:       typeof parsed.confidence === 'number' ? Math.min(10, Math.max(1, parsed.confidence)) : null,
    claimedLocation:  claimedLocation || '(unknown)',
    detectedLocation: parsed.detectedLocation || '',
    reason:           parsed.reason || '',
    method:           'vision',
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fetchImageBuffer(url) {
  return new Promise((resolve) => {
    try {
      const proto = url.startsWith('https') ? https : http;
      const req = proto.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 PhotoVerify/1.0',
          'Accept': 'image/*',
        },
        timeout: 15000,
      }, (res) => {
        if (res.statusCode !== 200) { resolve(null); return; }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', () => resolve(null));
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
    } catch {
      resolve(null);
    }
  });
}

function detectMediaType(url) {
  const lower = url.toLowerCase().split('?')[0];
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png'))  return 'image/png';
  if (lower.endsWith('.gif'))  return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  // Default to jpeg for unknown types
  return 'image/jpeg';
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { verifyImage, delay };
