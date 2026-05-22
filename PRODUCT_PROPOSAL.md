# Princess Cruises Timetables — Product Proposal

**Working title:** Princess Timetables
**Author:** Product / Engineering
**Status:** Draft v1
**Last updated:** 2026-05-22
**Reference inspiration:** [cruisetimetables.com](https://www.cruisetimetables.com/)

---

## 1. Executive Summary

We propose building **Princess Timetables**, a dedicated schedule-discovery website for the Princess Cruises fleet. The site mirrors the proven information architecture of cruisetimetables.com — letting users browse cruises by departure port, destination, ship, or port-of-call calendar — but is scoped exclusively to Princess Cruises' 17-ship fleet and wrapped in a clean, restrained brand expression aligned with Princess's identity ("Come Back New").

The site is **schedule-first, not booking-first**. The primary user goal is *"tell me which Princess ship is where, and when."* Booking and pricing are handled by deep-link handoff to princess.com. By focusing exclusively on schedule data, we can deliver a faster, more comprehensive, and more shareable product than the generic multi-line aggregators that currently dominate this niche.

### Why now
- Princess's 2026 deployment is its largest ever (Alaska 8 ships / ~180 departures; Europe 5 ships / 222 voyages / 59 unique itineraries; AU/NZ/SP 3 ships / 62 departures).
- Existing schedule sites (cruisetimetables.com, cruisemapper.com) are unaffiliated, ad-heavy, and frequently stale.
- Owned schedule discovery captures high-intent SEO traffic that currently leaks to third parties, and feeds it directly into the princess.com booking funnel.

### What success looks like (12 months post-launch)
- Top-3 Google ranking for the long-tail patterns *"\<ship name\> itinerary 2027"*, *"cruises from \<port\> Princess"*, *"\<port\> cruise ship schedule Princess"*.
- ≥ 8% click-through from a schedule page to a princess.com booking deep link.
- ≥ 25% of sessions return within 30 days (planning behavior is repeat-heavy).

---

## 2. Background & Opportunity

### 2.1 What cruisetimetables.com does well
The reference site organizes its catalog into **four parallel entry points**, each surfacing the same underlying schedule data through a different lens:

1. **Cruises From** — pick a departure port, see every sailing leaving from it.
2. **Cruises To** — pick a destination region (Alaska, Mediterranean, etc.), see matching sailings.
3. **Cruise Ships** — pick a ship, see every sailing it operates.
4. **Port Schedules** — pick a port + date, see which ships are calling that day.

Cross-cutting search filters: sail month, destination, departure port, port of call, cruise ship, duration, one-way ("open-jaw"), and charter cruises. Itineraries are rendered as text strings like *"Copenhagen, Denmark (27 Aug 1300–2100)"* — date, arrival time, departure time.

### 2.2 Where the reference site falls short
- Generic 2000s-era UI, ad-laden, poor mobile experience.
- Multi-line scope means Princess-specific filters (Sphere class vs. Royal class, MedallionClass features, North to Alaska program, etc.) are absent.
- No semantic linking between ports, regions, ships, and onboard experiences.
- No personalization, saved searches, or alerts.
- Schedule data is text-only — no map, no calendar heatmap.

### 2.3 Our wedge
By going **narrow (Princess only) and deep (richer per-ship/per-port context)**, we can ship a better product on a smaller surface area, and we own the data source directly rather than scraping.

---

## 3. Goals & Non-Goals

### 3.1 Goals
- Replicate every discovery pattern of cruisetimetables.com, scoped to Princess.
- Make every cruise, ship, port, and date a stable, shareable URL.
- Drive qualified handoff traffic into the princess.com booking flow.
- Be the canonical reference for *"where is \<Princess ship\> on \<date\>?"*

### 3.2 Non-Goals (v1)
- Booking, payment, or cabin selection (deep-link to princess.com).
- Non-Princess cruise lines.
- Live AIS ship-tracking (consider for v2).
- User reviews / community / forum.
- Account system beyond saved-search/alert email capture.

---

## 4. Target Users & Jobs-to-be-Done

| Persona | JTBD | Primary entry point |
|---|---|---|
| **The Researcher** (planning 6–18 months out) | "Compare itineraries across ships and seasons." | Cruises To / Cruises From |
| **The Loyalist** (Captain's Circle Elite, sails 2+/yr) | "What's *Sun Princess* doing next October?" | Cruise Ships → ship page |
| **The Port Spotter / Shore Excursion Op** | "Which Princess ships are in Juneau on July 14?" | Port Schedules |
| **The Repositioning Hunter** | "Find one-way transatlantic / world cruise segments." | Search → open-jaw filter |
| **The Travel Agent** | "Pull a quick schedule for a client conversation." | Direct deep links / search |

---

## 5. Information Architecture

```
/                                          Home
/cruises-from/<port-slug>                  e.g. /cruises-from/fort-lauderdale
/cruises-to/<region-slug>                  e.g. /cruises-to/alaska
/ships                                     Fleet index
/ships/<ship-slug>                         e.g. /ships/sun-princess
/ships/<ship-slug>/<yyyy>                  Annual itinerary for a ship
/ports                                     Port index (A–Z)
/ports/<port-slug>                         Port profile + calendar
/ports/<port-slug>/<yyyy-mm-dd>            "Who's in port on this day"
/cruises/<cruise-id>                       Single sailing detail
/search                                    Advanced search (mirrors source-site form)
/regions                                   Region index (Alaska, Caribbean, Europe, AU/NZ, Asia, Panama Canal, World, Transatlantic, Mexican Riviera, Hawaii, South America/Antarctica)
/about, /data, /contact, /sitemap.xml      Standard pages
```

Every page is a stable, indexable URL. All slugs are kebab-case, lowercase, ASCII-folded.

---

## 6. Feature Specification (Page by Page)

### 6.1 Home (`/`)
- Hero: simple Princess-blue header, single search component with four tabs: **From · To · Ship · Port on a Date**.
- "Featured Sailings" rail — editorially curated (e.g., 2027 World Cruise, Northern Lights, New ship debuts).
- "Find your ship" — 17 ship tiles in a grid (image, class, gross tonnage, year, capacity, current region).
- "Top departure ports" rail — FLL, Galveston, Seattle, Vancouver, LA, Southampton, Civitavecchia, Sydney, Tokyo.
- "Top destinations" rail — Alaska, Caribbean, Mediterranean, Northern Europe, AU/NZ, Japan, Panama Canal, World.

### 6.2 Cruises From `<port>` (`/cruises-from/<slug>`)
- H1: *Princess Cruises from Fort Lauderdale*.
- Filter rail (sticky, mobile-collapsible): Sail month, Destination region, Ship, Duration, One-way only, Sort (Date / Duration / Ship).
- Results table:
  - Sail date · Nights · Ship · Itinerary preview (first 3 ports + "…") · Ending port · CTA "View itinerary →"
- Pagination at 50/page, cursor-based.
- Footer module: Map of itineraries leaving from this port; FAQ ("How do I get to Port Everglades?"); related ports nearby.

### 6.3 Cruises To `<region>` (`/cruises-to/<slug>`)
- Same shell as 6.2, filtered to a destination region rather than a departure port.
- Region descriptor: best months, typical durations, ports of call commonly included, Princess's regional positioning notes.

### 6.4 Ship index (`/ships`) and Ship detail (`/ships/<slug>`)
- Index: 17 ships in a sortable grid (class, year, capacity, gross tonnage, current region).
- Detail page sections:
  - Ship vitals (capacity, crew, length, tonnage, class, year, refurb, registry).
  - **Current deployment** — "Right now: \<region\>. Next port: \<port\> on \<date\>." (driven by deployment table; not live AIS in v1.)
  - **Upcoming sailings** — paginated list, default 12 months forward.
  - **Year tabs** — 2026 · 2027 · 2028 (when published).
  - Onboard experience callouts (signature venues, MedallionClass, accessibility).
  - Photo gallery + deck plan link (deep-link to princess.com).

### 6.5 Port index (`/ports`) and Port detail (`/ports/<slug>`)
- Index: A–Z, with continent/country chips and search-as-you-type.
- Detail page sections:
  - **Port calendar** — month grid; each cell shows the number of Princess ships calling that day. Click a cell → drill to `/ports/<slug>/<date>`.
  - "Princess ships calling here in the next 90 days" — chronological list.
  - Port profile: terminal location, getting there, time zone, currency, language, typical shore-time, local notes (curated, short).
  - Linked "Cruises From this port" (if homeport) and "Cruises calling here" lists.

### 6.6 Port-on-a-date (`/ports/<slug>/<yyyy-mm-dd>`)
- "On 14 July 2027, these Princess ships are in Juneau":
  - Per ship: arrive HHMM · depart HHMM · cruise this is part of (link).
- Day navigation (← prev / next →) and "jump to date" picker.

### 6.7 Cruise detail (`/cruises/<cruise-id>`)
The most important page for handoff. Per sailing:
- Title: *7-Night Voyage of the Glaciers · Sun Princess · Sep 14, 2027*.
- Itinerary table: Day · Date · Port · Country · Arrive · Depart · Notes (scenic cruising, sea day, tendered).
- Map (Leaflet/MapLibre) showing the route.
- Pricing: "From $X pp" if available via Princess feed; otherwise hide field entirely (do not fabricate).
- Primary CTA: **Check availability on princess.com** (deep link with UTM).
- Secondary CTAs: Add to calendar (.ics), Share, Save (email capture).
- Cross-sells: other sailings of the same ship, other sailings of the same itinerary, other ships sailing the same dates.

### 6.8 Advanced Search (`/search`)
Mirrors the reference site's form, with Princess scope:
- Sail month (dropdown of next 36 months + "Any")
- Destination region (multi-select)
- Departure port (multi-select)
- Arrival port (multi-select)
- Open-jaw / one-way only (checkbox)
- Port of call (typeahead)
- Ship (multi-select; grouped by ship class)
- Duration (range slider: 3–120 nights)
- Charter cruise (checkbox)
- Sort by Date / Duration / Ship / Price-from
- Results: same table component as 6.2/6.3, with shareable URL state (all filters in querystring).

---

## 7. Data Model

```text
Ship           id, slug, name, class, year_built, last_refurb,
               gross_tonnage, length_m, beam_m, capacity_double,
               capacity_max, crew, registry, hero_image, photos[]

Port           id, slug, name, city, country, region, lat, lng,
               timezone, terminal_name, terminal_address,
               is_homeport, profile_md, hero_image

Region         id, slug, name, parent_region_id, description_md

Cruise         id, slug, ship_id, sail_date, return_date, nights,
               departure_port_id, arrival_port_id, region_id,
               is_one_way, is_charter, price_from_usd, name,
               booking_url, last_synced_at, source_record_hash

PortCall       cruise_id, sequence, date, port_id, arrive_hhmm,
               depart_hhmm, is_scenic_cruising, is_sea_day,
               is_tendered, notes

Deployment     ship_id, season, region_id, homeports[]   # editorial overlay
```

### Notes
- `arrive_hhmm` / `depart_hhmm` are nullable to model the reference site's *d1600* (depart only) and *a0800* (arrive only) cases.
- `source_record_hash` lets us detect changes idempotently on each sync.
- All times are stored UTC + local; rendered local by default.

---

## 8. Data Sourcing & Pipeline

### 8.1 Source of truth
- **Primary:** Princess Cruises' internal deployment/itinerary system, accessed via a partner API or nightly CSV/JSON drop. This is the critical authorization to negotiate before any engineering work begins — an unaffiliated scrape would be brittle and legally risky for a Carnival Corp.-owned brand site.
- **Fallback during partnership negotiation:** Manually curated YAML for the 17 ships × 36 months (≈ 1,200 sailings) to prove the front-end on real data.

### 8.2 Sync pipeline
```
Princess feed  →  ETL (Python)  →  Normalized Postgres  →
        Build-time export (JSON)  →  Static site (Next.js ISR)
```
- Nightly full reconcile + 15-minute incremental for next-30-day window.
- Every itinerary change emits a webhook to invalidate the relevant ISR pages and to fire alert emails to users who saved that sailing.

### 8.3 Editorial layer
- Port profiles, region overviews, ship narrative copy — managed in a headless CMS (Sanity or Contentful). Editors never touch schedule rows.

---

## 9. Branding

Constraint from the brief: *simple branding, Princess Cruises in mind*. Interpretation:

- **Palette:** Princess deep navy `#003C71` (primary), white, warm sand `#E9DFCE` (accent), single CTA color (Princess gold `#C9A961`) used sparingly.
- **Type:** A clean humanist sans (Inter or Princess's house font if available under license) for UI; a restrained serif (Source Serif) for ship/port narrative copy.
- **Logo lockup:** Wordmark only — *"Princess Timetables"* — with a small ship-silhouette glyph. No photographic imagery in the chrome; photos live inside cards.
- **Voice:** Calm, factual, helpful. Not promotional. The Princess sales site exists for that.
- **Density:** Tables-first, generous whitespace, no carousels, no autoplay video.
- **Co-branding footer:** *"A Princess Cruises planning tool. For pricing and booking, visit princess.com."*

---

## 10. Technical Architecture

### 10.1 Stack
- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind, shadcn/ui.
- **Rendering:** Mostly ISR — every cruise/ship/port page is a static page revalidated on data change. `/search` is client-side over a prebuilt search index.
- **Search index:** Typesense or Meilisearch — small (<10MB) index of all sailings keyed by every filter dimension. Hosted single-tenant.
- **DB:** Postgres (Supabase or RDS) for the normalized model; read-replica for the ETL.
- **CMS:** Sanity for editorial overlays.
- **Maps:** MapLibre GL with a Princess-tuned style; no Google Maps dependency.
- **Hosting:** Vercel (or AWS Amplify if Carnival IT prefers AWS).
- **Email (alerts):** Resend or AWS SES.
- **Analytics:** Adobe Analytics (if standardized in Carnival stack) + a lightweight server-side event pipe to BigQuery/Snowflake for product analysis.

### 10.2 Why static-first
Schedule data changes daily at most, and a single sailing page must be fast and SEO-friendly. ISR gives us second-class load times, trivial scalability, and stale-while-revalidate for free.

### 10.3 API
A small read-only public JSON API at `/api/v1/{ships,ports,cruises,port-calls}` to support partners (travel agents, port authorities). Rate-limited, no auth in v1.

---

## 11. Search & Filtering — Specifics

| Filter | UI | Index field | Notes |
|---|---|---|---|
| Sail month | Month picker | `sail_date` (YYYYMM) | "Any" supported |
| Destination region | Multi-checkbox | `region_id` | Includes nested sub-regions |
| Departure port | Typeahead multi | `departure_port_id` | |
| Arrival port | Typeahead multi | `arrival_port_id` | Auto-enables one-way |
| Port of call | Typeahead | `port_call.port_id` | Matches any stop |
| Ship | Multi-select, grouped by class | `ship_id` | |
| Duration | Range slider | `nights` | 3–120 |
| One-way | Toggle | `is_one_way` | |
| Charter | Toggle | `is_charter` | Off by default |

All filter state is serialized into the URL (`?from=fll&ship=sun-princess&month=2027-09`) so any search is shareable and bookmarkable.

---

## 12. SEO Strategy

- Static URLs at every level of the IA.
- `Schema.org/TouristTrip` and `Schema.org/Cruise` JSON-LD on every cruise page.
- `Schema.org/Place` on port pages with coordinates.
- Auto-generated sitemap (sailings + ships + ports + regions); ping search engines on cruise changes.
- Internal linking: each cruise page links to its ship, its region, every port of call, and "next sailing of the same itinerary."
- Long-tail content templates: *"Cruises from \<port\> in \<month\> \<year\>"* as filterable but indexable URLs (`/cruises-from/<port>/<yyyy-mm>`).
- Canonical handling: filtered search URLs use `noindex,follow` to avoid duplicate-content cannibalization; cruise/ship/port hubs use `index,follow`.

---

## 13. Accessibility & Performance

- WCAG 2.2 AA baseline. Color contrast ≥ 4.5:1 across the navy palette.
- Keyboard-navigable filter rail and calendar.
- Screen-reader semantics on the itinerary table (`<th scope="row">`, port-call summaries).
- Performance budgets:
  - LCP ≤ 1.8s on a moderate 4G connection (cruise detail page).
  - Total JS ≤ 150KB gzipped on cruise/ship/port pages.
  - No client-side rendering for primary content.

---

## 14. Analytics & KPIs

| KPI | Target (12 mo) | Source |
|---|---|---|
| Monthly organic sessions | 250k | GA/Adobe |
| Schedule → princess.com CTR | ≥ 8% | UTM-tagged outbound |
| Bookings attributed (last non-direct) | $5M GBV | Princess attribution stack |
| Save-cruise / alert sign-ups | 30k cumulative | Internal |
| Returning-user share at 30d | ≥ 25% | Cohort analysis |
| Indexed pages | 8k+ | GSC |

Event taxonomy: `search_performed`, `filter_changed`, `cruise_viewed`, `cruise_saved`, `outbound_book_click`, `port_calendar_day_clicked`, `ics_downloaded`.

---

## 15. Roadmap

### Phase 0 — Discovery & Data (Weeks 1–4)
- Confirm Princess data-feed access; agree on schema and SLA.
- Brand sign-off with Princess marketing.
- Hi-fi designs for the 7 page templates.
- Seed dataset (17 ships × 24 months) loaded into Postgres.

### Phase 1 — Read-only MVP (Weeks 5–12)
- Pages: Home, Ship detail, Port detail (no calendar yet), Cruise detail, Cruises From, Cruises To.
- Static export, ISR.
- Outbound booking deep-link with UTM.
- Sitemap + JSON-LD.
- **Launch gate:** Lighthouse ≥ 95 on cruise detail, all 17 ships present, ≥ 95% of next-12-month sailings indexed.

### Phase 2 — Search, Calendar, Alerts (Weeks 13–20)
- Advanced search (`/search`) with all filters.
- Port calendar and port-on-a-date pages.
- Saved-search + email alerts (signed-token unsubscribe, no account required).
- `.ics` calendar export.

### Phase 3 — Polish & Partnerships (Weeks 21–28)
- Public read-only API.
- Editorial port profiles for top 50 ports.
- Embeddable widgets for travel-agent partners.
- Welsh / Spanish / Japanese localization (top non-English markets for Princess).

### Phase 4 (post-launch consideration)
- Live ship-tracking via AIS.
- Personalization (e.g., "ships you've sailed before").
- Onboard-during-cruise companion view.

---

## 16. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Princess data feed delayed or denied | Med | High | Phase 0 gate; manual seed dataset as fallback to keep design+build moving. |
| Schedule drift between site and princess.com | Med | High | Nightly reconcile + 15-min incremental for near-term window; "Last verified" timestamp visible on every cruise page. |
| Cannibalizing princess.com SEO | Low | Med | Coordinate with princess.com SEO team on canonical strategy; site exists to *funnel into* princess.com, not compete. |
| Brand misalignment | Low | Med | Single design review with Princess brand custodian at end of Phase 0. |
| Map/asset licensing | Low | Low | MapLibre + OSM tiles; in-house photography from Princess marketing library. |
| Travel-agent partner backlash | Low | Low | Public API + co-branded widgets explicitly support agents. |

---

## 17. Open Questions

1. Who at Princess / Carnival Corp. owns the schedule data feed, and what's the contract path?
2. Do we surface "From $X" pricing on cruise pages, or stay strictly schedule-only? (Pricing freshness risk vs. conversion lift.)
3. Should saved-search alerts require a Princess account (SSO with Captain's Circle), or stand alone with email-only?
4. Is there an existing Princess design system we should consume, or do we tokenize from princess.com?
5. Hosting: Vercel vs. AWS — what does Carnival IT prefer for security review?
6. v1 languages: English-only at launch, or include Spanish given Caribbean/LATAM share?

---

## 18. Appendix A — Mapping to cruisetimetables.com Features

| Reference feature | Princess Timetables equivalent | Status |
|---|---|---|
| Cruises From section | `/cruises-from/<port>` | ✅ Phase 1 |
| Cruises To section | `/cruises-to/<region>` | ✅ Phase 1 |
| Cruise Ships section | `/ships`, `/ships/<slug>` | ✅ Phase 1 |
| Port Schedules section | `/ports`, `/ports/<slug>`, `/ports/<slug>/<date>` | ✅ Phase 2 |
| Search: sail month | Filter | ✅ Phase 2 |
| Search: destination | Filter | ✅ Phase 2 |
| Search: departure port | Filter | ✅ Phase 2 |
| Search: port of call | Filter | ✅ Phase 2 |
| Search: cruise ship | Filter | ✅ Phase 2 |
| Search: duration | Filter | ✅ Phase 2 |
| Search: open-jaw / one-way | Filter | ✅ Phase 2 |
| Search: charter cruises | Filter | ✅ Phase 2 |
| Itinerary text with arrive/depart times | Itinerary table on cruise page | ✅ Phase 1 |
| Port calendar (which ships on what day) | Port-on-a-date page + month grid | ✅ Phase 2 |
| Year/month/day port schedule views | Calendar drill-down | ✅ Phase 2 |

---

## 19. Appendix B — Princess Fleet (v1 ship coverage)

Sphere class: Sun Princess, Star Princess.
Royal class: Royal, Regal, Majestic, Sky, Enchanted, Discovery.
Later Grand class: Caribbean, Crown, Emerald, Ruby.
Original Grand class: Grand, Golden¹, Sapphire, Diamond.
Coral class: Coral, Island.

¹ Include / exclude per active fleet roster at build time.

All 17 active ships render the same template; deck-plan and onboard-experience modules are data-driven.
