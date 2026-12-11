#!/usr/bin/env python3
"""Fetch the monthly season index (arrivals vs the year's average) for each country.

Source: TourismAPI `GET /v1/seasons?limit=200` — one row per country with a 12-month
index (100 = an average month over the years the free key can read), the busiest and
quietest month, and the swing between them.

The key is read from the environment (`TOURISMAPI_KEY`) and never printed, written or
committed: only the numbers the API returns reach data/seasons.json.

Output:

  data/seasons.json  { meta, countries: { "TH": { name, m: [12], busiest, quietest,
                       swing, years, through } } }
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "seasons.json"
URL = "https://api.tourismapi.com/v1/seasons?limit=200"


def fetch() -> dict:
    key = os.environ.get("TOURISMAPI_KEY", "").strip()
    if not key:
        sys.exit("TOURISMAPI_KEY is not set")
    req = urllib.request.Request(URL, headers={"Authorization": f"Bearer {key}", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read().decode("utf-8"))


def main() -> None:
    payload = fetch()
    rows = payload.get("data") or []
    if not rows:
        sys.exit("no season rows returned")

    countries: dict[str, dict] = {}
    skipped: set[str] = set()
    for row in rows:
        iso = (row.get("iso") or "").upper()
        idx = row.get("index")
        if not iso or not isinstance(idx, list) or len(idx) != 12:
            continue
        if any(v is None for v in idx):
            # a country the index has not filled in for every month is left out rather than guessed
            skipped.add(iso)
            continue
        countries[iso] = {
            "name": row.get("name") or iso,
            "m": [round(float(v), 1) for v in idx],
            "busiest": row.get("busiest"),
            "quietest": row.get("quietest"),
            "swing": round(float(row["swing"]), 2) if row.get("swing") is not None else None,
            "years": row.get("years"),
            "through": row.get("through"),
        }

    meta = payload.get("meta") or {}
    out = {
        "meta": {
            "generated": date.today().isoformat(),
            "source": "TourismAPI /v1/seasons",
            "measure": "arrivals",
            "dataAsOf": meta.get("data_as_of"),
            "delayedTo": meta.get("delayed_to"),
            "index": meta.get("index"),
            "countries": len(countries),
        },
        "countries": countries,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(countries)} countries · {OUT.relative_to(ROOT)} {OUT.stat().st_size / 1024:.0f} KB")
    if skipped:
        print(f"  left out (incomplete months): {', '.join(sorted(skipped))}")


if __name__ == "__main__":
    main()
