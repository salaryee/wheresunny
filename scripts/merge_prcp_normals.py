#!/usr/bin/env python3
"""Add the WMO 1991–2020 monthly precipitation normal (PRCP, mm) to the normals file.

The level of the rainy-day axis already comes from WMO normals (DP01). The v6 model
puts a second axis beside it — the week's rain amount — and that axis has to come
from the same station, the same period and the same source, or the two can describe
different climates for the same city.

Input  : work/ws-model-v6/out/cities.json  (assemble.py — 246 cities joined to the
         WMO/NOAA NCEI standard normals, parameter PRCP)
Output : data/normals/station_normals_246.json  gains `precip_mm` (12 values) and
         `precip_annual`
         data/normals/prcp_audit.json          what was corrected on the way in

Corrections recorded, not hidden:
  * DP10 > DP01 (Beograd, January: 12.0 days ≥10 mm against 8.0 days ≥1 mm — a
    decimal slip in the submitted sheet). The final model does not use DP10, but the
    stored value is clamped so any later use cannot contradict DP01.
  * D-tier cities (>150 km to their normals station) keep the station's PRCP here;
    the pipeline replaces both axes for those cities with the region × month
    correction (climate_normals.target_precip), because a station 800 km away must
    not speak for the rain amount either.

Usage: python3 scripts/merge_prcp_normals.py [--source out/cities.json]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NORMALS = ROOT / "data" / "normals" / "station_normals_246.json"
AUDIT = ROOT / "data" / "normals" / "prcp_audit.json"
DEFAULT_SOURCE = Path("/workspace/work/ws-model-v6/out/cities.json")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default=str(DEFAULT_SOURCE))
    args = ap.parse_args()

    source = json.loads(Path(args.source).read_text())
    normals = json.loads(NORMALS.read_text())

    missing = [slug for slug in normals if slug not in source]
    if missing:
        raise SystemExit(f"source has no row for: {', '.join(missing)}")

    fixed_dp10 = []
    for slug, row in normals.items():
        src = source[slug]
        prcp = src.get("prcp")
        if not prcp or len(prcp) != 12 or any(x is None or x < 0 for x in prcp):
            raise SystemExit(f"{slug}: PRCP is not 12 non-negative months: {prcp}")
        row["precip_mm"] = [round(float(x), 1) for x in prcp]
        row["precip_annual"] = round(sum(row["precip_mm"]), 1)

        # keep a corrected DP10 beside DP01 for anyone who reads the file later
        dp10 = src.get("dp10")
        dp01 = row["rain_days_1mm"]
        if dp10 and len(dp10) == 12:
            clamped = []
            for m in range(12):
                v = dp10[m]
                if v is not None and v > dp01[m]:
                    fixed_dp10.append({"slug": slug, "month": m + 1, "dp10": v, "dp01": dp01[m]})
                    v = dp01[m]
                clamped.append(None if v is None else round(float(v), 1))
            row["dp10_corrected"] = clamped

    NORMALS.write_text(json.dumps(normals, ensure_ascii=False, indent=0) + "\n")
    AUDIT.write_text(
        json.dumps(
            {
                "source": str(args.source),
                "prcp": "WMO Climatological Standard Normals 1991–2020 (PRCP, monthly mm), via NOAA NCEI",
                "cities": len(normals),
                "dp10AboveDp01Corrected": fixed_dp10,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n"
    )
    print(f"{len(normals)} cities gained precip_mm · DP10 corrections: {len(fixed_dp10)}")
    for f in fixed_dp10:
        print("  ", f)


if __name__ == "__main__":
    main()
