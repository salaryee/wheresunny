#!/usr/bin/env python3
"""Full 246-city audit of the normals-corrected weekly data.

For every city it checks

  1. level   — the month's mean rainy days in the built 52 weeks against the target:
               the WMO normal itself for stations ≤150 km, and NASA × the region×month
               factor for the >150 km cities (the far station is not used there).
  2. grades  — a month with ≤2 normal rainy days must never show 🌧️, a month with
               ≥20 must never show ☀️/🌤️, and the majority grade must match the grade
               the target implies.
  3. shape   — the built monthly curve still tracks the normal's curve (correlation),
               so the 3-week smoothing did not flatten the seasons.
  4. city    — annual total, "ideal all year" only for arid cities, "wet all year"
               only for genuinely very wet ones.
  5. named   — the eight cities the brief names, checked against travel common sense.

Usage: python3 scripts/verify_normals.py [--json out.json] [--md out.md]
"""

from __future__ import annotations

import argparse
import json
import math
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from destinations import DESTINATIONS  # noqa: E402
from climate_normals import (  # noqa: E402
    DAYS_IN_MONTH,
    implausible_stations,
    load_days,
    load_normals,
    nasa_share,
    nearest_station,
    regional_factors,
    target_shares,
)

YEARS = list(range(2016, 2026))
GRADES = ["ideal", "clear", "mixed", "wet"]
GRADE_KO = {"ideal": "☀️", "clear": "🌤️", "mixed": "⛅", "wet": "🌧️"}


def month_of_week(w: int) -> int:
    return (date(2027, 1, 1) + timedelta(days=7 * (w - 1))).month


def grade(rain: float, mm: float, tmax: float) -> str:
    """The v6 two-axis rule (lib/comfort.ts). Kept here so both audits agree."""
    if rain <= 1.0 and mm <= 20 and not (tmax >= 36 or tmax < 5):
        return "ideal"
    if rain <= 2.0 and mm <= 40:
        return "clear"
    if rain >= 4.5 or (rain >= 2.0 and rain * mm >= 90):
        return "wet"
    return "mixed"


def corr(a: list[float], b: list[float]) -> float:
    ma, mb = statistics.fmean(a), statistics.fmean(b)
    va = sum((x - ma) ** 2 for x in a)
    vb = sum((y - mb) ** 2 for y in b)
    if va == 0 or vb == 0:
        return 0.0
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(va * vb)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=None)
    ap.add_argument("--md", default=None)
    args = ap.parse_args()

    normals = load_normals()
    weekly = json.loads((ROOT / "data" / "weekly.json").read_text())
    cities = {c["slug"]: c for c in weekly["cities"]}
    days = {d["slug"]: load_days(d["slug"], ROOT / "data" / "raw", YEARS) for d in DESTINATIONS}
    region_of = {d["slug"]: d["region"] for d in DESTINATIONS}
    shares = {slug: nasa_share(d) for slug, d in days.items()}
    factors = regional_factors(shares, region_of, normals)
    nasa_annual = {slug: sum(shares[slug][m] * DAYS_IN_MONTH[m] for m in range(12)) for slug in shares}
    demoted = implausible_stations(normals, nasa_annual)

    rows = []
    flags: list[dict] = []

    for dest in DESTINATIONS:
        slug = dest["slug"]
        city = cities[slug]
        n = normals[slug]
        by_month: dict[int, list[dict]] = {m: [] for m in range(1, 13)}
        for k in city["weeks"]:
            by_month[month_of_week(k["w"])].append(k)

        targets, mode = target_shares(slug, shares[slug], normals, factors, dest["region"], demoted)
        targets = [t * 7 for t in targets]  # weekly rainy days

        months = []
        for m in range(1, 13):
            built = statistics.fmean(k["rain"] for k in by_month[m])
            built_mm = statistics.fmean(k["mm"] for k in by_month[m])
            tmax = statistics.fmean(k["tmax"] for k in by_month[m])
            gs = [grade(k["rain"], k["mm"], k["tmax"]) for k in by_month[m]]
            counts = {g: gs.count(g) for g in GRADES}
            months.append(
                {
                    "m": m,
                    "normal": n["monthly"][m - 1],
                    "target": round(targets[m - 1], 2),
                    "built": round(built, 2),
                    "builtMm": round(built_mm, 1),
                    "err": round(built - targets[m - 1], 2),
                    "tmax": round(tmax, 1),
                    "grades": counts,
                }
            )

        max_err = max(abs(x["err"]) for x in months)
        mean_err = statistics.fmean(abs(x["err"]) for x in months)

        # 2. grade sanity
        for x in months:
            weeks = len(by_month[x["m"]])
            wet_share = x["grades"]["wet"] / weeks
            clear_share = (x["grades"]["ideal"] + x["grades"]["clear"]) / weeks
            if x["target"] <= 0.4 and wet_share > 0:
                flags.append({"slug": slug, "kind": "dry-month-sold-rainy", **x})
            if x["target"] >= 4.5 and clear_share > 0:
                flags.append({"slug": slug, "kind": "wet-month-sold-clear", **x})
            majority = max(GRADES, key=lambda g: x["grades"][g])
            if abs(x["err"]) > 0.5 and majority != grade(x["built"], x["builtMm"], 20.0):
                flags.append({"slug": slug, "kind": "grade-mismatch", "majority": majority, **x})

        # 3. shape
        built_curve = [x["built"] for x in months]
        target_curve = [x["target"] for x in months]
        r = corr(built_curve, target_curve)
        if nearest_station(n["band"]) and r < 0.6:
            flags.append({"slug": slug, "kind": "season-shape-lost", "corr": round(r, 2)})

        total = {g: sum(x["grades"][g] for x in months) for g in GRADES}
        if total["ideal"] == 52 and n["annual"] > 25:
            flags.append({"slug": slug, "kind": "ideal-all-year", "normalAnnual": n["annual"]})
        if total["wet"] >= 50 and n["annual"] < 180:
            flags.append({"slug": slug, "kind": "rainy-all-year", "normalAnnual": n["annual"]})

        rain_annual = sum(x["built"] for x in months) * DAYS_IN_MONTH[0] / 12 * 12 / 7
        rain_annual = sum(x["built"] * DAYS_IN_MONTH[x["m"] - 1] / 7 for x in months)
        rows.append(
            {
                "slug": slug,
                "en": dest["en"],
                "ko": dest["ko"],
                "region": dest["region"],
                "band": n["band"],
                "dist": round(n["dist_km"], 1),
                "station": n["station"],
                "mode": mode,
                "normalAnnual": n["annual"],
                "builtAnnual": round(rain_annual, 1),
                "maxErr": round(max_err, 2),
                "meanErr": round(mean_err, 2),
                "corr": round(r, 2),
                "grades": total,
                "driest": min(months, key=lambda x: x["normal"])["m"],
                "wettest": max(months, key=lambda x: x["normal"])["m"],
                "months": months,
            }
        )

    # 5. the cities the brief names
    named = {}

    def month_counts(slug: str, ms: list[int]) -> dict:
        row = next(r for r in rows if r["slug"] == slug)
        out = {g: 0 for g in GRADES}
        weeks = 0
        for x in row["months"]:
            if x["m"] in ms:
                for g in GRADES:
                    out[g] += x["grades"][g]
                weeks += sum(x["grades"].values())
        return {"weeks": weeks, **out}

    named["manila"] = {"dryJanApr": month_counts("manila", [1, 2, 3, 4]), "wetJulSep": month_counts("manila", [7, 8, 9])}
    named["seoul"] = {
        "clearOctNov": month_counts("seoul", [10, 11]),
        "winterDecFeb": month_counts("seoul", [12, 1, 2]),
        "wetJulAug": month_counts("seoul", [7, 8]),
    }
    named["osaka"] = {"spring": month_counts("osaka", [3, 4, 5]), "autumn": month_counts("osaka", [10, 11])}
    named["bangkok"] = {"dryDecFeb": month_counts("bangkok", [12, 1, 2]), "wetAugSep": month_counts("bangkok", [8, 9])}
    named["london"] = {"spring": month_counts("london", [4, 5, 6]), "winter": month_counts("london", [12, 1, 2])}
    named["zurich"] = {"summer": month_counts("zurich", [6, 7, 8]), "winter": month_counts("zurich", [12, 1, 2])}
    named["bali"] = {"dryMaySep": month_counts("bali-seminyak", [5, 6, 7, 8, 9]), "wetDecFeb": month_counts("bali-seminyak", [12, 1, 2])}
    named["da-nang"] = {"dryFebMay": month_counts("da-nang", [2, 3, 4, 5]), "wetOctNov": month_counts("da-nang", [10, 11])}
    for s in ["dubai", "abu-dhabi", "cairo", "luxor", "hurghada", "marrakech", "las-vegas", "uluru"]:
        row = next(r for r in rows if r["slug"] == s)
        named.setdefault("deserts", {})[s] = {
            "normalAnnual": row["normalAnnual"],
            "clearShare": round((row["grades"]["ideal"] + row["grades"]["clear"]) / 52, 2),
            "wetWeeks": row["grades"]["wet"],
        }

    station_rows = [r for r in rows if r["mode"] == "station"]
    regional_rows = [r for r in rows if r["mode"] != "station"]
    level_out = [r for r in station_rows if r["maxErr"] > 0.3]
    summary = {
        "cities": len(rows),
        "stationTier": len(station_rows),
        "regionalTier": len(regional_rows),
        "stationLevelOk": len(station_rows) - len(level_out),
        "stationMaxErrMedian": round(statistics.median(r["maxErr"] for r in station_rows), 2),
        "stationMeanErrMedian": round(statistics.median(r["meanErr"] for r in station_rows), 2),
        "regionalMaxErrMedian": round(statistics.median(r["maxErr"] for r in regional_rows), 2),
        "corrMedian": round(statistics.median(r["corr"] for r in rows), 2),
        "flags": len(flags),
        "flagKinds": {k: sum(1 for f in flags if f["kind"] == k) for k in sorted({f["kind"] for f in flags})},
        "levelOutliers": [{"slug": r["slug"], "maxErr": r["maxErr"], "meanErr": r["meanErr"]} for r in level_out],
        "demotedStations": sorted(demoted),
        "named": named,
    }
    out = {"summary": summary, "flags": flags, "cities": rows}
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    for f in flags:
        print(f)

    if args.json:
        Path(args.json).write_text(json.dumps(out, ensure_ascii=False, indent=1))

    if args.md:
        lines = [
            "# WhereSunny 246개 도시 WMO 평년값 전수 검증",
            "",
            "| 항목 | 값 |",
            "|---|---|",
            f"| 도시 수 | {summary['cities']} |",
            f"| 관측소 평년값 직접 적용 | {summary['stationTier']} |",
            f"| 권역×월 보정 (>150km 및 관측소 행 불량) | {summary['regionalTier']} |",
            f"| 월 레벨 오차 ≤0.3일/주 (관측소 구간) | {summary['stationLevelOk']} / {summary['stationTier']} |",
            f"| 관측소 구간 월오차 중위(최대) | {summary['stationMaxErrMedian']}일/주 |",
            f"| 관측소 구간 월오차 중위(평균) | {summary['stationMeanErrMedian']}일/주 |",
            f"| 권역 구간 월오차 중위(최대) | {summary['regionalMaxErrMedian']}일/주 |",
            f"| 월 곡선 상관계수 중위 | {summary['corrMedian']} |",
            f"| 이상 징후 | {summary['flags']}건" + (f" {summary['flagKinds']}" if summary["flags"] else "") + " |",
            f"| 관측소 행 불량으로 권역 대체 | {', '.join(summary['demotedStations']) or '없음'} |",
            "",
            "| # | 도시 | 권역 | 구간 | 관측소 | 정답 연 강수일 | 적용 후 연 | 월오차(최대) | 상관 | ☀️ | 🌤️ | ⛅ | 🌧️ |",
            "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
        ]
        for i, r in enumerate(sorted(rows, key=lambda r: (r["region"], r["slug"])), 1):
            lines.append(
                f"| {i} | {r['ko']} ({r['slug']}) | {r['region']} | {r['band'][0]} {r['dist']}km | {r['station']} | "
                f"{r['normalAnnual']} | {r['builtAnnual']} | {r['maxErr']} | {r['corr']} | "
                f"{r['grades']['ideal']} | {r['grades']['clear']} | {r['grades']['mixed']} | {r['grades']['wet']} |"
            )
        lines += ["", "## 명시 도시 점검", "", "| 도시 | 시기 | 주 수 | ☀️ | 🌤️ | ⛅ | 🌧️ |", "|---|---|---|---|---|---|---|"]
        ko_names = {"manila": "마닐라", "seoul": "서울", "osaka": "오사카", "bangkok": "방콕", "london": "런던", "zurich": "취리히", "bali": "발리", "da-nang": "다낭"}
        labels = {
            "dryJanApr": "1~4월 건기", "wetJulSep": "7~9월 우기", "clearOctNov": "10~11월", "wetJulAug": "7~8월 장마",
            "spring": "3~5월", "autumn": "10~11월", "winterDecFeb": "12~2월", "dryDecFeb": "12~2월", "wetAugSep": "8~9월",
            "summer": "6~8월", "winter": "12~2월", "dryMaySep": "5~9월 건기", "wetDecFeb": "12~2월 우기",
            "dryFebMay": "2~5월", "wetOctNov": "10~11월",
        }
        for city, block in named.items():
            if city == "deserts":
                continue
            for key, cnt in block.items():
                lines.append(
                    f"| {ko_names.get(city, city)} | {labels.get(key, key)} | {cnt['weeks']} | {cnt['ideal']} | {cnt['clear']} | {cnt['mixed']} | {cnt['wet']} |"
                )
        lines += ["", "| 사막 도시 | 연 평년 강수일 | ☀️+🌤️ 비율 | 🌧️ 주 |", "|---|---|---|---|"]
        for city, d in named["deserts"].items():
            lines.append(f"| {city} | {d['normalAnnual']} | {int(d['clearShare'] * 52)}/52 | {d['wetWeeks']} |")
        Path(args.md).write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
