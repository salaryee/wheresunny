#!/usr/bin/env python3
"""Turn the cached NASA POWER daily series into WhereSunny's static week data.

For every destination and every one of the 52 weeks of the year we average 10
years (2016-2025) of daily values, then smooth the 52-week curve with the M1
3-week weighted kernel [0.25 · w-1 + 0.50 · w + 0.25 · w+1] (see
notes/wheresunny-model-backtest-2026-12-11.md — it beat the raw mean in 225 of
246 cities):

  * rain probability  = share of days at or above the month's rain threshold.
                        The threshold is set from the WMO 1991–2020 climate
                        normal for that city×month (climate_normals.py), because
                        NASA over-counts rainy days by a median 39%.
  * rainy days        = rain probability x 7  ("how many of your 7 days will
                        likely be rained out")
  * rain mm           = the week's rain total from the same station's monthly
                        PRCP normal, smoothed with the same 3-week kernel. The
                        v6 grade reads this second axis too, so a week of three
                        dull days is not sold as clear as a week of three
                        downpours.
  * tmax / tmin / rh  = 10-year mean of the daily maximum / minimum / humidity
  * Clear Score       = 0-100 blend of dryness, temperature comfort, humidity
  * Clear & Shoulder  = a clear week sitting on the edge of a dry season
                        (the clear window before peak season crowds)
  * beads             = per-day-of-trip outlook (sun / partly / rain)

Nothing here is invented: every number is derived from the NASA POWER series,
with the monthly rain level from the WMO/NOAA normals.
Outputs:

  data/weekly.json           full dataset used at build time
  public/data/w01..w52.json  one file per week, fetched by the home screen
  public/data/cities.json    destination index for pickers / compare
"""

from __future__ import annotations

import json
import math
import statistics
import sys
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from destinations import DESTINATIONS  # noqa: E402
from climate_normals import (  # noqa: E402
    DAYS_IN_MONTH,
    NORMALS_SOURCE,
    implausible_stations,
    load_days,
    load_normals,
    monthly_precip,
    nasa_monthly_precip,
    nasa_share,
    precip_factors,
    regional_factors,
    target_precip,
    target_shares,
    threshold_for,
    week_mm_curve,
    week_series,
)

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"
PUBLIC = ROOT / "public" / "data"
EXCLUSIONS_PATH = OUT / "exclusions.json"
YEARS = list(range(2016, 2026))  # 10 complete years of observations
RAIN_MM = 1.0
SMOOTH = (0.25, 0.50, 0.25)  # M1: weight of (previous, current, next) week

# ---------------------------------------------------------------- broken grid years
def sane_years(days):
    """Drop a city-year whose rain total is a broken NASA grid, not weather.

    The 2026 out-of-time check found cities whose *annual* total was 10–15× the
    city's climate (Singapore 41,892 mm, Naples 10,768 mm). The same failure exists
    inside the 2016–2025 window this pipeline averages: Cagliari 2025 3,347 mm,
    Havana 2024 2,199 mm, Positano 2025 1,362 mm. A year that brings more than 2.5×
    the other years *and* at least 800 mm more is a broken series, and averaging it
    in distorts both axes for that city. Drop the year, keep the rest.
    """
    totals: dict[int, float] = defaultdict(float)
    counts: dict[int, int] = defaultdict(int)
    for d in days:
        totals[d.year] += d.precip
        counts[d.year] += 1
    years = sorted(totals)
    dropped: list[int] = []
    for y in years:
        others = [totals[x] for x in years if x != y]
        if len(others) < 3 or counts[y] < 300:
            continue
        base = statistics.fmean(others)
        if totals[y] > 2.5 * base and totals[y] - base > 800:
            dropped.append(y)
    if not dropped:
        return days, []
    keep = [d for d in days if d.year not in set(dropped)]
    return keep, sorted(dropped)


def excluded_slugs() -> dict[str, dict]:
    """Cities held out of the site because the model cannot describe them honestly.

    Only the regional-correction tier can fail this way: a city whose nearest WMO
    station is hundreds of km away (Cusco's is Arica, in the Atacama) takes its rain
    level from a region×month factor, and for a handful of terrain outliers that
    factor still reads the rainy season as mostly clear. Each entry carries the
    published normals it was measured against, so the exclusion can be re-checked:
    see notes/wheresunny-v7-exclusions-2026-12-11.md.
    """
    if not EXCLUSIONS_PATH.exists():
        return {}
    rows = json.loads(EXCLUSIONS_PATH.read_text())
    return {r["slug"]: r for r in rows.get("excluded", [])}

# ---------------------------------------------------------------- week bins
def week_window(year: int, w: int):
    start = date(year, 1, 1) + timedelta(days=7 * (w - 1))
    end = min(start + timedelta(days=6), date(year, 12, 31))
    return start, end


# ---------------------------------------------------------------- score
def clear_score(rain_prob: float, tmean: float, rh: float) -> int:
    dry = 1.0 - rain_prob
    comfort = math.exp(-(((tmean - 23.5) / 9.5) ** 2))
    humidity = 1.0 if rh <= 55 else math.exp(-(((rh - 55) / 26) ** 2))
    raw = 100.0 * (0.60 * dry + 0.27 * comfort + 0.13 * humidity)
    return max(1, min(100, round(raw)))


# ---------------------------------------------------------------- aggregation
def load_raw(slug: str) -> dict:
    return json.loads((RAW / f"{slug}.json").read_text())


def city_weeks(
    dest: dict,
    days,
    normals: dict,
    factors: dict,
    prcp_factors_by_region: dict,
    demoted: set[str],
) -> tuple[list[dict], float, dict]:
    """52 raw weeks for one city, with both rain levels set by the normals."""
    raw = load_raw(dest["slug"])
    elev = raw.get("geometry", {}).get("coordinates", [None, None, None])[2]
    nasa = nasa_share(days)
    shares, mode = target_shares(dest["slug"], nasa, normals, factors, dest["region"], demoted)
    buckets = monthly_precip(days)
    thresholds = [threshold_for(buckets[m], shares[m]) for m in range(12)]
    weeks = week_series(days, thresholds)

    prcp = target_precip(
        dest["slug"],
        nasa_monthly_precip(days, len(YEARS)),
        normals,
        prcp_factors_by_region,
        dest["region"],
        demoted,
    )
    for k, mm in zip(weeks, week_mm_curve(prcp)):
        k["mm"] = mm

    n = normals[dest["slug"]]
    info = {
        "band": n["band"],
        "station": n["station"],
        "dist": round(n["dist_km"], 1),
        "annual": n["annual"],
        "precipAnnual": round(sum(prcp), 1),
        "mode": mode,
    }
    return weeks, elev, info


def smooth_weeks(weeks: list[dict]) -> list[dict]:
    """M1: 3-week weighted smoothing, circular over the year (week 52 wraps to week 1).

    Weather in a week is not independent of the weeks beside it, so the noisy 10-year
    mean is smoothed with [0.25, 0.50, 0.25]. The week's own daily beads stay untouched:
    they describe which day of the week tends to rain, not the week's totals.
    """
    n = len(weeks)
    out = []
    for i, k in enumerate(weeks):
        prev, nxt = weeks[(i - 1) % n], weeks[(i + 1) % n]
        a, b, c = SMOOTH
        out.append(
            {
                "w": k["w"],
                "rainProb": a * prev["rainProb"] + b * k["rainProb"] + c * nxt["rainProb"],
                "mm": a * prev["mm"] + b * k["mm"] + c * nxt["mm"],
                "tmax": a * prev["tmax"] + b * k["tmax"] + c * nxt["tmax"],
                "tmin": a * prev["tmin"] + b * k["tmin"] + c * nxt["tmin"],
                "rh": a * prev["rh"] + b * k["rh"] + c * nxt["rh"],
                "beads": k["beads"],
            }
        )
    return out


def round_weeks(weeks: list[dict]) -> list[dict]:
    """Score and the wire values, computed from the smoothed curve."""
    out = []
    for k in weeks:
        p, tm, tn, hh = k["rainProb"], k["tmax"], k["tmin"], k["rh"]
        out.append(
            {
                "w": k["w"],
                "score": clear_score(p, (tm + tn) / 2, hh),
                "rain": round(p * 7, 1),
                "mm": round(k["mm"], 1),
                "rainProb": round(p, 3),
                "tmax": round(tm, 1),
                "tmin": round(tn, 1),
                "rh": round(hh),
                "beads": k["beads"],
            }
        )
    return out


# ---------------------------------------------------------------- seasons
def sky_rank(rain: float, mm: float, tmax: float) -> int:
    """3 아주 맑음 · 2 대체로 맑음 · 1 맑다 흐렸다 · 0 비 잦음 — lib/comfort.ts, same rule.

    Two axes: how often it rains (rainy days) and how much falls (mm). A week is
    clear only when both are low, and rainy when it rains almost daily *or* when a
    few days bring a lot (days × mm ≥ 90). The 36°C / 5°C guard keeps an extreme
    week from being sold as the clearest sky.

    v7 widened the clear cuts to R≤1.5 & P≤25 (☀️) and R≤2.5 & P≤50 (🌤️): a 10-year
    mean compresses the year's spread, and the 2026 out-of-time check measured that
    half a day more at each cut lifts exact agreement by 7–8 points without adding
    serious misses (notes/wheresunny-2026-oot-validation-2026-12-11.md §6).
    """
    if rain <= 1.5 and mm <= 25 and not (tmax >= 36 or tmax < 5):
        return 3
    if rain <= 2.5 and mm <= 50:
        return 2
    if rain >= 4.5 or (rain >= 2.0 and rain * mm >= 90):
        return 0
    return 1


def longest_dry_run(weeks: list[dict]) -> tuple[int, int]:
    """Longest circular run of clear weeks (☀️·🌤️). Returns (start index, length)."""
    flags = [sky_rank(k["rain"], k["mm"], k["tmax"]) >= 2 for k in weeks]
    n = len(flags)
    if all(flags):
        return 0, n
    best = (0, 0)
    k = 0
    while k < n:
        if flags[k]:
            j = k
            while j < n and flags[j]:
                j += 1
            if j - k > best[1]:
                best = (k, j - k)
            k = j
        else:
            k += 1
    # wrap-around merge
    if flags[0] and flags[-1]:
        head = 0
        while head < n and flags[head]:
            head += 1
        tail = 0
        while tail < n and flags[n - 1 - tail]:
            tail += 1
        if head + tail > best[1]:
            best = ((n - tail) % n, head + tail)
    return best


def assign_badges(weeks: list[dict]) -> None:
    start, length = longest_dry_run(weeks)
    n = len(weeks)
    for k in weeks:
        k["badge"] = ""
    if length < 4:
        return
    for off in range(length):
        idx = (start + off) % n
        edge = min(off, length - 1 - off)
        wk = weeks[idx]
        if wk["score"] < 62:
            continue
        wk["badge"] = "s" if edge < 3 else "p"
        wk["peakStart"] = start
        wk["peakLen"] = length


def grade_rank(k: dict) -> int:
    """The sky rank of a built week — the same rule the site draws."""
    return sky_rank(k["rain"], k["mm"], k["tmax"])


def best_windows(weeks: list[dict], count: int = 3) -> list[list[int]]:
    """The clearest 2-week windows: the pair's weaker grade first, then comfort.

    "가장 맑은 2주" has to be the clearest stretch on the same scale the grid draws, so a
    window is ranked by the lower grade of its two weeks and only then by the mean Clear
    Score. Cities with no clear week at all (a year-round rainy season) fall back to the
    score, which is what they had before.
    """
    n = len(weeks)
    cands = []
    for i in range(n):
        a, b = weeks[i], weeks[(i + 1) % n]
        cands.append((min(grade_rank(a), grade_rank(b)), round((a["score"] + b["score"]) / 2), i))
    cands.sort(reverse=True)
    picked: list[tuple[int, int]] = []
    out: list[list[int]] = []
    for _rank, score, i in cands:
        span = {i, (i + 1) % n}
        if any(span & p for p in picked):
            continue
        picked.append(span)
        out.append([i + 1, (i + 1) % n + 1, score])
        if len(out) == count:
            break
    return out


def verdicts(weeks: list[dict]) -> None:
    """Pre-compute the one-line verdict the finder card shows for each week.

    code 0 = just the rainy-day count (a = 0 clear / 1 mostly dry / 2 showers)
    code 1 = rain drops vs the first week of the month (a = % drop, b = that week)
    code 2 = clear now, rain returns (a = weeks ahead)
    code 3 = dry and warm, N weeks before peak season (a = weeks ahead)
    code 4 = rain drops vs last week (a = % drop, b = that week)
    """
    n = len(weeks)
    for k in weeks:
        i = k["w"] - 1
        first = weeks[k["monthFirst"] - 1]
        drop = round((first["rain"] - k["rain"]) / first["rain"] * 100) if first["rain"] > 0.4 else 0
        if drop >= 25 and k["rain"] <= first["rain"] - 0.3:
            k["v"] = [1, drop, k["monthFirst"]]
            continue
        prev = weeks[(i - 1) % n]
        prev_drop = round((prev["rain"] - k["rain"]) / prev["rain"] * 100) if prev["rain"] > 0.4 else 0
        if prev_drop >= 25 and k["rain"] <= prev["rain"] - 0.3:
            k["v"] = [4, prev_drop, prev["w"]]
            continue
        if k["nextWet"] and k["nextWet"]["in"] <= 5:
            k["v"] = [2, k["nextWet"]["in"], 0]
            continue
        if k["badge"] == "s" and "peakStart" in k:
            ahead = (k["peakStart"] - i) % n
            if 1 <= ahead <= 12:
                k["v"] = [3, ahead, 0]
                continue
        # count code for the finder card: clear / mostly dry / showers / rainy, on the
        # same sky rank the grid draws so the words never contradict the colour
        rank = sky_rank(k["rain"], k["mm"], k["tmax"])
        level = 0 if rank == 3 else 1 if rank == 2 else 2 if rank == 1 else 3
        k["v"] = [0, level, 0]


def week_extras(weeks: list[dict]) -> None:
    n = len(weeks)
    for k in weeks:
        i = k["w"] - 1
        prev = weeks[(i - 1) % n]
        nxt = weeks[(i + 1) % n]
        k["vsPrev"] = round(k["rain"] - prev["rain"], 1)
        # first week of the same calendar month
        start, _ = week_window(2026, k["w"])
        month_first = k["w"]
        for back in range(1, 6):
            s2, _ = week_window(2026, (i - back) % n + 1)
            if s2.month != start.month:
                break
            month_first = (i - back) % n + 1
        k["monthFirst"] = month_first
        # next noticeably wetter week within 10
        nxt_wet = None
        for step in range(1, 11):
            cand = weeks[(i + step) % n]
            if cand["rain"] >= max(k["rain"] + 1.5, 2.0):
                nxt_wet = {"in": step, "rain": cand["rain"]}
                break
        k["nextWet"] = nxt_wet
        k["next"] = {"rain": nxt["rain"], "score": nxt["score"]}


def build_city(
    dest: dict,
    days,
    normals: dict,
    factors: dict,
    prcp_factors_by_region: dict,
    demoted: set[str],
) -> dict:
    raw_weeks, elev, climate = city_weeks(dest, days, normals, factors, prcp_factors_by_region, demoted)
    weeks = round_weeks(smooth_weeks(raw_weeks))
    assign_badges(weeks)
    week_extras(weeks)
    verdicts(weeks)
    best = best_windows(weeks)
    scored = sorted(weeks, key=lambda k: k["score"])
    return {
        "slug": dest["slug"],
        "en": dest["en"],
        "ko": dest["ko"],
        "countryEn": dest["country_en"],
        "countryKo": dest["country_ko"],
        "cc": dest["cc"],
        "region": dest["region"],
        "lat": round(dest["lat"], 2),
        "lon": round(dest["lon"], 2),
        "elev": int(round(elev)) if isinstance(elev, (int, float)) else None,
        "climate": climate,
        "weeks": weeks,
        "best": best,
        "worstWeek": scored[-1]["w"] if scored else 1,
        "bestWeek": scored[0]["w"] if scored else 1,
    }


def main() -> None:
    normals = load_normals()
    dropped = excluded_slugs()
    destinations = [d for d in DESTINATIONS if d["slug"] not in dropped]
    if dropped:
        missing_ex = [s for s in dropped if s not in {d["slug"] for d in DESTINATIONS}]
        if missing_ex:
            raise SystemExit(f"exclusions name unknown cities: {', '.join(sorted(missing_ex))}")
        print(f"  held out of the site: {', '.join(sorted(dropped))}")

    missing = [d["slug"] for d in destinations if d["slug"] not in normals]
    if missing:
        raise SystemExit(f"no climate normals for: {', '.join(missing)}")

    # pass 1: daily series + NASA's own monthly rain share (the baseline the normals correct)
    raw_days = {d["slug"]: load_days(d["slug"], RAW, YEARS) for d in DESTINATIONS}
    broken: dict[str, list[int]] = {}
    days_by = {}
    for slug, days in raw_days.items():
        kept, years = sane_years(days)
        days_by[slug] = kept
        if years:
            broken[slug] = years
    if broken:
        print("  broken grid years dropped: " + ", ".join(f"{s} {y}" for s, y in sorted(broken.items())))

    share_by = {slug: nasa_share(days) for slug, days in days_by.items()}
    region_of = {d["slug"]: d["region"] for d in DESTINATIONS}
    factors = regional_factors(share_by, region_of, normals)
    nasa_annual = {slug: sum(shares[m] * DAYS_IN_MONTH[m] for m in range(12)) for slug, shares in share_by.items()}
    demoted = implausible_stations(normals, nasa_annual)
    if demoted:
        print(f"  stations judged unusable, handled by region: {', '.join(sorted(demoted))}")
    # the mm axis gets the same region × month correction, measured in millimetres
    nasa_mm = {slug: nasa_monthly_precip(d, len(YEARS)) for slug, d in days_by.items()}
    prcp_factors_by_region = precip_factors(nasa_mm, region_of, normals)

    cities = []
    for i, dest in enumerate(destinations, 1):
        cities.append(
            build_city(dest, days_by[dest["slug"]], normals, factors, prcp_factors_by_region, demoted)
        )
        if i % 25 == 0:
            print(f"  built {i}/{len(destinations)}")

    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    bands: dict[str, int] = {}
    for c in cities:
        bands[c["climate"]["band"]] = bands.get(c["climate"]["band"], 0) + 1
    payload = {
        "meta": {
            "generated": date.today().isoformat(),
            "source": "NASA POWER daily point API (T2M_MAX, T2M_MIN, PRECTOTCORR, RH2M)",
            "climateNormals": {
                "source": NORMALS_SOURCE,
                "period": "1991-2020",
                "method": "monthly DP01 sets the rainy-day share; the city's own NASA daily quantile sets the threshold, so week-to-week shape survives",
                "stationCities": sum(1 for c in cities if c["climate"]["mode"] == "station"),
                "regionalCities": sum(1 for c in cities if c["climate"]["mode"] == "regional"),
                "demotedStations": sorted(demoted),
                "bands": bands,
            },
            "years": YEARS,
            "rainThresholdMm": RAIN_MM,
            "model": "v7 · days × mm two-axis grade (widened clear cuts), M1 3-week smoothing 0.25/0.50/0.25",
            "gradeRule": "ideal R≤1.5 & P≤25 · clear R≤2.5 & P≤50 · wet R≥4.5 or (R≥2 & R*P≥90) · mixed otherwise; tmax≥36 or <5 drops ideal to clear",
            "brokenGridYears": broken,
            "excluded": [
                {"slug": s, "ko": dropped[s].get("ko"), "en": dropped[s].get("en"), "reason": dropped[s].get("reason")}
                for s in sorted(dropped)
            ],
            "weekDefinition": "week 1 = Jan 1-7, week 52 = Dec 24-31",
        },
        "cities": cities,
    }
    (OUT / "weekly.json").write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))

    # per-week slices for the finder screen
    for w in range(1, 53):
        rows = []
        for c in cities:
            k = c["weeks"][w - 1]
            rows.append(
                [c["slug"], k["score"], k["rain"], k["mm"], k["tmax"], k["tmin"], k["rh"], k["beads"], k["badge"], k["v"]]
            )
        (PUBLIC / f"w{w:02d}.json").write_text(json.dumps(rows, separators=(",", ":")))

    # name → slug index for /api/geo (IP city matching). Same normalisation as
    # app/api/geo/route.ts: lower-case, strip accents, non-alphanumerics → space.
    def norm(text: str) -> str:
        import unicodedata

        folded = unicodedata.normalize("NFKD", text)
        ascii_only = "".join(ch for ch in folded if not unicodedata.combining(ch)).lower()
        return " ".join("".join(ch if ch.isalnum() else " " for ch in ascii_only).split())

    geo = {}
    for c in cities:
        for key in (c["slug"].replace("-", " "), norm(c["en"]), c["ko"]):
            geo.setdefault(key, c["slug"])
    (OUT / "geo-cities.json").write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")))

    index = [
        {
            "slug": c["slug"],
            "en": c["en"],
            "ko": c["ko"],
            "cEn": c["countryEn"],
            "cKo": c["countryKo"],
            "cc": c["cc"],
            "r": c["region"],
            "la": c["lat"],
            "lo": c["lon"],
            "best": c["best"][0][2],
        }
        for c in cities
    ]
    (PUBLIC / "cities.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))

    size = (OUT / "weekly.json").stat().st_size
    print(f"{len(cities)} cities · data/weekly.json {size / 1024:.0f} KB · per-week slices in public/data/")


if __name__ == "__main__":
    main()
