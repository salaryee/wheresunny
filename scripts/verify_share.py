"""Verify the CDN cache headers and the one-tap share buttons.

Usage:
    python3 scripts/verify_share.py                        # against http://127.0.0.1:3100
    python3 scripts/verify_share.py https://wheresunny.app # the live deployment
    python3 scripts/verify_share.py https://wheresunny.app --no-track
                                                           # skip the view counter, so a
                                                           # check never adds a real look

Headers are read over plain HTTP (works against `next start` and the deployed site);
the share buttons are driven at 390 px in Chromium and their screenshots plus a JSON
report land in downloads/wheresunny-share/.

Checks
  1. cache-control: every page and JSON file the reader's browser loads is publicly
     cacheable at the edge, and the two per-reader endpoints are not. A page can only
     carry it if it is prerenderable, so `?w=` must also answer as the week page.
  2. share (fallback): a browser without a share sheet copies the link and says
     "링크 복사됨" / "Link copied".
  3. share (native): with a share sheet, the button hands over the place, the week and
     the numbers — not a bare URL.
  4. track: three city screens opened quickly leave as one POST with three slugs.
"""

import json
import pathlib
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
BASE = (ARGS[0] if ARGS else "http://127.0.0.1:3100").rstrip("/")
SKIP_TRACK = "--no-track" in sys.argv
OUT = pathlib.Path("/workspace/downloads/wheresunny-share")
OUT.mkdir(parents=True, exist_ok=True)

CITY_KO = "/ko/city/bangkok?w=20"
CITY_EN = "/city/bangkok?w=20"
COMPARE_KO = "/ko/compare/chiang-mai-vs-bangkok/w43"

# path → the lifetime the response must carry (seconds), or a directive it must carry.
# `s-maxage` is what a prerendered page keeps and `max-age` is what Vercel keeps on a
# function response (it drops s-maxage); either one is the edge's lifetime, so the
# check asks for the number, not for which of the two spellings carries it.
HEADERS: dict[str, int | str] = {
    "/": 300,
    "/ko": 300,
    "/city/bangkok": 86400,
    "/ko/city/bangkok": 86400,
    # a week is its own page, built on first visit, and `?w=` is rewritten to it
    "/ko/city/bangkok/w/20": 604800,
    "/ko/city/bangkok?w=20": 604800,
    COMPARE_KO: 604800,
    "/destinations": 3600,
    "/about": 604800,
    "/data/w20.json": 86400,
    "/api/series/seoul": 3600,
    "/api/trending": 300,
    "/api/og?lang=en&v=3": 86400,
    "/api/geo": "no-store",
}

report = {"base": BASE, "headers": {}, "share": {}, "track": {}}


def header_of(path):
    req = urllib.request.Request(BASE + path, headers={"user-agent": "verify-share/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return (res.status, res.headers.get("cache-control", ""))


# ------------------------------------------------------------------ 1. cache headers
for path, want in HEADERS.items():
    try:
        status, cache = header_of(path)
    except Exception as exc:  # noqa: BLE001 — a failing route is the finding
        report["headers"][path] = {"ok": False, "error": str(exc)}
        continue
    if isinstance(want, int):
        ok = status == 200 and "public" in cache and f"={want}" in cache
    else:
        ok = status == 200 and want in cache
    report["headers"][path] = {"ok": ok, "status": status, "want": want, "cache-control": cache}


def shoot(page, name, clip=None):
    path = OUT / f"{name}.png"
    page.screenshot(path=str(path), clip=clip)
    return str(path)


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)

    # -------------------------------------------------------- 2. share without a sheet
    page = ctx.new_page()
    page.goto(BASE + CITY_KO, wait_until="networkidle")
    report["share"]["native_in_headless"] = page.evaluate("typeof navigator.share === 'function'")
    report["share"]["header_shot"] = shoot(page, "city-ko-header", {"x": 0, "y": 0, "width": 390, "height": 150})
    page.click('button[aria-label="공유하기"]')
    page.wait_for_timeout(400)
    toast = page.locator("text=링크 복사됨")
    report["share"]["fallback_toast"] = toast.first.inner_text() if toast.count() else None
    report["share"]["fallback_shot"] = shoot(page, "city-ko-copied", {"x": 0, "y": 0, "width": 390, "height": 844})

    # -------------------------------------------------------- 3. share with a sheet
    page2 = ctx.new_page()
    page2.add_init_script("navigator.share = async (data) => { window.__shared = data; };")
    page2.goto(BASE + CITY_KO, wait_until="networkidle")
    page2.click('button[aria-label="공유하기"]')
    page2.wait_for_timeout(300)
    report["share"]["city_payload"] = page2.evaluate("window.__shared || null")

    page3 = ctx.new_page()
    page3.add_init_script("navigator.share = async (data) => { window.__shared = data; };")
    page3.goto(BASE + COMPARE_KO, wait_until="networkidle")
    btn = page3.locator("button", has_text="비교 결과 보내기")
    report["share"]["compare_label"] = btn.first.inner_text() if btn.count() else None
    if btn.count():
        btn.first.scroll_into_view_if_needed()
        box = btn.first.bounding_box()
        btn.first.click()
        page3.wait_for_timeout(300)
        report["share"]["compare_payload"] = page3.evaluate("window.__shared || null")
        report["share"]["compare_shot"] = shoot(
            page3, "compare-ko-send", {"x": 0, "y": max(0, box["y"] - 130), "width": 390, "height": 220}
        )

    # english label
    page4 = ctx.new_page()
    page4.goto(BASE + CITY_EN, wait_until="networkidle")
    report["share"]["en_button"] = page4.locator('button[aria-label="Share"]').count()
    page4.click('button[aria-label="Share"]')
    page4.wait_for_timeout(400)
    report["share"]["en_toast"] = page4.locator("text=Link copied").count() > 0

    # -------------------------------------------------------- 4. one visit, one POST
    # a visit moves between screens without loading a document (the board rows, the
    # back arrow and the search overlay are all client-side), so the looks of one
    # visit must leave together. Playwright drives the browser, which the counter
    # deliberately ignores, so the flag is cleared for this page only.
    if SKIP_TRACK:
        report["track"]["skipped"] = "no-track"
    page5 = ctx.new_page() if not SKIP_TRACK else None
    if page5 is None:
        browser.close()
        failures = [p for p, r in report["headers"].items() if not r.get("ok")]
        report["headers_ok"] = not failures
        report["failures"] = failures
        (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        sys.exit(0 if report["headers_ok"] else 1)
    page5.add_init_script("Object.defineProperty(navigator, 'webdriver', { get: () => false });")
    posts = []
    page5.on(
        "request",
        lambda r: posts.append(json.loads(r.post_data) if r.method == "POST" and "/api/track" in r.url else None),
    )
    page5.goto(BASE + "/ko", wait_until="networkidle")
    first = page5.locator('a[href^="/ko/city/"]').first
    first.click()
    page5.wait_for_timeout(900)
    page5.locator('a[aria-label="뒤로"]').first.click()
    page5.wait_for_timeout(900)
    second = page5.locator('a[href^="/ko/city/"]').nth(1)
    if second.count():
        second.click()
    page5.wait_for_timeout(4200)
    bodies = [b for b in posts if b]
    report["track"]["posts"] = len(bodies)
    report["track"]["slugs"] = [s for b in bodies for s in b.get("slugs", [])]
    report["track"]["batched"] = any(len(b.get("slugs", [])) > 1 for b in bodies)

    browser.close()

failures = [p for p, r in report["headers"].items() if not r.get("ok")]
report["headers_ok"] = not failures
report["failures"] = failures

(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(report, ensure_ascii=False, indent=2))
sys.exit(0 if report["headers_ok"] else 1)
