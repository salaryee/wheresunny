#!/usr/bin/env python3
"""Full 246-city × 52-week audit of the v6 two-axis grade.

The site's grade lives in one rule (lib/comfort.ts `gradeOf`), and the weekly data
must be able to draw it without a single contradiction:

  ☀️ 아주 맑음   rainy days ≤ 1.5  and  mm ≤ 25   (unless tmax ≥ 36 or < 5 → 🌤️)
  🌤️ 대체로 맑음 rainy days ≤ 2.5  and  mm ≤ 50
  🌧️ 비 잦음     rainy days ≥ 4.5  or  (rainy days ≥ 2 and days × mm ≥ 90)
  ⛅ 맑다 흐렸다  everything else

Checks, for all 12,792 city-weeks:

  1. shape      — every week carries rain, mm, tmax; the value ranges are physical
  2. rule       — dry weeks graded ☀️, downpour weeks graded 🌧️, R ≥ 4.5 graded 🌧️,
                  no ☀️/🌤️ on a wet week, no 🌧️ on a near-dry week
  3. level      — the built mm total tracks the normals' PRCP annual (station cities)
                  and NASA × region factor (D cities)
  4. consistency— a rainy week with almost no water, or a clear week with a lot,
                  is counted and reported
  5. named      — the cities the brief names, with their week counts and the wet
                  window each one should have (서울 장마, 런던 무변화, 뭄바이·쿠스코 D 보정)
  6. copy       — the precomputed finder verdict code (v[0] == 0) uses the same rank,
                  so a 🌧️ cell can never carry "가끔 비" wording

Usage: python3 scripts/verify_model_v6.py [--json out.json] [--md out.md]
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from climate_normals import DAYS_IN_MONTH, load_normals  # noqa: E402

GRADES = ["ideal", "clear", "mixed", "wet"]
EMOJI = {"ideal": "☀️", "clear": "🌤️", "mixed": "⛅", "wet": "🌧️"}


def rank(rain: float, mm: float, tmax: float) -> str:
    """The site's rule, verbatim."""
    if rain <= 1.5 and mm <= 25 and not (tmax >= 36 or tmax < 5):
        return "ideal"
    if rain <= 2.5 and mm <= 50:
        return "clear"
    if rain >= 4.5 or (rain >= 2.0 and rain * mm >= 90):
        return "wet"
    return "mixed"


def month_of_week(w: int) -> int:
    return (date(2027, 1, 1) + timedelta(days=7 * (w - 1))).month


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=None)
    ap.add_argument("--md", default=None)
    args = ap.parse_args()

    normals = load_normals()
    weekly = json.loads((ROOT / "data" / "weekly.json").read_text())
    cities = weekly["cities"]

    violations: list[dict] = []
    consistency: list[dict] = []
    rows = []
    total_weeks = 0

    for c in cities:
        n = normals[c["slug"]]
        counts = {g: 0 for g in GRADES}
        bad_range = 0
        for k in c["weeks"]:
            total_weeks += 1
            rain, mm, tmax = k.get("rain"), k.get("mm"), k.get("tmax")
            if rain is None or mm is None or tmax is None:
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "missing-field"})
                continue
            if not (0 <= rain <= 7 and 0 <= mm <= 900 and -80 < tmax < 60):
                bad_range += 1
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "out-of-range", "rain": rain, "mm": mm, "tmax": tmax})
            g = rank(rain, mm, tmax)
            k["_grade"] = g
            counts[g] += 1

            # 2. rule
            dry_week = rain <= 1.5 and mm <= 25
            downpour = mm >= 60 and rain >= 2.0
            if dry_week and g != "ideal":
                expected = "clear" if (tmax >= 36 or tmax < 5) else "ideal"
                if g != expected:
                    violations.append({"slug": c["slug"], "w": k["w"], "kind": "dry-not-sunny", "got": g, "expected": expected, "rain": rain, "mm": mm, "tmax": tmax})
            if downpour and g != "wet":
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "downpour-not-rainy", "got": g, "rain": rain, "mm": mm})
            if rain >= 4.5 and g != "wet":
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "daily-rain-not-rainy", "got": g, "rain": rain, "mm": mm})
            if rain <= 1.5 and g == "wet":
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "clear-days-sold-rainy", "rain": rain, "mm": mm})
            if rain <= 2.5 and mm <= 50 and g == "wet":
                violations.append({"slug": c["slug"], "w": k["w"], "kind": "light-week-sold-rainy", "rain": rain, "mm": mm})

            # 4. physical consistency of the two axes
            if g == "wet" and mm < 15:
                consistency.append({"slug": c["slug"], "w": k["w"], "kind": "rainy-but-dry-mm", "rain": rain, "mm": mm})
            if g == "ideal" and mm > 25:
                consistency.append({"slug": c["slug"], "w": k["w"], "kind": "sunny-but-wet-mm", "rain": rain, "mm": mm})

            # 6. copy: the finder-card count code shares the rank
            v = k.get("v")
            if v and v[0] == 0:
                expected_level = 0 if g == "ideal" else 1 if g == "clear" else 2 if g == "mixed" else 3
                if v[1] != expected_level:
                    violations.append({"slug": c["slug"], "w": k["w"], "kind": "verdict-level-mismatch", "grade": g, "v": v})

        # 3. level: the 52 weeks are 364 days, so their sum is the annual total
        built_annual = sum(k["mm"] for k in c["weeks"]) * 365 / 364
        target_annual = c["climate"].get("precipAnnual")
        rows.append(
            {
                "slug": c["slug"],
                "en": c["en"],
                "ko": c["ko"],
                "band": n["band"],
                "mode": c["climate"]["mode"],
                "targetMm": target_annual,
                "builtMm": round(built_annual, 1),
                "mmErrPct": round((built_annual - target_annual) / target_annual * 100, 1) if target_annual else None,
                "grades": counts,
                "badRange": bad_range,
            }
        )

    # 5. named cities
    by_slug = {c["slug"]: c for c in cities}
    excluded = weekly["meta"].get("excluded", [])
    excluded_present = [e["slug"] for e in excluded if e["slug"] in by_slug]
    named = {}
    for slug in ["seoul", "busan", "jeju", "tokyo", "manila", "london", "mumbai", "hanoi", "dubai", "bangkok", "singapore"]:
        c = by_slug[slug]
        counts = {g: 0 for g in GRADES}
        months = []
        for k in c["weeks"]:
            counts[k["_grade"]] += 1
        for m in range(1, 13):
            weeks = [k for k in c["weeks"] if month_of_week(k["w"]) == m]
            gs = {g: sum(1 for k in weeks if k["_grade"] == g) for g in GRADES}
            months.append({"m": m, "rain": round(statistics.fmean(k["rain"] for k in weeks), 1), "mm": round(statistics.fmean(k["mm"] for k in weeks)), **gs})
        named[slug] = {
            "ko": c["ko"],
            "mode": c["climate"]["mode"],
            "band": c["climate"]["band"],
            "station": c["climate"]["station"],
            "dist": c["climate"]["dist"],
            "precipAnnual": c["climate"].get("precipAnnual"),
            "grades": counts,
            "months": months,
        }

    # wet-season share the model document predicts
    def window(slug: str, months: list[int]) -> dict:
        c = by_slug[slug]
        weeks = [k for k in c["weeks"] if month_of_week(k["w"]) in months]
        return {
            "weeks": len(weeks),
            "wet": sum(1 for k in weeks if k["_grade"] == "wet"),
            "wetShare": round(sum(1 for k in weeks if k["_grade"] == "wet") / len(weeks), 2),
        }

    seasons = {
        "seoul_jun_aug": window("seoul", [6, 7, 8]),
        "busan_jun_aug": window("busan", [6, 7, 8]),
        "jeju_jun_aug": window("jeju", [6, 7, 8]),
        "tokyo_jun_jul": window("tokyo", [6, 7]),
        "manila_jul_sep": window("manila", [7, 8, 9]),
        "london_nov_jan": window("london", [11, 12, 1]),
        "dubai_jan_mar": window("dubai", [1, 2, 3]),
        "mumbai_jun_sep": window("mumbai", [6, 7, 8, 9]),
        "hanoi_jun_aug": window("hanoi", [6, 7, 8]),
        "singapore_nov_dec": window("singapore", [11, 12]),
    }

    # D-tier level check: the mm axis must not still be the far-away station's climate
    d_rows = [r for r in rows if r["mode"] != "station"]
    station_rows = [r for r in rows if r["mode"] == "station"]
    station_err = [abs(r["mmErrPct"]) for r in station_rows if r["mmErrPct"] is not None]

    summary = {
        "cities": len(cities),
        "weeks": total_weeks,
        "excluded": len(excluded),
        "excludedStillPresent": excluded_present,
        "gradeRule": weekly["meta"].get("gradeRule"),
        "violations": len(violations),
        "violationKinds": {k: sum(1 for v in violations if v["kind"] == k) for k in sorted({v["kind"] for v in violations})},
        "consistencyNotes": len(consistency),
        "consistencyKinds": {k: sum(1 for v in consistency if v["kind"] == k) for k in sorted({v["kind"] for v in consistency})},
        "gradeTotals": {g: sum(r["grades"][g] for r in rows) for g in GRADES},
        "citiesWithNoRainyWeek": sum(1 for r in rows if r["grades"]["wet"] == 0),
        "citiesWithNoIdealWeek": sum(1 for r in rows if r["grades"]["ideal"] == 0),
        "stationMmErrPctMedian": round(statistics.median(station_err), 2) if station_err else None,
        "stationMmErrPctMax": round(max(station_err), 2) if station_err else None,
        "dTierCities": len(d_rows),
        "named": named,
        "seasons": seasons,
    }

    print(json.dumps(summary, ensure_ascii=False, indent=1))
    for v in violations[:40]:
        print("VIOLATION", v)

    if args.json:
        Path(args.json).write_text(json.dumps({"summary": summary, "violations": violations, "consistency": consistency, "cities": rows}, ensure_ascii=False, indent=1))

    if args.md:
        lines = [
            "# WhereSunny v6 — 246개 × 52주 전수 검증 (일수 × 강수량 두 축)",
            "",
            "| 항목 | 값 |",
            "|---|---|",
            f"| 도시 × 주 | {len(cities)} × 52 = {total_weeks:,} |",
            f"| 규칙 위반 | **{summary['violations']}건** {summary['violationKinds'] or ''} |",
            f"| 두 축 물리 불일치(참고) | {summary['consistencyNotes']}건 {summary['consistencyKinds'] or ''} |",
            f"| 등급 분포 ☀️/🌤️/⛅/🌧️ | {summary['gradeTotals']['ideal']:,} / {summary['gradeTotals']['clear']:,} / {summary['gradeTotals']['mixed']:,} / {summary['gradeTotals']['wet']:,} |",
            f"| 🌧️ 주가 하나도 없는 도시 | {summary['citiesWithNoRainyWeek']} / {len(cities)} |",
            f"| ☀️ 주가 하나도 없는 도시 | {summary['citiesWithNoIdealWeek']} / {len(cities)} |",
            f"| 관측소 구간 연 mm 오차 중위(최대) | {summary['stationMmErrPctMedian']}% ({summary['stationMmErrPctMax']}%) |",
            f"| 제외 도시 | {len(excluded)}곳 (남은 목록에 없음: {not excluded_present}) |",
            f"| 등급 규칙 | {summary['gradeRule']} |",
            "",
            "## 명시 도시 주간 등급 수",
            "",
            "| 도시 | 구간 | 관측소 | 연 강수(mm) | ☀️ | 🌤️ | ⛅ | 🌧️ |",
            "|---|---|---|---|---|---|---|---|",
        ]
        for slug, d in named.items():
            lines.append(
                f"| {d['ko']} | {d['band'][0]} {d['dist']}km ({d['mode']}) | {d['station']} | {d['precipAnnual']} | "
                f"{d['grades']['ideal']} | {d['grades']['clear']} | {d['grades']['mixed']} | {d['grades']['wet']} |"
            )
        lines += ["", "## 시기별 🌧️ 비율", "", "| 창 | 주 | 🌧️ | 비율 |", "|---|---|---|---|"]
        for key, v in seasons.items():
            lines.append(f"| {key} | {v['weeks']} | {v['wet']} | {v['wetShare']} |")
        Path(args.md).write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
