# PhotoVerify

AI-powered travel photo verification tool. Crawls websites and uses Claude vision to check whether destination photos actually match their claimed locations.

## How it works

1. **Crawl** — Playwright visits the target URL (and follows internal links up to the configured depth), extracting all images with their captions, headings, and alt text.
2. **EXIF check** — If the image contains GPS metadata, it's reverse-geocoded via OpenStreetMap Nominatim and compared against the claimed location text.
3. **Vision check** — The image is sent to Claude claude-sonnet-4-20250514 with the caption context. Claude analyzes architecture, landscape, signage, vegetation, and cultural cues to give a match verdict, detected location, confidence score (1–10), and reason.
4. **Report** — Results are stored in SQLite and displayed in a clean web UI with filtering, color-coded confidence badges, and CSV export.

## Setup

### 1. Install dependencies

```bash
cd photoVerify
npm install
```

### 2. Install Playwright browser

```bash
npx playwright install chromium
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env and add your Anthropic API key
```

### 4. Start the web server

```bash
npm start
```

Open **http://localhost:3000** in your browser.

## Web UI usage

1. Paste a travel website URL into the form
2. Optionally add the claimed location (e.g. "Paris, France") — if omitted, the tool uses image captions and page headings
3. Set crawl depth (1 = starting page only, 2 = starting page + linked pages, etc.)
4. Click **Start Scan** — a progress indicator tracks verification as it runs
5. View the detailed report with card grid, filters, and confidence scores
6. Export results as CSV

## CLI usage

```bash
node index.js --url https://example-travel-site.com --location "Paris, France" --depth 2
```

Options:
- `--url` — URL to crawl (required)
- `--location` — Claimed/target location override
- `--depth` — How many levels of internal links to follow (default: 1)

## Configuration

| Variable | Default | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | **Required.** Your Anthropic API key |
| `MAX_IMAGES_PER_PAGE` | 20 | Max images extracted per page |
| `CRAWL_DEPTH` | 1 | Default crawl depth |
| `REQUEST_DELAY_MS` | 1000 | Delay between API calls (rate limiting) |
| `PORT` | 3000 | Web server port |
| `DB_PATH` | ./photoverify.db | SQLite database file path |

## Project structure

```
photoVerify/
  index.js      ← CLI entry point
  server.js     ← Express web server
  crawler.js    ← Playwright crawler
  verifier.js   ← EXIF + Claude vision verification
  db.js         ← SQLite via better-sqlite3
  config.js     ← .env loader
  public/
    index.html  ← Dashboard
    report.html ← Scan detail report
    style.css   ← Shared styles
  .env.example
  package.json
  README.md
```

## Notes

- Images smaller than 200×200px (icons, logos) are skipped automatically
- SVGs and data URIs are skipped
- The crawler scrolls each page to trigger lazy-loaded images
- Internal links are capped at 20 per page to avoid runaway crawls
- All failures (image load errors, API errors) are logged and skipped gracefully
- EXIF-based verification is attempted first (free, instant, no API quota); vision is the fallback
