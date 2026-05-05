'use strict';

const { chromium } = require('playwright');
const config = require('./config');

/**
 * @typedef {Object} ImageData
 * @property {string} src
 * @property {string} alt
 * @property {string} caption
 * @property {string} nearestHeading
 * @property {string} pageUrl
 * @property {string} pageTitle
 */

/**
 * Crawl a URL (and internal links up to `depth`) and extract image metadata.
 * @param {string} startUrl
 * @param {number} depth
 * @param {function(string, number): void} [onProgress]
 * @returns {Promise<ImageData[]>}
 */
async function crawl(startUrl, depth = 1, onProgress) {
  const browser = await chromium.launch({ headless: true });
  const visited = new Set();
  const allImages = [];

  try {
    const origin = new URL(startUrl).origin;
    await crawlPage(browser, startUrl, origin, depth, visited, allImages, onProgress);
  } finally {
    await browser.close();
  }

  return allImages;
}

async function crawlPage(browser, url, origin, depth, visited, allImages, onProgress) {
  if (visited.has(url)) return;
  visited.add(url);

  if (onProgress) onProgress(url, visited.size);

  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Scroll to trigger lazy-loaded images
    await autoScroll(page);

    // Wait a moment for any lazy images to settle
    await page.waitForTimeout(500);

    const pageTitle = await page.title();

    const images = await extractImages(page, url, pageTitle);
    allImages.push(...images);

    if (depth > 1) {
      const internalLinks = await page.evaluate((origin) => {
        return Array.from(document.querySelectorAll('a[href]'))
          .map(a => {
            try { return new URL(a.href).href; } catch { return null; }
          })
          .filter(href => href && href.startsWith(origin))
          .filter(href => !href.match(/\.(pdf|zip|docx?|xlsx?|png|jpe?g|gif|svg|ico|css|js)(\?|$)/i));
      }, origin);

      const uniqueLinks = [...new Set(internalLinks)].slice(0, 20); // cap at 20 per page

      for (const link of uniqueLinks) {
        if (!visited.has(link)) {
          await delay(config.requestDelayMs);
          await crawlPage(browser, link, origin, depth - 1, visited, allImages, onProgress);
        }
      }
    }
  } catch (err) {
    console.error(`[crawler] Error crawling ${url}:`, err.message);
  } finally {
    await page.close();
  }
}

async function extractImages(page, pageUrl, pageTitle) {
  const maxImages = config.maxImagesPerPage;

  const images = await page.evaluate((maxImages) => {
    const results = [];

    const imgs = Array.from(document.querySelectorAll('img'));

    for (const img of imgs) {
      if (results.length >= maxImages) break;

      // Skip tiny images (icons/logos)
      const w = img.naturalWidth || img.width || img.clientWidth;
      const h = img.naturalHeight || img.height || img.clientHeight;
      if (w > 0 && h > 0 && (w < 200 || h < 200)) continue;

      // Resolve src (handle lazy loading attributes)
      const src = img.src || img.dataset.src || img.dataset.lazySrc ||
                  img.getAttribute('data-original') || img.getAttribute('data-lazy') || '';

      if (!src) continue;
      if (src.startsWith('data:')) continue;
      if (src.endsWith('.svg') || src.includes('.svg?')) continue;

      const alt = img.alt || '';

      // Find nearest figcaption or caption
      let caption = '';
      const figure = img.closest('figure');
      if (figure) {
        const figcap = figure.querySelector('figcaption');
        if (figcap) caption = figcap.textContent.trim();
      }
      if (!caption) {
        // Look for sibling/nearby caption elements
        const parent = img.parentElement;
        if (parent) {
          const capEl = parent.querySelector('.caption, .wp-caption-text, [class*="caption"]');
          if (capEl) caption = capEl.textContent.trim();
        }
      }

      // Find nearest heading above the image
      let nearestHeading = '';
      let el = img.parentElement;
      let searched = 0;
      while (el && searched < 10) {
        // Look backwards through siblings
        let sibling = el.previousElementSibling;
        while (sibling) {
          if (/^H[1-4]$/i.test(sibling.tagName)) {
            nearestHeading = sibling.textContent.trim();
            break;
          }
          sibling = sibling.previousElementSibling;
        }
        if (nearestHeading) break;

        // Also check if heading is a parent
        if (/^H[1-4]$/i.test(el.tagName)) {
          nearestHeading = el.textContent.trim();
          break;
        }
        el = el.parentElement;
        searched++;
      }
      if (!nearestHeading) {
        // Fallback: first h1 on the page
        const h1 = document.querySelector('h1');
        if (h1) nearestHeading = h1.textContent.trim();
      }

      results.push({ src, alt, caption, nearestHeading });
    }

    return results;
  }, maxImages);

  return images.map(img => ({
    src: img.src,
    alt: img.alt,
    caption: img.caption,
    nearestHeading: img.nearestHeading,
    pageUrl,
    pageTitle,
  }));
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let totalHeight = 0;
      const distance = 400;
      const timer = setInterval(() => {
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= document.body.scrollHeight || totalHeight > 15000) {
          clearInterval(timer);
          window.scrollTo(0, 0);
          resolve();
        }
      }, 100);
    });
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { crawl };
