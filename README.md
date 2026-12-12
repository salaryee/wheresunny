# WhereSunny ☀️

**Find your clearest week to travel.** Weekly weather, not monthly averages — 239 destinations, 52 weeks,
with rainy-day levels from the WMO 1991–2020 climate normals and week-to-week shape from 10 years of NASA data.

Live target: **https://wheresunny.app**

---

## What it does

Most weather sites answer “what is October like in Lisbon?”. WhereSunny answers the question travellers
actually have: **which week of the year should I go?** The home screen opens with the month people are booking —
where everyone goes that month, whether it is their busy season, and whether it rains — then search for any city;
a tap lands on that city's clearest week in that month. City pages show the whole year as a 52-week heatmap, and
any two cities can be compared week-for-week.

- **52 weekly bins per destination** (week 1 = Jan 1–7 … week 52 = Dec 24–31), each averaged over 10 years (~70 samples).
- **Two rain axes — days and millimetres** — “7일 중 비 오는 날 0.6일” and “주 94mm”. The month's share of days with
  ≥1 mm rain (`DP01`) and its precipitation total (`PRCP`) both come from the same WMO 1991–2020 normals station,
  × 7 for the week. NASA alone over-counts rainy days by a median 39%, so its daily series supplies the week-to-week
  shape and the normals supply both levels (`scripts/climate_normals.py`).
- **Weather fit is a ranking, not a number** — 60% dryness + 27% temperature comfort + 13% humidity comfort still
  orders weeks inside the build and breaks ties, but no screen or share card prints it: a reader sees the plain
  state (☀️ 아주 맑음 / 🌤️ 대체로 맑음 / ⛅ 맑다 흐렸다 / 🌧️ 비 잦음), rainy days, millimetres and high/low.
  Rainy days read as everyday language ("7일 중 하루 정도"), never "0.6일".
- **Grade by the sky, not the thermometer** — the 4 grades read both rain axes: ☀️ ≤1.5 days and ≤25 mm, 🌤️ ≤2.5
  days and ≤50 mm (widened in v7 on the 2026 out-of-time check: +8 points of exact agreement), 🌧️ ≥4.5 days or
  (≥2 days and days × mm ≥ 90), ⛅ otherwise, with a guard so a 36 °C+ or freezing week is never sold as ☀️ 아주 맑음. The same rule is mirrored in the build script (`sky_rank`), so the precomputed
  windows, the explorer order and every sentence follow the colour.
- **Clearest 2 weeks** — the peak window is ranked by the new grade first (the weaker of its two weeks),
  with the weather-fit score breaking ties, so the answer matches the colours in the grid.
- **M1 model** — the 52-week curve is smoothed with a 3-week weighted kernel [0.25, 0.50, 0.25], which read
  better than the raw 10-year mean in 225 of 246 cities (`notes/wheresunny-model-backtest-2026-12-11.md`).
- **Season index** — each city carries its country's 12 monthly TourismAPI arrival indexes; the 52-week grid
  marks peak (≥110) and quiet (≤90) months and the week screen names the season of that month.
- **Where everyone goes** — the home board for next month: 인기 · 아시아 · 유럽 · 미주 · 오세아니아 tabs, up to 10 rows
  each. Every row is numbered 1–10 (1–3 in warm ink, the rest quiet grey) and carries city, country (with its flag),
  the country's demand badge, the month's sky grade and rainy days per week.
  The candidate pool is 240 curated leisure destinations (global draw + Korean outbound demand), ordered by how
  well known each place is with the month's arrival index added as ±0.15 — fame leads, the season only reorders
  near-ties, so an off-season Paris can slip below a city at its peak while an unknown name never rises. A row shows
  the country's demand badge (busiest month / peak / average / quiet / no cover), the month's sky grade, rainy days
  per week and the daytime high, and opens the clearest week *inside that month*.
- **Clear & Shoulder ✦** — the first/last three weeks of a city's dry window: clear skies *before* peak season.
- **1:1 comparison** — same week, two cities, shareable URL (`/compare/chiang-mai-vs-bangkok/w43`).
- **239-city explorer** (`/destinations`) — search by city *or* country, filter by region, and pick a travel month:
  cities are ranked by that month's sky (☀️ → 🌤️ → ⛅ → 🌧️, then fewest rainy days) with the month's icon, state and
  daytime high on each card, and every card names its country behind its flag (`🇻🇳 Vietnam`); with no month selected
  the list is grouped by region and each card carries the city's
  clearest 2 weeks ("1~3월 추천"). Tapping a card opens that month's clearest week.
- **Your own long weekends** — the reader's country (from Vercel's IP headers) brings its public holidays
  (Nager.Date, built into static JSON): the 52-week grid marks holiday weeks with a dot, and the week screen says
  "한국 연휴 겹침 · 설 연휴" / "US long weekend · Memorial Day" with a book-early note.
- **First visit fits the reader** — `/api/geo` turns `x-vercel-ip-country` / `x-vercel-ip-city` into a departure
  city (Busan → `busan`, else a country hub such as KR → Seoul) and a temperature unit (°F for the US), applied only
  when the reader has not chosen one; a Korean reader landing on `/` is sent to `/ko` unless they picked EN
  (`ws-lang` cookie or `?lang=en`). Nothing is stored.

- **A line that knows what people are reading** — under the search box, the cities opened most in the last month
  rise one at a time every three seconds (paused on hover or focus, tap opens the city). One view is enough to earn
  a seat, every seat shows its number (`최근 1,240명이 확인했어요`), and with nothing opened yet the row is not drawn at all.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router, TypeScript, React 18) |
| Styling | Tailwind CSS + a small design-token layer (`app/globals.css`) |
| Data | Static JSON generated at build time, ~2.7 MB source, one 25 KB file per week on the wire — plus one Neon table that counts views |
| Language | English (`/`) + Korean (`/ko`) |
| Fonts | Inter (latin) + Pretendard (Hangul) |
| Hosting | Vercel Hobby (static pages + OG image route) |
| Analytics | `@vercel/analytics` Web Analytics (cookieless page views) |

The weather dataset has no database: it is precomputed and shipped as static JSON, so there is no free-tier
quota risk, cold query or slow TTFB for a page. Switching weeks on the finder fetches only that week's slice
(`public/data/w43.json`, ≈25 KB / ≈6 KB gzipped).

The one thing that cannot be precomputed is which cities people are looking at. A single Neon table
(`wheresunny_city_views`: slug, day, count) records one row per city per day — no IP, no user agent, no
cookie — and the home screen's ticker reads the last 30 days from it behind a 5-minute cache, so Neon sees at
most one `SUM … GROUP BY` per five minutes per region and the transfer stays in the low megabytes a month.
Only cities with at least one view appear — the ten most-opened — each with its number; when nothing has been
opened yet the ticker is left out entirely rather than filled with a figure it cannot stand behind.

- `POST /api/track` `{ slugs: ["bangkok", "jeju"] }` — validated against the dataset, crawlers ignored, table created on
  first use. One request carries a whole visit (the client collects looks for three seconds and hands the rest over with
  `sendBeacon` on page hide); counts are per look, never deduplicated. A single `{ slug }` is still accepted.
- `GET /api/trending` — the ticker's data as JSON, cached `s-maxage=300, stale-while-revalidate=600`.

## Caching

Nothing a page prints depends on who is asking: the departure city, °C/°F and the holiday file all arrive
client-side (`/api/geo`, `localStorage`) after the HTML is already up. So every page and every data file is public
and cacheable at the edge (`next.config.mjs` → `headers`), and a traffic spike costs one origin render per URL per
window instead of one per reader. A shared week link (`?w=20`) keeps its own cache entry; a deployment purges the
edge anyway, which is what `stale-while-revalidate` leans on.

| Route | `s-maxage` | `stale-while-revalidate` | why |
|---|---|---|---|
| `/` · `/ko` | 300 | 3600 | the board is this month's, the ticker is five minutes old at most |
| `/city/[slug]` (both languages) | 86400 | 604800 | 52 weeks of normals, rebuilt only with the dataset |
| `/city/[slug]/w/[week]` (where `?w=` lands) | 604800 | 2592000 | one week of normals never changes |
| `/compare/[pair]/[week]` | 604800 | 2592000 | one head-to-head never changes |
| `/destinations` | 3600 | 86400 | re-orders by month |
| `/data/*.json` | 86400 | 604800 | the week slices the finder fetches |
| `/api/series/[slug]` | 604800 | 2592000 | a departure city's 52-week series |
| `/api/trending` | 300 | 600 | the Neon read behind it is cached for five minutes |
| `/api/og` | 86400 | 604800 | addressed by city, week, lang and `OG_V` |
| `/api/geo` · `/api/track` | — | — | per reader: `private, no-store` / `no-store` |

Next to the header table, a page has to be prerenderable for any of it to matter: Next puts
`private, no-store` on a page it renders per request, and on Vercel that value survives both the
`next.config` header and the middleware one. So no page reads a search parameter — `?from=` is
read in the browser (`components/visit.ts`), `?w=20` is rewritten to `/city/[slug]/w/[week]`—
and every page carries `revalidate` (home 5 min, explorer 1 h, city 1 day, a week or a comparison
7 days). A city-week nobody has opened yet is built on the first request and kept from then on,
which is also how the 8-language pages in `notes/wheresunny-i18n-25k-design.md` are meant to be
served.

`/api/og` sets its own header, in lower case, because `ImageResponse` already ships a `cache-control` — a second one
from `next.config.mjs` would travel beside it as a conflicting value. `/api/track` logs a failed write
(`console.error`) instead of failing the reader: a counter that breaks silently is how a view count stops without
anyone noticing.

`python3 scripts/verify_share.py [base_url]` reads the header of every row above, drives the share buttons at
390 px, and checks that a two-city visit leaves one POST — run it against `next start` before pushing and against
`https://wheresunny.app` after.

## Data pipeline

```
WMO 1991–2020 climate normals (DP01 + PRCP, via NOAA NCEI)   data/normals/station_normals_246.json
NASA POWER daily point API
  └─ scripts/fetch_nasa_power.py   → data/raw/<slug>.json   (cached, resumable, 429-aware)
       └─ scripts/build_weekly_data.py → data/weekly.json      (build-time dataset)
            ├─ scripts/climate_normals.py  both monthly levels from the normals,
            │                              NASA quantile threshold per city × month
            └─ public/data/w01..w52.json (per-week slices) · public/data/cities.json (picker index)
scripts/verify_model_v6.py → 239 × 52-week audit of the two-axis grade (rule, level, copy)
scripts/verify_normals.py  → 246-city audit (rainy-day level, grade mix, season shape) + notes/ report
scripts/fetch_holidays.py → public/data/holidays/{CC}.json  (Nager.Date, built once a year)
```

```bash
python3 scripts/fetch_nasa_power.py            # 246 requests, ~2 min at 4 workers
python3 scripts/build_weekly_data.py           # 52-week aggregation + M1 smoothing
TOURISMAPI_KEY="$TOURISMAPI_KEY" python3 scripts/fetch_seasons.py   # monthly season index
python3 scripts/fetch_holidays.py  # public holidays → public/data/holidays/ (3 years, all countries)
npm run data:fetch && npm run data:build       # same, via npm
```

**Sources:** NASA POWER `https://power.larc.nasa.gov/api/temporal/daily/point` with `T2M_MAX`, `T2M_MIN`,
`PRECTOTCORR`, `RH2M` for **2016–2025** (10 complete years), one request per destination; and the **WMO
Climatological Standard Normals 1991–2020** (parameters DP01, days ≥1 mm, and PRCP, monthly mm) distributed by
NOAA NCEI.
`data/raw/` is git-ignored — it is fully reproducible from the API.

**Method notes**

- Week bins are fixed 7-day windows from Jan 1, so a “week” is comparable across years and cities.
- A day counts as rainy at **≥1.0 mm** of precipitation. For each city × month the threshold on the city's own
  daily series is chosen so the rainy-day share equals the WMO normal (`DP01 / days in month`), and the week's mm
  is the month's `PRCP` divided by the month's days and summed over the week, smoothed with the same kernel. 209
  cities use a station ≤150 km away; 37 use the same region × month correction on **both** axes (normal/NASA for
  days, normal PRCP/NASA PRCP for mm), applied to NASA — the >150 km tier plus two stations whose published rows are
  broken (Larnaca, Athalassa). Using one multiplier for both axes would leave Mumbai at 60 mm in the monsoon while
  its weeks read five rainy days.
- Temperature comfort peaks at 23.5 °C and falls off smoothly toward cold and heat; humidity is penalised
  above 55 % RH.
- The dry window is the longest circular run of ☀️/🌤️ weeks (≤2 rainy days and ≤40 mm); its first and last three
  weeks are “Clear & Shoulder”, the interior is “Peak season”.
- NASA POWER is a 0.5° × 0.625° grid (~55 × 69 km) and a normals station usually sits a few km from the city:
  neighbouring resorts can share a cell. This is regional weather, not a hyper-local forecast, and it deliberately
  carries no air-quality or crowd data.
- The 246-city audit (`python3 scripts/verify_normals.py --md …`) checks every city's monthly level, grade mix and
  season shape; the latest run is `notes/wheresunny-normals-246-audit-2026-12-11.md`.

## Pages

| Route | What it is |
|---|---|
| `/` · `/ko` | Destination-first home: departure city and search on top, then the next month's popular board (인기 · 아시아 · 유럽 · 미주 · 오세아니아) whose rows open the clearest week of that month |
| `/city/[slug]` · `/ko/city/[slug]` | The 52-week overview: origin → destination temperature jump and packing shift, the three windows (clearest / clear & quieter / wettest), the marked 52-week heatmap, one-tap share |
| `/city/[slug]/w/[week]` · `/ko/city/[slug]/w/[week]` | One week: sky grade, 7-day dots, rain verdict, alternative-week nudge, packing chips, compare CTA. A `?w=20` link is rewritten here by middleware, so shared addresses keep working while the page behind them is held at the edge |
| `/compare/[pair]/[week]` · `/ko/compare/[pair]/[week]` | Same-week head-to-head: sky grade, rainy-day dots, high/low, humidity, season, one-tap share (share sheet on a phone, the result and link on the clipboard elsewhere) |
| `/destinations` · `/ko/destinations` | The 239-city explorer: city/country search, region filter, travel-month ranking |
| `/api/geo` | Vercel IP country/city → departure city slug + °F/°C default (never stored) |
| `/about` · `/ko/about` | Method, data source and privacy |
| `/api/og` | Dynamic 1200×630 OG card (`?city=…&w=43&lang=ko` or `?pair=…`); pages append `&v=3` (`lib/metadata.ogImage`) so Kakao/X refetch a card that changed |
| `/sitemap.xml` · `/robots.txt` | SEO |

Week tokens accept `w43` or a human label such as `oct-w4`; `/c/:pair/:week` redirects to `/compare/...`
(shape used by the original share-link mock).

## Development

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # tsc --noEmit
npm run build        # production build (492 prerendered pages + a week page per first visit)
```

Visual + interaction checks at 390 px (start a server first):

```bash
npx next start -p 3100
python3 scripts/capture.py  http://127.0.0.1:3100     # screenshots → downloads/wheresunny-app/
python3 scripts/interact.py http://127.0.0.1:3100     # 14 behaviour checks (week switch, filters, °F, compare flow)
python3 scripts/verify_ui.py http://127.0.0.1:3100 downloads/wheresunny-v5-live
                              # overflow / <12 px text / 4.5:1 contrast / grid geometry at 390 and 360
python3 scripts/verify_share.py http://127.0.0.1:3100
                              # cache headers, share sheet + clipboard fallback, one POST per visit
```

## Deploy

```bash
vercel link --yes --project wheresunny
vercel --prod
vercel domains add wheresunny.app
```

No environment variables are required.

## Credits

- Public holidays: **Nager.Date** (MIT) — <https://date.nager.at>; built into static JSON, never called at runtime
- Rainy-day normals: **WMO Climate Normals 1991–2020**, submitted by national weather services, distributed by
  NOAA NCEI — <https://www.ncei.noaa.gov/products/wmo-climate-normals> (attribution per the WMO Unified Data Policy)
- Weather data: **NASA POWER** (public domain) — <https://power.larc.nasa.gov/>
- Fonts: Inter (OFL), Pretendard (OFL)
- Destination list: curated 246 resort/travel cities, 7 held out in v7 because the regional correction still paints their wet season as clear (`data/exclusions.json`)
- Season index: **TourismAPI** (`/v1/seasons`, arrivals by country and month)

WhereSunny is an independent project and is not affiliated with WMO, NOAA or NASA.
