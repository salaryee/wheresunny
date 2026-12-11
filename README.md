# WhereSunny ☀️

**Find your clearest week to travel.** Weekly weather, not monthly averages — 246 destinations, 52 weeks,
10 years of real NASA weather data.

Live target: **https://wheresunny.app**

---

## What it does

Most weather sites answer “what is October like in Lisbon?”. WhereSunny answers the question travellers
actually have: **which week of the year should I go?** The home screen opens with the month people are booking —
where everyone goes that month, whether it is their busy season, and whether it rains — then search for any city;
a tap lands on that city's clearest week in that month. City pages show the whole year as a 52-week heatmap, and
any two cities can be compared week-for-week.

- **52 weekly bins per destination** (week 1 = Jan 1–7 … week 52 = Dec 24–31), each averaged over 10 years (~70 samples).
- **Rainy days, not millimetres** — “7일 중 비 오는 날 0.6일”: the share of days with ≥1.0 mm precipitation × 7.
- **Weather fit (0–100)** — 60% dryness + 27% temperature comfort + 13% humidity comfort, shown as a plain state
  first (☀️ 아주 맑음 / 🌤️ 대체로 맑음 / ⛅ 맑다 흐렸다 / 🌧️ 비 잦음) and the score second. Rainy days read as
  everyday language ("7일 중 하루 정도"), never "0.6일".
- **Grade by the sky, not the thermometer** — the 4 grades cut on rainy days per week (≤1 / ≤2 / ≤3.5 / more),
  with a guard so a 36 °C+ or freezing week is never sold as ☀️ 아주 맑음.
- **Clearest 2 weeks** — the peak window is ranked by the new grade first (the weaker of its two weeks),
  with the weather-fit score breaking ties, so the answer matches the colours in the grid.
- **M1 model** — the 52-week curve is smoothed with a 3-week weighted kernel [0.25, 0.50, 0.25], which read
  better than the raw 10-year mean in 225 of 246 cities (`notes/wheresunny-model-backtest-2026-12-11.md`).
- **Season index** — each city carries its country's 12 monthly TourismAPI arrival indexes; the 52-week grid
  marks peak (≥110) and quiet (≤90) months and the week screen names the season of that month.
- **Where everyone goes** — the home board for next month: 인기 · 아시아 · 유럽 · 미주 · 오세아니아 tabs, 4–6 rows each.
  The candidate pool is 240 curated leisure destinations (global draw + Korean outbound demand), ordered by how
  well known each place is with the month's arrival index added as ±0.15 — fame leads, the season only reorders
  near-ties, so an off-season Paris can slip below a city at its peak while an unknown name never rises. A row shows
  the country's demand badge (busiest month / peak / average / quiet / no cover), the month's sky grade, rainy days
  per week and the daytime high, and opens the clearest week *inside that month*.
- **Clear & Shoulder ✦** — the first/last three weeks of a city's dry window: clear skies *before* peak season.
- **1:1 comparison** — same week, two cities, shareable URL (`/compare/chiang-mai-vs-bangkok/w43`).

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router, TypeScript, React 18) |
| Styling | Tailwind CSS + a small design-token layer (`app/globals.css`) |
| Data | Static JSON generated at build time — **no database**, ~2.7 MB source, one 25 KB file per week on the wire |
| Language | English (`/`) + Korean (`/ko`) |
| Fonts | Inter (latin) + Pretendard (Hangul) |
| Hosting | Vercel Hobby (static pages + OG image route) |
| Analytics | `@vercel/analytics` Web Analytics (cookieless page views) |

There is no Neon/Postgres dependency: the entire dataset is precomputed and shipped as static JSON, so
there is no free-tier quota risk, no cold query, and TTFB is a CDN hit. Switching weeks on the finder fetches
only that week's slice (`public/data/w43.json`, ≈25 KB / ≈6 KB gzipped).

## Data pipeline

```
NASA POWER daily point API
  └─ scripts/fetch_nasa_power.py   → data/raw/<slug>.json   (cached, resumable, 429-aware)
       └─ scripts/build_weekly_data.py → data/weekly.json      (build-time dataset)
                                        public/data/w01..w52.json (per-week slices)
                                        public/data/cities.json   (picker index)
```

```bash
python3 scripts/fetch_nasa_power.py            # 246 requests, ~2 min at 4 workers
python3 scripts/build_weekly_data.py           # 52-week aggregation + M1 smoothing
TOURISMAPI_KEY="$TOURISMAPI_KEY" python3 scripts/fetch_seasons.py   # monthly season index
npm run data:fetch && npm run data:build       # same, via npm
```

**Source:** `https://power.larc.nasa.gov/api/temporal/daily/point` with `T2M_MAX`, `T2M_MIN`,
`PRECTOTCORR`, `RH2M` for **2016–2025** (10 complete years), one request per destination.
`data/raw/` is git-ignored — it is fully reproducible from the API.

**Method notes**

- Week bins are fixed 7-day windows from Jan 1, so a “week” is comparable across years and cities.
- A day counts as rainy at **≥1.0 mm** of precipitation (NASA POWER daily corrected precipitation).
- Temperature comfort peaks at 23.5 °C and falls off smoothly toward cold and heat; humidity is penalised
  above 55 % RH.
- The dry window is the longest circular run of weeks with ≤2 rainy days; its first and last three weeks are
  “Clear & Shoulder”, the interior is “Peak season”.
- NASA POWER is a 0.5° × 0.625° grid (~55 × 69 km): neighbouring resorts can share a cell. This is regional
  weather, not a hyper-local forecast, and it deliberately carries no air-quality or crowd data.

## Pages

| Route | What it is |
|---|---|
| `/` · `/ko` | Destination-first home: departure city and search on top, then the next month's popular board (인기 · 아시아 · 유럽 · 미주 · 오세아니아) whose rows open the clearest week of that month |
| `/city/[slug]` · `/ko/city/[slug]` | Origin → destination temperature jump and packing shift, week card (7-day dots, humidity, rain verdict, alternative-week nudge), 52-week heatmap, best 3 two-week windows, packing chips, compare CTA |
| `/city/[slug]?mode=best` | Best-time mode: the clearest two-week window, peak / shoulder / wet guide cards, marked 52-week heatmap |
| `/compare/[pair]/[week]` · `/ko/compare/[pair]/[week]` | Same-week head-to-head: score, rainy-day dots, high/low, humidity, season, copy-link |
| `/about` · `/ko/about` | Method, data source and privacy |
| `/api/og` | Dynamic 1200×630 OG card (`?city=…&w=43&lang=ko` or `?pair=…`) |
| `/sitemap.xml` · `/robots.txt` | SEO |

Week tokens accept `w43` or a human label such as `oct-w4`; `/c/:pair/:week` redirects to `/compare/...`
(shape used by the original share-link mock).

## Development

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # tsc --noEmit
npm run build        # production build (509 pages)
```

Visual + interaction checks at 390 px (start a server first):

```bash
npx next start -p 3100
python3 scripts/capture.py  http://127.0.0.1:3100     # screenshots → downloads/wheresunny-app/
python3 scripts/interact.py http://127.0.0.1:3100     # 14 behaviour checks (week switch, filters, °F, compare flow)
```

## Deploy

```bash
vercel link --yes --project wheresunny
vercel --prod
vercel domains add wheresunny.app
```

No environment variables are required.

## Credits

- Weather data: **NASA POWER** (public domain) — <https://power.larc.nasa.gov/>
- Fonts: Inter (OFL), Pretendard (OFL)
- Destination list: curated 246 resort/travel cities across 93 countries
- Season index: **TourismAPI** (`/v1/seasons`, arrivals by country and month)

WhereSunny is an independent project and is not affiliated with NASA.
