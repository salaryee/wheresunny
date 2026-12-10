#!/usr/bin/env python3
"""Fetch NASA POWER daily data for every WhereSunny destination.

One request per destination, 10 complete calendar years, four parameters:
  T2M_MAX, T2M_MIN, PRECTOTCORR, RH2M

Responses are cached verbatim under data/raw/<slug>.json so the script can be
re-run safely (already-fetched destinations are skipped). NASA POWER throttles
bursty clients, so requests are spaced out and 429/5xx answers are retried with
exponential backoff.

Usage:
    python3 scripts/fetch_nasa_power.py                 # all missing destinations
    python3 scripts/fetch_nasa_power.py --limit 20      # first 20 missing
    python3 scripts/fetch_nasa_power.py --workers 3
"""

from __future__ import annotations

import argparse
import json
import os
import random
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from destinations import DESTINATIONS  # noqa: E402

API = "https://power.larc.nasa.gov/api/temporal/daily/point"
PARAMS = ["T2M_MAX", "T2M_MIN", "PRECTOTCORR", "RH2M"]
START = "20160101"
END = "20251231"  # last complete calendar year before launch (2026-12)
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"

_print_lock = threading.Lock()


def log(msg: str) -> None:
    with _print_lock:
        print(msg, flush=True)


def raw_path(slug: str) -> Path:
    return RAW_DIR / f"{slug}.json"


def is_complete(slug: str) -> bool:
    p = raw_path(slug)
    if not p.exists() or p.stat().st_size < 5_000:
        return False
    try:
        d = json.loads(p.read_text())
        params = d["properties"]["parameter"]
        return all(len(params[p_name]) >= 3600 for p_name in PARAMS)
    except Exception:
        return False


def request_url(lat: float, lon: float) -> str:
    q = urllib.parse.urlencode(
        {
            "parameters": ",".join(PARAMS),
            "community": "AG",
            "longitude": round(lon, 3),
            "latitude": round(lat, 3),
            "start": START,
            "end": END,
            "format": "JSON",
        }
    )
    return f"{API}?{q}"


def fetch_one(dest: dict, tries: int = 5) -> tuple[str, str]:
    slug = dest["slug"]
    if is_complete(slug):
        return slug, "cached"
    url = request_url(dest["lat"], dest["lon"])
    delay = 2.0
    last = ""
    for attempt in range(1, tries + 1):
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": "WhereSunny/1.0 (data pipeline)"}
            )
            with urllib.request.urlopen(req, timeout=90) as r:
                body = r.read()
            data = json.loads(body)
            params = data["properties"]["parameter"]
            if not all(len(params[p]) >= 3600 for p in PARAMS):
                last = "short-series"
                raise ValueError(last)
            RAW_DIR.mkdir(parents=True, exist_ok=True)
            tmp = raw_path(slug).with_suffix(".tmp")
            tmp.write_bytes(body)
            tmp.replace(raw_path(slug))
            return slug, "ok"
        except urllib.error.HTTPError as e:
            last = f"http {e.code}"
            if e.code in (429, 500, 502, 503, 504):
                wait = delay + random.uniform(0, 1.2)
                time.sleep(wait)
                delay = min(delay * 2, 40)
                continue
            return slug, f"fail {last}"
        except Exception as e:  # noqa: BLE001 - network flakiness, keep going
            last = f"{type(e).__name__}: {e}"
            time.sleep(delay + random.uniform(0, 1.0))
            delay = min(delay * 2, 40)
    return slug, f"fail {last}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--gap", type=float, default=0.7, help="seconds between dispatch")
    args = ap.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    todo = [d for d in DESTINATIONS if not is_complete(d["slug"])]
    cached = len(DESTINATIONS) - len(todo)
    log(f"{len(DESTINATIONS)} destinations · {cached} cached · {len(todo)} to fetch")
    if args.limit:
        todo = todo[: args.limit]

    done = 0
    failed: list[tuple[str, str]] = []
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {}
        for d in todo:
            futures[pool.submit(fetch_one, d)] = d["slug"]
            time.sleep(args.gap)
        for fut in as_completed(futures):
            slug, status = fut.result()
            done += 1
            if status.startswith("fail"):
                failed.append((slug, status))
            if done % 10 == 0 or status.startswith("fail"):
                log(f"  [{done}/{len(todo)}] {slug}: {status} ({time.time() - t0:.0f}s)")

    ok = sum(1 for d in DESTINATIONS if is_complete(d["slug"]))
    log(f"done: {ok}/{len(DESTINATIONS)} complete · {len(failed)} failures · {time.time() - t0:.0f}s")
    for slug, st in failed:
        log(f"  FAILED {slug}: {st}")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
