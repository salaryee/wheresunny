# WMO 1991–2020 climate normals — rainy days per month (246 destinations)

`station_normals_246.json` holds, for every destination, the nearest WMO Climatological Standard
Normals 1991–2020 station and its 12 monthly values of **DP01 — number of days with precipitation
≥ 1 mm**.

- **Source:** WMO Climate Normals 1991–2020, submitted by national meteorological and hydrological
  services, distributed by NOAA NCEI — <https://www.ncei.noaa.gov/products/wmo-climate-normals>
  (parameter `Number_of_Days_with_Precipitation_>=_1_mm`).
- **Licence:** WMO Unified Data Policy (Resolution 1, Cg-Ext(2021)) — free and unrestricted use;
  attribution recommended, so the site credits “WMO climate normals (national services via NOAA NCEI)”.
- **Verification against national publications:** Tokyo 102.5, Seoul 79.7, Zurich 130.4,
  Singapore 134.5, Manila 121.8 days — all match the published national figures (see
  `notes/wheresunny-ground-station-eval-2026-12-11.md`).
- **File shape:** `{ slug: { en, ko, cc, lat, lon, station_id, station, country, dist_km,
  rain_days_1mm[12], annual, band } }`, where `band` is the distance to that station:
  A ≤ 30 km (173 cities), B ≤ 50 km (8), C ≤ 150 km (30), D > 150 km (35).

## How the build uses it

`scripts/climate_normals.py` turns each city × month into a **rain threshold** on the city's own NASA
daily series: the threshold whose exceedance share equals `DP01 / days in month`. That keeps the
week-to-week and day-of-week pattern from NASA while the monthly level comes from the normals.

- **209 cities** use their station's normals directly.
- **37 cities** use a region × month correction instead: the 35 D-tier cities (no representative
  station) and **Limassol / Paphos**, whose published Cyprus rows are unusable (Larnaca claims 26.5
  rainy days in January; Cyprus records about 7–9). The correction is the median of
  `normal / NASA` measured at the same region's normals stations, applied to NASA.

## Two data repairs applied to this file (2026-12-11)

1. **Duplicate row bug.** The earlier derivation had joined five cities to one flat series
   `[11.0, 9.9, 9.7, 8.3, 9.2, 9.0, 9.2, 9.0, 8.0, 10.0, 11.6, 12.5]` (annual 117.5) because all
   five share WMO id `99999999`: **Amman, Tel Aviv, Kigali, Jackson Hole, Antigua Guatemala**.
   Their correct rows were re-read from the WMO DP01 composite CSV (Amman 36.3, Tel Aviv 42.3,
   Kigali 110.1, Jackson Hole 105.1, Antigua Guatemala 96.5 days a year). `load_normals()` now
   rejects a monthly row outside 0–31.5 that is more than 1.2 days from its published annual total,
   and the build fails if a destination has no normals.
2. **Unusable station rows → region tier.** A station row that claims 1.5× more rainy days than
   NASA *and* 20+ days a year more is treated as broken (`implausible_stations()`): NASA over-counts
   rainy days everywhere validated (median ×1.39), so such a row cannot be right. This catches
   Limassol and Paphos only.

## Region × month factors (normal / NASA, median over the region's stations)

| region | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| africa | 0.58 | 0.78 | 0.60 | 0.80 | 0.82 | 0.79 | 0.74 | 0.64 | 0.82 | 0.65 | 0.74 | 0.63 |
| caribbean | 1.30 | 1.15 | 1.27 | 1.44 | 0.70 | 0.69 | 0.96 | 0.75 | 0.70 | 0.74 | 0.86 | 0.95 |
| east-asia | 0.81 | 0.78 | 0.80 | 0.79 | 0.73 | 0.67 | 0.63 | 0.56 | 0.61 | 0.60 | 0.73 | 0.75 |
| europe | 0.79 | 0.87 | 0.78 | 0.82 | 0.73 | 0.70 | 0.68 | 0.75 | 0.77 | 0.79 | 0.79 | 0.83 |
| latin-america | 0.42 | 0.45 | 0.46 | 0.61 | 0.57 | 0.62 | 0.56 | 0.57 | 0.65 | 0.56 | 0.52 | 0.46 |
| middle-east | 0.94 | 1.00 | 0.84 | 0.76 | 0.69 | 0.64 | 0.79 | 1.09 | 0.85 | 0.90 | 0.96 | 0.88 |
| north-america | 0.73 | 0.77 | 0.68 | 0.69 | 0.67 | 0.64 | 0.53 | 0.56 | 0.65 | 0.69 | 0.73 | 0.76 |
| oceania | 0.70 | 0.74 | 0.65 | 0.81 | 0.78 | 0.79 | 0.76 | 0.74 | 0.77 | 0.68 | 0.70 | 0.74 |
| south-asia | 0.78 | 0.72 | 0.55 | 0.55 | 0.59 | 0.66 | 0.69 | 0.73 | 0.71 | 0.68 | 0.71 | 0.71 |
| southeast-asia | 0.55 | 0.52 | 0.56 | 0.46 | 0.51 | 0.52 | 0.57 | 0.56 | 0.59 | 0.62 | 0.53 | 0.56 |

## Refreshing

The normals are a static climate file, not a rolling series: they change only when WMO publishes the
next standard (2041–2060). To rebuild the site data after any refresh:

```bash
python3 scripts/build_weekly_data.py                 # applies the normals
python3 scripts/verify_normals.py --md notes/wheresunny-normals-246-audit-$(date +%F).md
```

The current audit: `notes/wheresunny-normals-246-audit-2026-12-11.md` — 246/246 cities pass level
(≤0.3 rainy days a week, except Uluru at 0.37), grade and season-shape checks.
