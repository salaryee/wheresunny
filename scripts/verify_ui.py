#!/usr/bin/env python3
"""Live-screen verification for WhereSunny.

For each route and width it measures what a reviewer would otherwise eyeball:
  * horizontal overflow (any element wider than the viewport)
  * text rendered below 12 px
  * text/background contrast under 4.5:1 (walks up for the effective background)
and saves a screenshot. The city route also reports the 52-week grid geometry
(cell height, icon size) so the icon change can be checked in numbers, not only
in the picture.

Usage: python3 scripts/verify_ui.py <base_url> <out_dir>
"""

from __future__ import annotations

import json
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3100"
OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "/workspace/downloads/wheresunny-v5-live")
OUT.mkdir(parents=True, exist_ok=True)
# verify the public-holiday cells too: locally there are no Vercel IP headers, so the
# reader's country can be pinned for the run
GEO = os.environ.get("WS_GEO_COUNTRY", "")

ROUTES = [
    ("home-ko", "/ko", True),
    ("home-ko-360", "/ko", True),
    ("home-en", "/", True),
    ("manila-ko", "/ko/city/manila", True),
    ("manila-ko-360", "/ko/city/manila", True),
    ("seoul-ko", "/ko/city/seoul", True),
    ("seoul-ko-360", "/ko/city/seoul", True),
    ("seoul-week-ko", "/ko/city/seoul?w=29", True),
    ("mumbai-ko", "/ko/city/mumbai", True),
    ("mumbai-ko-360", "/ko/city/mumbai", True),
    ("london-ko", "/ko/city/london", True),
    ("osaka-ko", "/ko/city/osaka", True),
    ("manila-week-ko", "/ko/city/manila?w=8", True),
    ("compare-ko", "/ko/compare/manila-vs-bangkok/w8", True),
    ("destinations-ko", "/ko/destinations", True),
    ("destinations-ko-360", "/ko/destinations", True),
    ("about-ko", "/ko/about", False),
    ("privacy-ko", "/ko/privacy", False),
    ("home-en-360", "/", False),
    ("destinations-en", "/destinations", True),
    ("about-en", "/about", False),
]

MEASURE = r"""
() => {
  const vw = window.innerWidth;
  const out = { vw, docOverflow: document.documentElement.scrollWidth - vw, overflow: [], smallText: [], lowContrast: [], grid: null };

  const parse = (c) => {
    if (!c) return null;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(Number);
    if (p.length >= 4 && p[3] === 0) return null;
    return [p[0], p[1], p[2]];
  };
  const lum = (rgb) => {
    const c = rgb.map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const bgOf = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c) return c;
      n = n.parentElement;
    }
    return [255, 255, 255];
  };

  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0) return;
    let clipped = false;
    let up = el.parentElement;
    while (up && up !== document.body) {
      const ocs = getComputedStyle(up);
      if (ocs.overflowX !== 'visible') { clipped = true; break; }
      up = up.parentElement;
    }
    if (!clipped && cs.position !== 'fixed' && (r.right > vw + 0.6 || r.left < -0.6)) {
      out.overflow.push({ tag: el.tagName, cls: String(el.className).slice(0, 50), txt: (el.textContent || '').trim().slice(0, 28), l: +r.left.toFixed(1), right: +r.right.toFixed(1) });
    }
    // own text only
    const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own) return;
    const fs = parseFloat(cs.fontSize);
    if (fs < 12) out.smallText.push({ txt: own.slice(0, 30), fs, tag: el.tagName, cls: String(el.className).slice(0, 40) });
    const fg = parse(cs.color);
    if (!fg) return;
    const cr = ratio(fg, bgOf(el));
    const large = fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    if (cr < (large ? 3 : 4.5)) out.lowContrast.push({ txt: own.slice(0, 30), cr: +cr.toFixed(2), fg: cs.color, bg: bgOf(el).join(','), fs, cls: String(el.className).slice(0, 40) });
  });

  const cell = document.querySelector('[role="grid"] button');
  if (cell) {
    const svg = cell.querySelector('svg');
    out.grid = {
      cellH: +cell.getBoundingClientRect().height.toFixed(1),
      cellW: +cell.getBoundingClientRect().width.toFixed(1),
      icon: svg ? { w: +svg.getBoundingClientRect().width.toFixed(1), h: +svg.getBoundingClientRect().height.toFixed(1) } : null,
      cells: document.querySelectorAll('[role="grid"] button').length,
      ink: cell ? getComputedStyle(cell).color : null,
      bg: cell ? getComputedStyle(cell).backgroundColor : null,
    };
  }
  return out;
}
"""

summary = {}
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])
    for name, path, full in ROUTES:
        width, height = (360, 780) if name.endswith("360") else (390, 844)
        page = browser.new_page(
            viewport={"width": width, "height": height},
            device_scale_factor=2,
            extra_http_headers={"x-vercel-ip-country": GEO} if GEO else {},
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + path, wait_until="networkidle")
        page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 350)); }")
        rep = page.evaluate(MEASURE)
        rep["errors"] = errors[:3]
        summary[name] = rep
        print(
            name,
            json.dumps(
                {
                    "vw": rep["vw"],
                    "docOverflow": rep["docOverflow"],
                    "overflow": len(rep["overflow"]),
                    "smallText": len(rep["smallText"]),
                    "lowContrast": len(rep["lowContrast"]),
                    "grid": rep["grid"],
                },
                ensure_ascii=False,
            ),
        )
        for k in ("overflow", "smallText", "lowContrast"):
            if rep[k]:
                print("  ", k, json.dumps(rep[k][:4], ensure_ascii=False))
        if name.startswith("home"):
            tabs = page.locator("button[aria-pressed]")
            tab_report = []
            for i in range(tabs.count()):
                tabs.nth(i).click()
                page.wait_for_timeout(120)
                tab_report.append(
                    {
                        "tab": tabs.nth(i).inner_text(),
                        "rows": page.locator('a[href*="/city/"]').count(),
                        "docOverflow": page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"),
                    }
                )
            rep["tabs"] = tab_report
            summary[name]["tabs"] = tab_report
            print("   tabs", json.dumps(tab_report, ensure_ascii=False))
            tabs.nth(0).click()
            page.wait_for_timeout(120)
        page.screenshot(path=str(OUT / f"{name}-{width}.png"), full_page=full)
        if rep["grid"]:
            grid = page.locator('[role="grid"]').first
            grid.screenshot(path=str(OUT / f"{name}-grid.png"))
        page.close()
    browser.close()

(OUT / "measure.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1))
print("saved to", OUT)
