"""Focused check for the two new cards: overflow and wrapping at 320/360/390."""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3111"
OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "/workspace/wheresunny-shots/verdict-cards")
OUT.mkdir(parents=True, exist_ok=True)

ROUTES = [
    ("city-en-cancun", "/city/cancun"),
    ("city-ko-danang", "/ko/city/da-nang"),
    ("city-en-paris", "/city/paris"),
    ("city-ko-tokyo", "/ko/city/tokyo"),
    ("city-en-dubai", "/city/dubai"),
    ("compare-en", "/compare/bali-seminyak-vs-phuket/w34"),
    ("compare-ko", "/ko/compare/bali-seminyak-vs-phuket/w34"),
]

MEASURE = r"""
() => {
  const vw = window.innerWidth;
  const card = document.querySelector('section[aria-label], section');
  const out = { vw, docOverflow: document.documentElement.scrollWidth - vw, overflow: [], card: null };
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0) return;
    let clipped = false, up = el.parentElement;
    while (up && up !== document.body) {
      const ocs = getComputedStyle(up);
      if (ocs.overflowX !== 'visible') { clipped = true; break; }
      up = up.parentElement;
    }
    if (!clipped && cs.position !== 'fixed' && (r.right > vw + 0.6 || r.left < -0.6)) {
      out.overflow.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), txt: (el.textContent || '').trim().slice(0, 30) });
    }
  });
  const pick = (label) => {
    const nodes = [...document.querySelectorAll('section')];
    return nodes.find((n) => n.getAttribute('aria-label') === label) || null;
  };
  return out;
}
"""

CARD_TEXT = r"""
(lang) => {
  const tag = lang === 'ko' ? '3초 결론' : 'The short answer';
  const nodes = [...document.querySelectorAll('section')];
  const card = nodes.find((n) => (n.textContent || '').includes(tag));
  if (!card) {
    const trophy = nodes.find((n) => n.querySelector('svg') && /winner|쾌적|비슷해요|우기/.test(n.textContent || ''));
    if (!trophy) return null;
    const r = trophy.getBoundingClientRect();
    return { kind: 'compare', text: trophy.innerText, w: r.width, h: r.height, overflowX: trophy.scrollWidth - trophy.clientWidth };
  }
  const r = card.getBoundingClientRect();
  return {
    kind: 'city',
    text: card.innerText,
    w: +r.width.toFixed(1),
    h: +r.height.toFixed(1),
    overflowX: card.scrollWidth - card.clientWidth,
    chips: [...card.querySelectorAll('span.whitespace-nowrap')].map((c) => c.innerText),
  };
}
"""

summary = {}
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--force-color-profile=srgb"])
    for name, path in ROUTES:
        for width in (320, 360, 390):
            page = browser.new_page(viewport={"width": width, "height": 900}, device_scale_factor=2)
            page.goto(BASE + path, wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); }")
            rep = page.evaluate(MEASURE)
            card = page.evaluate(CARD_TEXT, "ko" if "-ko" in name or "compare-ko" == name else "en")
            key = f"{name}-{width}"
            summary[key] = {"docOverflow": rep["docOverflow"], "overflow": rep["overflow"][:5], "card": card}
            print(key, json.dumps({"docOverflow": rep["docOverflow"], "overflow": len(rep["overflow"]), "cardW": card and card["w"], "cardOverflow": card and card["overflowX"]}, ensure_ascii=False))
            if card:
                print("   ", (card["text"] or "").replace("\n", " / ")[:220])
            page.screenshot(path=str(OUT / f"{key}.png"))
            box = page.evaluate(
                "(lang) => { const tag = lang === 'ko' ? '3초 결론' : 'The short answer'; const n = [...document.querySelectorAll('section')].find((x) => (x.textContent || '').includes(tag)) || [...document.querySelectorAll('section')].find((x) => /winner|쾌적|비슷해요|우기/.test(x.textContent || '')); if (!n) return null; const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }",
                "ko" if "-ko" in name or name == "compare-ko" else "en",
            )
            if box:
                page.screenshot(path=str(OUT / f"{key}-card.png"), clip=box)
            page.close()
    browser.close()

(OUT / "measure.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1))
print("saved to", OUT)
