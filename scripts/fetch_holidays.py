#!/usr/bin/env python3
"""Public holidays per country, binned into WhereSunny's 52 weeks.

Source: Nager.Date (https://date.nager.at) — free, no key, MIT-licensed, public
holiday data for 110+ countries. Called at build time only; the site reads static
JSON, so there are zero runtime API calls.

Output
  public/data/holidays/index.json   [{ code, name }]  — the countries we cover
  public/data/holidays/{CC}.json    { code, name, years: { "2027": { "6": [day…] } } }

A day is { date, local, en, long }:
  local  the name in the country's own language (Nager's localName; Korean for KR)
  en     the English name
  long   true when the day sits inside a 3+ day break that includes a Friday or a
         Monday (설날, 추석, Memorial Day …), so the UI can say "연휴"

Week bins match the site exactly: week 1 = Jan 1–7, week 52 = Dec 24–31.

Usage: python3 scripts/fetch_holidays.py [--years 2026 2027 2028]
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "holidays"
API = "https://date.nager.at/api/v3"


def get_json(url: str, tries: int = 3):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=30) as res:
                return json.loads(res.read().decode("utf-8"))
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
            if attempt == tries - 1:
                raise
            print(f"    retry {url} ({exc})", file=sys.stderr)
            time.sleep(1.5 * (attempt + 1))


def week_of(day: date, year: int) -> int:
    return min(52, (day - date(year, 1, 1)).days // 7 + 1)


def mark_long_weekends(days: list[dict]) -> None:
    """Flag each holiday in a 3+ day break that includes a Friday or a Monday."""
    holidays = {date.fromisoformat(d["date"]) for d in days}
    for d in days:
        cur = date.fromisoformat(d["date"])
        # the contiguous run of non-working days around this holiday
        start = cur
        while True:
            prev = start - timedelta(days=1)
            if prev in holidays or prev.weekday() >= 5:
                start = prev
            else:
                break
        end = cur
        while True:
            nxt = end + timedelta(days=1)
            if nxt in holidays or nxt.weekday() >= 5:
                end = nxt
            else:
                break
        length = (end - start).days + 1
        weekdays_in_run = {start.weekday(), end.weekday()}
        touches_fri_or_mon = any(
            (start + timedelta(days=i)).weekday() in (4, 0) for i in range(length)
        )
        d["long"] = bool(length >= 3 and touches_fri_or_mon)


def build_country(code: str, years: list[int]) -> dict | None:
    days: list[dict] = []
    for year in years:
        data = get_json(f"{API}/PublicHolidays/{year}/{code}")
        for row in data:
            types = row.get("types") or []
            # Observance-only entries (state offices, banks, flags) are not days off
            if types and not ({"Public", "Bank"} & set(types)):
                continue
            days.append(
                {
                    "date": row["date"],
                    "local": row.get("localName") or row.get("name"),
                    "en": row.get("name") or row.get("localName"),
                    "long": False,
                }
            )
    if not days:
        return None
    days.sort(key=lambda d: d["date"])
    dedup: dict[str, dict] = {}
    for d in days:
        dedup.setdefault(d["date"], d)
    days = list(dedup.values())
    mark_long_weekends(days)

    weeks: dict[str, dict[str, list[dict]]] = {str(y): {} for y in years}
    for d in days:
        day = date.fromisoformat(d["date"])
        if day.year not in years:
            continue
        w = week_of(day, day.year)
        weeks[str(day.year)].setdefault(str(w), []).append(d)
    return {"code": code, "years": weeks}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--years", nargs="+", type=int, default=[2026, 2027, 2028])
    args = ap.parse_args()

    countries = get_json(f"{API}/AvailableCountries")
    OUT.mkdir(parents=True, exist_ok=True)

    index = []
    ok = 0
    for i, c in enumerate(countries, 1):
        code, name = c["countryCode"], c["name"]
        try:
            payload = build_country(code, args.years)
        except Exception as exc:  # noqa: BLE001 — one bad country must not stop the build
            print(f"  {code} skipped: {exc}", file=sys.stderr)
            continue
        if not payload:
            continue
        payload["name"] = name
        (OUT / f"{code}.json").write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        )
        index.append({"code": code, "name": name})
        ok += 1
        if i % 10 == 0:
            print(f"  {i}/{len(countries)} countries")
        time.sleep(0.15)

    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))
    total = sum(f.stat().st_size for f in OUT.glob("*.json"))
    print(f"{ok} countries · {len(args.years)} years · {total / 1024:.0f} KB in {OUT}")


if __name__ == "__main__":
    main()
