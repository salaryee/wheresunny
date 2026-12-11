#!/usr/bin/env python3
"""WMO 1991–2020 climate normals: put the rainy-day *level* right, week by week.

NASA POWER's 10-year daily series over-counts rainy days (median ×1.39 across the
246 destinations, up to ×2.4 in the tropics — see
notes/wheresunny-ground-station-eval-2026-12-11.md). Its week-to-week *shape* is
sound, so we keep the shape and fix the level from the WMO Climatological Standard
Normals 1991–2020 (NOAA NCEI): parameter DP01, "number of days with precipitation
≥ 1 mm", per calendar month, and parameter PRCP, the month's precipitation total.
The v6 model grades a week on both axes (rainy days *and* how much falls), so both
levels are corrected here, from the same station and period.

For each city × month:

  * tier A/B/C (nearest normals station ≤ 150 km, 211 cities)
        the month's rainy-day share is set to the normal itself,
        f = DP01[month] / days_in_month, and the month's rain total to PRCP[month].
  * tier D (> 150 km, 35 cities — Vietnam, Indonesia, India, Peru, Mexico …)
        no representative station exists, so NASA keeps its level and is scaled by
        the region × month median of (normal share / NASA share) for the day axis,
        and by the region × month median of (normal PRCP / NASA PRCP) for the mm
        axis — the same region × month correction applied to both axes, measured at
        the region's own normals stations. (The day-axis multiplier is a ratio of
        rainy-day shares and is meaningless for millimetres: applied to PRCP it
        would leave Mumbai at 60 mm in the monsoon while its weeks read five rainy
        days.) This removes the warm-season over-count without pretending a station
        800 km away speaks for the city.

The share is turned into a rain threshold on the city's own daily series (the
quantile whose exceedance share equals f), so the days that count as rainy are the
wettest ones in that month and the week-to-week and day-of-week pattern inside the
month stays NASA's. That threshold is the whole stored correction: no re-collection,
no runtime API, and the daily beads stay consistent with the weekly count.

Source: WMO Climatological Standard Normals 1991–2020 (DP01), distributed by NOAA
NCEI. WMO Unified Data Policy (Res. 1, Cg-Ext(2021)): free and unrestricted use,
attribution recommended — "WMO/NMHS via NOAA NCEI".
"""

from __future__ import annotations

import json
import statistics
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

DAYS_IN_MONTH = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
RAIN_MM = 1.0
NORMALS_PATH = Path(__file__).resolve().parent.parent / "data" / "normals" / "station_normals_246.json"

NORMALS_SOURCE = (
    "WMO Climatological Standard Normals 1991–2020 (DP01, days ≥1 mm · PRCP, monthly mm), via NOAA NCEI"
)

# the mm axis is scaled only inside this band, so a month NASA nearly dries out
# (denominator a few tenths of a millimetre) cannot produce a wild multiplier
PRCP_FACTOR_RANGE = (0.4, 2.5)
PRCP_FACTOR_MIN_MM = 5.0


@dataclass(frozen=True)
class Day:
    year: int  # observation year, so a broken grid-year can be dropped whole
    month: int  # month of the week this day belongs to (week start's month, 0-11)
    week: int  # 1-52
    pos: int  # 0-6 within the week
    precip: float
    tmax: float
    tmin: float
    rh: float


def load_normals(path: Path = NORMALS_PATH) -> dict:
    data = json.loads(path.read_text())
    clean = {}
    for slug, v in data.items():
        vals = v["rain_days_1mm"]
        if len(vals) != 12:
            raise ValueError(f"{slug}: expected 12 monthly normals")
        if any((x is None) or not (-0.01 <= float(x) <= 31.5) for x in vals):
            raise ValueError(f"{slug}: bad monthly normal {vals}")
        # The published annual count is computed from daily values, so a monthly
        # sum may sit up to a day away from it; anything larger is a broken row.
        if abs(sum(vals) - v["annual"]) > 1.2:
            raise ValueError(f"{slug}: monthly sum {sum(vals)} != annual {v['annual']}")
        precip = v.get("precip_mm")
        if not precip or len(precip) != 12:
            raise ValueError(f"{slug}: expected 12 monthly PRCP normals — run scripts/merge_prcp_normals.py")
        if any((x is None) or not (-0.01 <= float(x) <= 1200.0) for x in precip):
            raise ValueError(f"{slug}: bad monthly PRCP {precip}")
        clean[slug] = {
            "monthly": [float(x) for x in vals],
            "annual": float(v["annual"]),
            "precip": [float(x) for x in precip],
            "precip_annual": float(sum(precip)),
            "band": v["band"],
            "station": v["station"],
            "station_id": v["station_id"],
            "station_country": v["country"],
            "dist_km": float(v["dist_km"]),
        }
    return clean


def nearest_station(band: str) -> bool:
    """True when the city has a normals station close enough to speak for it."""
    return band[0] in ("A", "B", "C")


def implausible_stations(normals: dict, nasa_annual: dict[str, float]) -> set[str]:
    """Station rows that claim far more rain days than even NASA's over-count.

    NASA over-counts rainy days everywhere we validated it (median ×1.39, minimum
    ×1.0). A normals row that says a city gets 1.5× more rainy days than NASA, and
    20+ days a year more, is therefore a broken row, not a wetter station: the
    Larnaca sheet, for example, lists 26.5 January days where Cyprus records ~7–9.
    Those cities are handled like the >150 km tier instead of trusting the row.
    """
    out = set()
    for slug, n in normals.items():
        if not nearest_station(n["band"]):
            continue
        nasa = nasa_annual[slug]
        if n["annual"] > nasa * 1.5 and n["annual"] - nasa > 20:
            out.add(slug)
    return out


def load_days(slug: str, raw_dir: Path, years: list[int]) -> list[Day]:
    raw = json.loads((raw_dir / f"{slug}.json").read_text())
    p = raw["properties"]["parameter"]
    tmax, tmin, prec, rh = p["T2M_MAX"], p["T2M_MIN"], p["PRECTOTCORR"], p["RH2M"]
    out: list[Day] = []
    for year in years:
        jan1 = date(year, 1, 1)
        d = jan1
        while d.year == year:
            key = d.strftime("%Y%m%d")
            a, b, c, e = tmax.get(key), tmin.get(key), prec.get(key), rh.get(key)
            if None not in (a, b, c, e) and a > -900 and c > -900:
                offset = (d - jan1).days
                week = min(52, offset // 7 + 1)
                start = jan1 + timedelta(days=7 * (week - 1))
                out.append(
                    Day(
                        year=year,
                        month=start.month - 1,
                        week=week,
                        pos=min(6, (d - start).days),
                        precip=float(c),
                        tmax=float(a),
                        tmin=float(b),
                        rh=float(e),
                    )
                )
            d += timedelta(days=1)
    return out


def monthly_precip(days: list[Day]) -> list[list[float]]:
    buckets: list[list[float]] = [[] for _ in range(12)]
    for d in days:
        buckets[d.month].append(d.precip)
    return buckets


def nasa_share(days: list[Day]) -> list[float]:
    """Share of days with ≥1 mm rain per month, as NASA sees it."""
    total = [0] * 12
    wet = [0] * 12
    for d in days:
        total[d.month] += 1
        if d.precip >= RAIN_MM:
            wet[d.month] += 1
    return [(wet[m] / total[m]) if total[m] else 0.0 for m in range(12)]


def regional_factors(share_by_city: dict[str, list[float]], region_of: dict[str, str], normals: dict) -> dict:
    """region × month median of (normal share / NASA share) from the normals stations."""
    buckets: dict[tuple[str, int], list[float]] = {}
    for slug, share in share_by_city.items():
        n = normals.get(slug)
        if not n or not nearest_station(n["band"]):
            continue
        region = region_of[slug]
        for m in range(12):
            if share[m] >= 0.04:  # skip near-zero denominators (a desert month)
                buckets.setdefault((region, m), []).append((n["monthly"][m] / DAYS_IN_MONTH[m]) / share[m])
    factors: dict[tuple[str, int], float] = {}
    pooled = [v for rows in buckets.values() for v in rows]
    for key, rows in buckets.items():
        factors[key] = statistics.median(rows) if len(rows) >= 3 else statistics.median(pooled)
    # a region with no usable month at all falls back to the global median
    for slug, region in region_of.items():
        for m in range(12):
            factors.setdefault((region, m), statistics.median(pooled))
    return factors


def target_shares(
    slug: str,
    nasa: list[float],
    normals: dict,
    factors: dict,
    region: str,
    demoted: set[str] | None = None,
) -> tuple[list[float], str]:
    n = normals[slug]
    if not regional_mode(slug, normals, demoted):
        shares = [min(1.0, n["monthly"][m] / DAYS_IN_MONTH[m]) for m in range(12)]
        return shares, "station"
    shares = [min(1.0, nasa[m] * factors[(region, m)]) for m in range(12)]
    return shares, "regional"


def regional_mode(slug: str, normals: dict, demoted: set[str] | None = None) -> bool:
    """True when the city's station is too far away (or its row is broken) to speak for it.

    Both axes follow this one switch, so rainy days and millimetres for the same
    city can never come from two different climates.
    """
    return (not nearest_station(normals[slug]["band"])) or bool(demoted and slug in demoted)


def nasa_monthly_precip(days: list[Day], n_years: int) -> list[float]:
    """NASA's mean monthly precipitation total (mm) over the `n_years` years."""
    sums = [0.0] * 12
    for d in days:
        sums[d.month] += d.precip
    return [x / max(1, n_years) for x in sums]


def precip_factors(nasa_mm_by_city: dict[str, list[float]], region_of: dict[str, str], normals: dict) -> dict:
    """region × month median of (normal PRCP / NASA PRCP), at the region's own stations.

    Same construction as `regional_factors` for the day axis: measured only where a
    real normals station sits within 150 km, so the correction describes the region's
    climate rather than one distant station's.
    """
    buckets: dict[tuple[str, int], list[float]] = {}
    for slug, nasa in nasa_mm_by_city.items():
        n = normals.get(slug)
        if not n or not nearest_station(n["band"]):
            continue
        region = region_of[slug]
        for m in range(12):
            if nasa[m] >= PRCP_FACTOR_MIN_MM:
                buckets.setdefault((region, m), []).append(n["precip"][m] / nasa[m])
    lo, hi = PRCP_FACTOR_RANGE
    pooled = [min(hi, max(lo, v)) for rows in buckets.values() for v in rows]
    global_med = statistics.median(pooled) if pooled else 1.0
    factors: dict[tuple[str, int], float] = {}
    for key, rows in buckets.items():
        med = statistics.median(rows) if len(rows) >= 3 else global_med
        factors[key] = min(hi, max(lo, med))
    for slug, region in region_of.items():
        for m in range(12):
            factors.setdefault((region, m), global_med)
    return factors


def target_precip(
    slug: str,
    nasa: list[float],
    normals: dict,
    factors: dict,
    region: str,
    demoted: set[str] | None = None,
) -> list[float]:
    """The month's rain total (mm) the city should show on the mm axis."""
    if not regional_mode(slug, normals, demoted):
        return list(normals[slug]["precip"])
    return [max(0.0, nasa[m] * factors[(region, m)]) for m in range(12)]


def week_mm_curve(precip: list[float], year: int = 2026) -> list[float]:
    """P_w for the 52 weeks: Σ over the week's days of PRCP[month] / days_in_month.

    Same 1/1–1/7 … 12/24–12/31 bins as the rainy-day axis, and normalised to a
    7-day week (week 52 holds 8 days), so both axes describe the same seven days.
    """
    out = []
    for w in range(1, 53):
        start = date(year, 1, 1) + timedelta(days=7 * (w - 1))
        end = min(start + timedelta(days=6), date(year, 12, 31))
        n = (end - start).days + 1
        total = 0.0
        d = start
        while d <= end:
            total += precip[d.month - 1] / DAYS_IN_MONTH[d.month - 1]
            d += timedelta(days=1)
        out.append(total * 7.0 / n)
    return out


def threshold_for(values: list[float], share: float) -> float:
    """Rain amount whose exceedance share over `values` equals `share`.

    `share` 0 → +inf (never rains); 1 → 0 (any drop counts). Otherwise the
    threshold sits between the k-th and (k+1)-th wettest day, so exactly k days
    (or k/N as the share) count as rainy.
    """
    if share <= 0:
        return float("inf")
    if share >= 1:
        return 0.0
    ordered = sorted(values, reverse=True)
    n = len(ordered)
    k = max(1, min(n, round(share * n)))
    hi = ordered[k - 1]
    lo = ordered[k] if k < n else -1.0
    if hi <= 0:
        # not one rainy day in the whole month across the 10 years: keep it dry
        return float("inf")
    if hi <= lo:  # a flat stretch of identical wet values — exceed it strictly
        return hi + 1e-6
    return (hi + lo) / 2 + 1e-6


def week_series(days: list[Day], thresholds: list[float]) -> list[dict]:
    """52 raw weeks (rain probability, temperatures, humidity, daily beads)."""
    acc = [
        {"wet": 0, "n": 0, "tmax": [], "tmin": [], "rh": [], "pos_wet": [0] * 7, "pos_n": [0] * 7}
        for _ in range(52)
    ]
    for d in days:
        row = acc[d.week - 1]
        wet = 1 if d.precip >= thresholds[d.month] else 0
        row["wet"] += wet
        row["n"] += 1
        row["tmax"].append(d.tmax)
        row["tmin"].append(d.tmin)
        row["rh"].append(d.rh)
        row["pos_wet"][d.pos] += wet
        row["pos_n"][d.pos] += 1
    weeks = []
    for i, row in enumerate(acc, 1):
        if not row["n"]:
            raise ValueError(f"week {i} has no valid days")
        beads = "".join(
            "2" if row["pos_n"][p] and row["pos_wet"][p] / row["pos_n"][p] >= 0.5
            else "1" if row["pos_n"][p] and row["pos_wet"][p] / row["pos_n"][p] >= 0.25
            else "0"
            for p in range(7)
        )
        weeks.append(
            {
                "w": i,
                "rainProb": row["wet"] / row["n"],
                "tmax": statistics.fmean(row["tmax"]),
                "tmin": statistics.fmean(row["tmin"]),
                "rh": statistics.fmean(row["rh"]),
                "beads": beads,
            }
        )
    return weeks
