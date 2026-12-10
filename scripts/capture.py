"""Screenshot WhereSunny at 390px for visual verification.

Usage: python3 scripts/capture.py [base_url] [out_dir]
Assumes a server is already running at base_url (default http://127.0.0.1:3100).
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3100"
OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "/workspace/downloads/wheresunny-app")
OUT.mkdir(parents=True, exist_ok=True)

TARGETS = [
    ("home-en", "/", True),
    ("home-ko", "/ko", True),
    ("city-en", "/city/chiang-mai?w=43", True),
    ("city-ko", "/ko/city/jeju?w=50", True),
    ("compare-en", "/compare/chiang-mai-vs-bangkok/w43", True),
    ("compare-ko", "/ko/compare/lisbon-vs-seville/w40", True),
    ("about-en", "/about", False),
    ("home-en-fold", "/", False),
]

MEASURE = """
() => {
  const W = 390;
  const doc = document.documentElement;
  const overflow = [];
  document.querySelectorAll('body *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      overflow.push({tag: (el.className && String(el.className).slice(0, 40)) || el.tagName,
                     txt: (el.textContent || '').trim().slice(0, 30),
                     l: +r.left.toFixed(1), r: +(r.right - W).toFixed(1)});
    }
  });
  return {docH: Math.round(doc.scrollHeight), docW: Math.round(doc.scrollWidth),
          overflow: overflow.slice(0, 8)};
}
"""

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(
        args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"]
    )
    for name, path, full in TARGETS:
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        msgs = []
        page.on("console", lambda m: msgs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: msgs.append(f"pageerror: {e}"))
        page.goto(BASE + path, wait_until="networkidle")
        page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); }")
        rep = page.evaluate(MEASURE)
        print(name, json.dumps(rep, ensure_ascii=False))
        if msgs:
            print("  console:", msgs[:4])
            errors.extend(msgs)
        page.screenshot(path=str(OUT / f"{name}-390.png"), full_page=full)
        page.close()

    # OG card
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.goto(BASE + "/api/og?city=chiang-mai&w=43&lang=en", wait_until="networkidle")
    page.screenshot(path=str(OUT / "og-chiang-mai.png"))
    page.close()
    browser.close()

print("errors:", len(errors))
print("saved to", OUT)
