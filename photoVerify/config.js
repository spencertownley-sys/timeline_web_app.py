'use strict';

require('dotenv').config();

const config = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  maxImagesPerPage: parseInt(process.env.MAX_IMAGES_PER_PAGE || '20', 10),
  crawlDepth: parseInt(process.env.CRAWL_DEPTH || '1', 10),
  requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS || '1000', 10),
  port: parseInt(process.env.PORT || '3000', 10),
  dbPath: process.env.DB_PATH || './photoverify.db',
};

if (!config.anthropicApiKey) {
  console.warn('[config] Warning: ANTHROPIC_API_KEY is not set. Vision verification will fail.');
}

module.exports = config;
