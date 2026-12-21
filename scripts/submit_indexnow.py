#!/usr/bin/env python3
"""Tell IndexNow (Bing · Naver · Yandex · Seznam, and the search layers built on them)
that every URL in the sitemap has changed, without waiting for the next crawl.

Why this exists: a new page (the twelve monthly landings, a pair added to the compare
whitelist) otherwise waits days for a crawler to find it. IndexNow is one POST per 500
URLs: it costs nothing, and it is the only push channel Bing and Naver both read.

The key is the file this repo already serves at https://wheresunny.app/{KEY}.txt —
the script reads `public/{KEY}.txt`, so the key has exactly one home and cannot drift
from what the site answers.

  python3 scripts/submit_indexnow.py               # live: https://wheresunny.app
  python3 scripts/submit_indexnow.py --dry-run     # list what would be sent
  python3 scripts/submit_indexnow.py --base http://localhost:3000

IndexNow answers 200 (accepted) or 202 (accepted, key being validated). A 403 means
the key file is not readable at keyLocation; 422 means the host or key in the payload
does not match the URL list — both are printed with the response body so the cause is
visible instead of guessed.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = "wheresunny.app"
ENDPOINT = "https://api.indexnow.org/indexnow"
BATCH = 500
UA = "wheresunny-indexnow/1.0 (+https://wheresunny.app)"
# city-week pages are always `noindex, follow` (lib/seo-allowlist.ts) — never push them
WEEK_PAGE = re.compile(r"/city/[^/]+/w/\d+/?$")


def key_from_public() -> str:
    """the key string the site serves in `public/{KEY}.txt`"""
    files = sorted(glob.glob(os.path.join(ROOT, "public", "*.txt")))
    for path in files:
        name = os.path.basename(path)[: -len(".txt")]
        if name == "ads":
            continue
        with open(path, encoding="utf-8") as fh:
            body = fh.read().strip()
        if body == name:
            return name
    raise SystemExit("no IndexNow key file found in public/ (expected public/{KEY}.txt holding the key)")


def fetch_sitemap_urls(sitemap_url: str) -> list[str]:
    req = urllib.request.Request(sitemap_url, headers={"user-agent": UA})
    with urllib.request.urlopen(req) as resp:
        if resp.status != 200:
            raise SystemExit(f"sitemap {sitemap_url} answered HTTP {resp.status}")
        xml_data = resp.read()
    root = ET.fromstring(xml_data)
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    urls = [loc.text.strip() for loc in root.findall(".//sm:loc", ns) if loc.text and loc.text.strip()]
    return urls


def check_key_file(key_location: str, key: str) -> int:
    req = urllib.request.Request(key_location, headers={"user-agent": UA})
    try:
        with urllib.request.urlopen(req) as resp:
            body = resp.read().decode("utf-8", "replace").strip()
            ctype = resp.headers.get("content-type", "")
            print(f"key file: HTTP {resp.status} · {ctype or 'no content-type'} · body {body!r}")
            if body != key:
                print(f"  ! the served body is not the key ({key!r}) — IndexNow will answer 403")
            return resp.status
    except urllib.error.HTTPError as err:
        print(f"key file: HTTP {err.code} — IndexNow will reject the submission")
        return err.code


def submit(urls: list[str], key: str, key_location: str) -> list[int]:
    codes: list[int] = []
    for i in range(0, len(urls), BATCH):
        chunk = urls[i : i + BATCH]
        payload = {"host": HOST, "key": key, "keyLocation": key_location, "urlList": chunk}
        req = urllib.request.Request(
            ENDPOINT,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json; charset=utf-8", "user-agent": UA},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req) as resp:
                code = resp.status
                print(f"batch {i // BATCH + 1} ({len(chunk)} URLs) -> HTTP {code}")
        except urllib.error.HTTPError as err:
            code = err.code
            body = err.read().decode("utf-8", "replace")[:300]
            print(f"batch {i // BATCH + 1} ({len(chunk)} URLs) -> HTTP {code} {body}")
        except urllib.error.URLError as err:
            code = -1
            print(f"batch {i // BATCH + 1} ({len(chunk)} URLs) -> network error: {err.reason}")
        codes.append(code)
    return codes


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=f"https://{HOST}", help="site origin to read the sitemap from")
    ap.add_argument("--dry-run", action="store_true", help="print the batches without sending")
    args = ap.parse_args()

    key = key_from_public()
    key_location = f"https://{HOST}/{key}.txt"
    sitemap_url = f"{args.base.rstrip('/')}/sitemap.xml"
    print(f"key: {key} ({len(key)} chars)")
    print(f"keyLocation: {key_location}")
    print(f"sitemap: {sitemap_url}")

    urls = fetch_sitemap_urls(sitemap_url)
    print(f"Total URLs found in sitemap: {len(urls)}")
    if not urls:
        raise SystemExit("the sitemap answered 200 but listed no <loc>")

    # a submission names a host, so only this host's URLs may travel in it
    mine = [u for u in urls if u.startswith(f"https://{HOST}/") or u == f"https://{HOST}"]
    dropped = len(urls) - len(mine)
    if dropped:
        print(f"  skipped {dropped} URL(s) not on {HOST}")
    urls = mine

    # AdSense re-review (Phase 1, 2026-12-21): sitemap.xml now lists only the
    # allowlisted URLs (app/sitemap.ts ← lib/seo-allowlist.ts: 172 URLs). A
    # `noindex, follow` page — every city-week page, non-Tier-1 city overview,
    # unprotected comparison — must never be pushed to IndexNow, so week paths are
    # dropped again here even if a future edit lets one into the sitemap by mistake.
    noindex_pages = [u for u in urls if WEEK_PAGE.search(u)]
    if noindex_pages:
        print(f"  skipped {len(noindex_pages)} noindex week URL(s): {noindex_pages[0]} …")
    urls = [u for u in urls if not WEEK_PAGE.search(u)]

    if args.dry_run:
        for i in range(0, len(urls), BATCH):
            print(f"  batch {i // BATCH + 1}: {len(urls[i:i + BATCH])} URLs, first {urls[i]}")
        return 0

    check_key_file(key_location, key)
    codes = submit(urls, key, key_location)
    print(f"submitted {len(urls)} URLs in {len(codes)} batch(es): {codes}")
    return 0 if all(c in (200, 202) for c in codes) else 1


if __name__ == "__main__":
    sys.exit(main())
