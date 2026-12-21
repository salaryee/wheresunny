#!/usr/bin/env python3
"""Local 360×800 verification for the WhereSunny home v3 Toss-style polish (2026-12-22):

  1. 1년 전체 연휴: `전체 연휴` bottom sheet (all year, KR 11 / US 12 rows)
     · name · date range · 최대 N일 (연차 N일) per row
     · Escape / backdrop close
     · picking a later break (5월 연휴) switches the card and shows it active in the
       chip row (third slot), GA4 holiday_sheet_open / holiday_sheet_select
  2. 2nd-tier pills: soft grey track + white pill + amber dot (holiday leave options,
     vacation duration chips); 1st-tier chips stay dark #0F1728
  3. HolidayCard rows: left city/country, right `비 N일 · 낮 N°` + green `맑음` badge
     (#ECFDF3 / #027A48) + delta line
  4. 360×800: HolidayCard bottom <= 800, scrollWidth === 360, chip row on one line,
     WCAG contrast misses 0, no internal week code, no #3182F6, tabular-nums
  5. EN cold-load font bytes (~47.5 KB)
  6. Screenshots -> downloads/wheresunny-home-v3-toss/
       ko-first-360.png · ko-seollal-9d-360.png · ko-holiday-sheet-360.png ·
       ko-vacation-360.png · en-first-360.png

Usage: python3 scripts/verify_home_v3_toss.py [--port 3132]
"""
from __future__ import annotations

import json
import os
import pathlib
import re
import subprocess
import sys
import time
import urllib.request

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.libs/pwlibs/usr/lib/x86_64-linux-gnu")
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/.pw-browsers")

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path("/workspace/downloads/wheresunny-home-v3-toss")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3132
BASE = f"http://127.0.0.1:{PORT}"

TICKER_MOCK = json.dumps({
    "ok": True,
    "items": [
        {"rank": 1, "slug": "bangkok", "views": 15, "showCount": True},
        {"rank": 2, "slug": "bali-seminyak", "views": 9, "showCount": True},
        {"rank": 3, "slug": "da-nang", "views": 6, "showCount": True},
    ],
})

MEASURE_JS = r"""
() => {
  const W = window.innerWidth, H = window.innerHeight;
  const num = (v) => +v.toFixed(1);
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: num(r.top + scrollY), bottom: num(r.bottom + scrollY), left: num(r.left), right: num(r.right), w: num(r.width), h: num(r.height) };
  };
  const doc = document.documentElement;
  const h = document.querySelector('section[aria-labelledby="holiday-picks"]');
  const v = document.querySelector('section[aria-labelledby="vacation-title"]');
  const chipBtns = h ? Array.from(h.querySelectorAll('button[data-chip], button[data-holiday-all]')) : [];
  const optBtns = h ? Array.from(h.querySelectorAll('button[data-option]')) : [];
  const optGroup = h ? h.querySelector('div[role="group"][aria-label*="연차"], div[role="group"][aria-label*="leave"]') : null;
  const cs = (el) => (el ? getComputedStyle(el) : null);
  const rowEls = h ? Array.from(h.querySelectorAll('ul li')) : [];
  const rows = rowEls.map((li) => {
    const a = li.querySelector('a');
    if (!a) return { skeleton: true, h: num(li.getBoundingClientRect().height) };
    const spans = Array.from(a.querySelectorAll('span'));
    const badge = spans.find((s) => /^(맑음|Sunny)$/.test((s.textContent || '').trim()));
    const bcs = cs(badge);
    const right = a.querySelector('span.text-right');
    const rightTop = right ? right.children[0] : null;
    const left = a.querySelector('span.flex-1');
    const leftInner = left ? left.querySelector('span.min-w-0') : null;
    const city = leftInner ? leftInner.children[0] : null;
    const country = leftInner ? leftInner.children[1] : null;
    const numLine = rightTop ? rightTop.children[0] : null;
    const delta = right ? right.children[1] : null;
    return {
      slug: li.getAttribute('data-slug'), segment: li.getAttribute('data-segment'),
      text: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'),
      h: num(li.getBoundingClientRect().height),
      leftText: left ? left.innerText.replace(/\s+/g, ' ').trim() : null,
      rightText: right ? right.innerText.replace(/\s+/g, ' ').trim() : null,
      cityColor: city ? cs(city).color : null, cityWeight: city ? cs(city).fontWeight : null,
      countryColor: country ? cs(country).color : null,
      numColor: numLine ? cs(numLine).color : null,
      numWeight: numLine ? cs(numLine).fontWeight : null,
      numFvn: numLine ? cs(numLine).fontVariantNumeric : null,
      deltaColor: delta ? cs(delta).color : null,
      badge: badge ? { bg: bcs.backgroundColor, color: bcs.color, fs: bcs.fontSize } : null,
    };
  });
  const chipTops = chipBtns.map((b) => b.getBoundingClientRect().top);
  const chipRights = chipBtns.map((b) => b.getBoundingClientRect().right);
  const hbox = box(h);
  const vbox = box(v);
  const vTiers = v ? Array.from(v.querySelectorAll('button[data-duration]')) : [];
  const vTierGroup = vTiers.length ? vTiers[0].parentElement : null;
  const vMonths = v ? Array.from(v.querySelectorAll('button[data-month]')) : [];
  const activeChip = chipBtns.find((b) => b.getAttribute('aria-pressed') === 'true');
  const sheet = document.querySelector('[role="dialog"]');
  const sheetRows = sheet ? Array.from(sheet.querySelectorAll('button[data-holiday]')) : [];
  const numeric = [];
  const scanNumeric = (root) => {
    if (!root) return;
    root.querySelectorAll('*').forEach((e) => {
      if (e.children.length === 0 && /\d/.test(e.textContent || '')) numeric.push({ text: e.textContent.trim().slice(0, 30), fv: getComputedStyle(e).fontVariantNumeric });
    });
  };
  scanNumeric(h); scanNumeric(v);

  return {
    viewport: { W, H },
    doc: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight },
    holidayBox: hbox,
    holidayBottom: hbox ? hbox.bottom : null,
    holidayInFirstScreen: hbox ? hbox.bottom <= H : null,
    activeChip: activeChip ? activeChip.innerText.trim().replace(/\s+/g, ' ') : null,
    chips: chipBtns.map((b) => {
      const bcs = cs(b);
      return {
        text: b.innerText.trim().replace(/\s+/g, ' '), pressed: b.getAttribute('aria-pressed'),
        key: b.getAttribute('data-chip'), week: b.getAttribute('data-holiday-week'), all: b.hasAttribute('data-holiday-all'),
        h: num(b.getBoundingClientRect().height), top: num(b.getBoundingClientRect().top),
        bg: bcs.backgroundColor, color: bcs.color, border: bcs.borderColor,
      };
    }),
    chipRowOneLine: chipTops.length ? (Math.max(...chipTops) - Math.min(...chipTops) <= 1.5) : null,
    chipRowMaxRight: chipRights.length ? num(Math.max(...chipRights)) : null,
    optionGroup: optGroup ? { bg: cs(optGroup).backgroundColor, radius: cs(optGroup).borderRadius, box: box(optGroup) } : null,
    options: optBtns.map((b) => {
      const bcs = cs(b);
      const dot = b.querySelector('i');
      return {
        text: b.innerText.trim().replace(/\s+/g, ' '), pressed: b.getAttribute('aria-pressed'),
        leaveDays: b.getAttribute('data-leave-days'), days: b.getAttribute('data-days'),
        h: num(b.getBoundingClientRect().height), bg: bcs.backgroundColor, color: bcs.color, weight: bcs.fontWeight,
        dot: dot ? cs(dot).backgroundColor : null, dotW: dot ? num(dot.getBoundingClientRect().width) : null,
        afterPad: (() => { const a = getComputedStyle(b, '::after'); return { top: parseFloat(a.top) || 0, bottom: parseFloat(a.bottom) || 0 }; })(),
      };
    }),
    detail: h ? (() => { const p = h.querySelector('p'); return p ? p.innerText.trim() : null; })() : null,
    rows,
    weekCodeHits: h ? ((h.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\d{1,2}(?![0-9])/g) || []) : [],
    vacation: v ? {
      box: vbox,
      tierGroupBg: vTierGroup ? cs(vTierGroup).backgroundColor : null,
      tiers: vTiers.map((b) => {
        const bcs = cs(b);
        const dot = b.querySelector('i');
        return { id: b.getAttribute('data-duration'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), bg: bcs.backgroundColor, color: bcs.color, dot: dot ? cs(dot).backgroundColor : null };
      }),
      monthPressedBg: (() => { const on = vMonths.find((b) => b.getAttribute('aria-pressed') === 'true'); return on ? cs(on).backgroundColor : null; })(),
      hintColor: (() => { const g = v.querySelector('[role="group"]'); const p = g ? g.nextElementSibling : null; return p ? cs(p).color : null; })(),
      subHintColor: (() => { const p = v.querySelector('h3 + p'); return p ? cs(p).color : null; })(),
      cardCountryColor: (() => { const s = v.querySelector('ol li a > span.flex-1 > span + span'); return s ? cs(s).color : null; })(),
    } : null,
    sheet: sheet ? {
      title: (sheet.querySelector('h2') || {}).innerText || null,
      sub: (sheet.querySelector('h2 + p') || {}).innerText || null,
      rows: sheetRows.map((b) => ({
        text: b.innerText.replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed'),
        key: b.getAttribute('data-holiday'), week: b.getAttribute('data-holiday-week'),
        h: num(b.getBoundingClientRect().height),
      })),
      box: box(sheet.querySelector('.sheet-panel')),
    } : null,
    numericCount: numeric.length,
    numericNotTabular: numeric.filter((n) => n.fv !== 'tabular-nums' && n.text.length <= 24).slice(0, 8),
    tofu: (() => {
      const re = /[\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u{1F000}-\u{1FAFF}]/u;
      const hits = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (p && ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(p.tagName)) continue;
        const t = n.textContent || '';
        if (re.test(t)) hits.push(t.trim().slice(0, 40));
      }
      return hits.slice(0, 8);
    })(),
  };
}
"""

GA_EVENTS_JS = r"""
() => (window.dataLayer || [])
  .map((a) => (Array.isArray(a) ? a : Array.from(a)))
  .filter((a) => a && a[0] === 'event')
  .map((a) => ({ name: a[1], params: a[2] || {} }))
"""


def wait_port(url: str, tries: int = 80) -> bool:
    for _ in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-v3-toss-server.log", "w")
    src_ui = (ROOT / "scripts/verify_ui.py").read_text()
    CMEASURE = re.search(r'MEASURE = r"""(.*?)"""', src_ui, re.S).group(1)

    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"],
        cwd=str(ROOT), env=env, stdout=log, stderr=subprocess.STDOUT,
    )
    if not wait_port(f"{BASE}/robots.txt"):
        print("server did not start", file=sys.stderr)
        server.terminate()
        return 1

    report: dict = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            def new_ctx(cc="KR", city="Seoul", loc="ko-KR", width=360, height=800, mobile_dsf=2):
                return browser.new_context(
                    viewport={"width": width, "height": height}, device_scale_factor=mobile_dsf, locale=loc,
                    extra_http_headers={"x-vercel-ip-country": cc, "x-vercel-ip-city": city},
                )

            def open_page(ctx, url):
                page = ctx.new_page()
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                errs = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.goto(url, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 700)); }")
                try:
                    page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                except Exception:
                    pass
                page.wait_for_timeout(350)
                return page, errs

            # ------------------------------------------------------------ KO default
            ctx = new_ctx()
            page, errs = open_page(ctx, f"{BASE}/ko")
            m = page.evaluate(MEASURE_JS)
            c1 = page.evaluate(CMEASURE)
            page.mouse.move(4, 4)
            page.wait_for_timeout(100)
            page.screenshot(path=str(OUT / "ko-first-360.png"))
            page.screenshot(path=str(OUT / "ko-full-360.png"), full_page=True)
            page.evaluate("() => { const s = document.querySelector('section[aria-labelledby=\"vacation-title\"]'); if (s) window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 64); }")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / "ko-vacation-360.png"))
            vac = page.locator('section[aria-labelledby="vacation-title"]')
            if vac.count():
                vac.first.screenshot(path=str(OUT / "ko-vacation-section-360.png"))
            report["ko_default"] = {
                "measure": m, "errs": errs[:5],
                "lowContrast": c1["lowContrast"][:12], "docOverflow": c1["docOverflow"],
            }
            ctx.close()

            # ------------------------------------------------------------ KO 설 연휴 + 연차 3일(9일)
            ctx = new_ctx()
            page, errs = open_page(ctx, f"{BASE}/ko?from=seoul")
            page.locator('section[aria-labelledby="holiday-picks"] button[data-chip]').filter(has_text="설 연휴").first.click()
            page.wait_for_selector('section[aria-labelledby="holiday-picks"] button[data-option]', timeout=6000)
            page.wait_for_timeout(300)
            page.locator('section[aria-labelledby="holiday-picks"] button[data-option][data-leave-days="3"]').click()
            page.wait_for_timeout(400)
            m2 = page.evaluate(MEASURE_JS)
            c2 = page.evaluate(CMEASURE)
            page.mouse.move(4, 4)
            page.wait_for_timeout(100)
            page.screenshot(path=str(OUT / "ko-seollal-9d-360.png"))
            page.screenshot(path=str(OUT / "ko-seollal-9d-full-360.png"), full_page=True)
            ga = page.evaluate(GA_EVENTS_JS)
            report["ko_seollal_9d"] = {
                "measure": m2, "errs": errs[:5],
                "lowContrast": c2["lowContrast"][:12], "docOverflow": c2["docOverflow"],
                "events": ga,
            }
            ctx.close()

            # ------------------------------------------------------------ KO sheet + select 5월 연휴
            ctx = new_ctx()
            page, errs = open_page(ctx, f"{BASE}/ko?from=seoul")
            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(350)
            m3 = page.evaluate(MEASURE_JS)
            c3 = page.evaluate(CMEASURE)
            page.mouse.move(4, 4)
            page.wait_for_timeout(100)
            page.screenshot(path=str(OUT / "ko-holiday-sheet-360.png"))
            ga_open = page.evaluate(GA_EVENTS_JS)

            # Escape closes
            page.keyboard.press("Escape")
            page.wait_for_timeout(250)
            esc_closed = page.evaluate("() => !document.querySelector('[role=\"dialog\"]')")

            # reopen, backdrop close
            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(200)
            page.locator('[role="dialog"] > button.backdrop-fade').click(position={"x": 20, "y": 20})
            page.wait_for_timeout(250)
            backdrop_closed = page.evaluate("() => !document.querySelector('[role=\"dialog\"]')")

            # reopen and select 5월 연휴 (beyond the first three)
            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(250)
            may_btn = page.locator('[role="dialog"] button[data-holiday]').filter(has_text="5월 연휴").first
            may_btn.click()
            page.wait_for_timeout(400)
            try:
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=8000)
            except Exception:
                pass
            page.wait_for_timeout(500)
            m4 = page.evaluate(MEASURE_JS)
            c4 = page.evaluate(CMEASURE)
            ga_after = page.evaluate(GA_EVENTS_JS)
            page.screenshot(path=str(OUT / "ko-may-360.png"))
            dialog_open_after = page.evaluate("() => !!document.querySelector('[role=\"dialog\"]')")
            report["ko_sheet"] = {
                "open_measure": m3, "open_lowContrast": c3["lowContrast"][:12], "open_docOverflow": c3["docOverflow"],
                "esc_closed": esc_closed, "backdrop_closed": backdrop_closed,
                "ga_open": ga_open,
                "after_select": m4, "after_lowContrast": c4["lowContrast"][:12], "after_docOverflow": c4["docOverflow"],
                "ga_after": ga_after, "dialog_open_after": dialog_open_after, "errs": errs[:5],
            }
            ctx.close()

            # ------------------------------------------------------------ EN default (cold-load font bytes)
            ctx = new_ctx(cc="US", city="New%20York", loc="en-US")
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            font_resp = []
            errs = []

            def on_resp(r):
                if r.request.resource_type == "font":
                    try:
                        font_resp.append({"url": r.url, "bytes": len(r.body())})
                    except Exception:
                        font_resp.append({"url": r.url, "bytes": None})
            page.on("response", on_resp)
            page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            page.goto(f"{BASE}/", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 700)); }")
            try:
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
            except Exception:
                pass
            page.wait_for_timeout(350)
            me = page.evaluate(MEASURE_JS)
            ce = page.evaluate(CMEASURE)
            page.mouse.move(4, 4)
            page.wait_for_timeout(100)
            page.screenshot(path=str(OUT / "en-first-360.png"))
            # EN sheet
            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(300)
            mes = page.evaluate(MEASURE_JS)
            ces = page.evaluate(CMEASURE)
            page.mouse.move(4, 4)
            page.wait_for_timeout(100)
            page.screenshot(path=str(OUT / "en-holiday-sheet-360.png"))
            report["en_default"] = {
                "measure": me, "lowContrast": ce["lowContrast"][:12], "docOverflow": ce["docOverflow"],
                "fonts": font_resp, "font_total_bytes": sum(f["bytes"] or 0 for f in font_resp), "errs": errs[:5],
                "sheet": {"measure": mes, "lowContrast": ces["lowContrast"][:12]},
            }
            ctx.close()

            # ------------------------------------------------------------ desktop sanity (1280×900)
            ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1, locale="ko-KR")
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(f"{BASE}/ko", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
            md = page.evaluate(MEASURE_JS)
            report["desktop_ko"] = {"doc": md["doc"], "holidayBox": md["holidayBox"], "chips": md["chips"]}
            page.screenshot(path=str(OUT / "ko-desktop-1280.png"), full_page=True)
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))

    # ---------------------------------------------------------------- summary + assertions
    fails: list[str] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        print(("  PASS " if ok else "  FAIL ") + name + (f" — {detail}" if detail else ""))
        if not ok:
            fails.append(name)

    print("===== KO default")
    kd = report["ko_default"]
    m = kd["measure"]
    print("  doc:", m["doc"], "| holidayBox:", m["holidayBox"], "| oneLine:", m["chipRowOneLine"], "maxRight:", m["chipRowMaxRight"])
    print("  chips:", [(c["text"], c["pressed"], c["bg"], c["h"]) for c in m["chips"]])
    print("  detail:", m["detail"])
    for r in m["rows"]:
        print("   row:", r["text"], "| h", r.get("h"), "| left", repr(r.get("leftText")), "| right", repr(r.get("rightText")), "| badge", r.get("badge"))
    print("  vacation tiers:", m["vacation"]["tiers"], "| tierGroupBg:", m["vacation"]["tierGroupBg"])
    print("  small text colors: hint", m["vacation"]["hintColor"], "subHint", m["vacation"]["subHintColor"], "country", m["vacation"]["cardCountryColor"])
    print("  weeks:", m["weekCodeHits"], "| numeric not tabular:", m["numericNotTabular"], "| tofu:", m["tofu"])
    check("KO doc scrollWidth === 360", m["doc"]["scrollWidth"] == 360, str(m["doc"]["scrollWidth"]))
    check("KO HolidayCard bottom <= 800", m["holidayInFirstScreen"], f"bottom={m['holidayBottom']}")
    check("KO chip row one line", bool(m["chipRowOneLine"]), f"maxRight={m['chipRowMaxRight']}")
    check("KO chip row inside card (<=344)", (m["chipRowMaxRight"] or 0) <= 344.6, str(m["chipRowMaxRight"]))
    check("KO 3 chips + 전체 연휴", len(m["chips"]) == 4 and m["chips"][-1]["all"] and "전체" in m["chips"][-1]["text"], str([c["text"] for c in m["chips"]]))
    check("KO active chip dark #0F1728", m["chips"][0]["pressed"] == "true" and m["chips"][0]["bg"] == "rgb(15, 23, 40)", m["chips"][0]["bg"])
    check("KO no week code", not m["weekCodeHits"], str(m["weekCodeHits"]))
    check("KO all numeric tabular-nums", not m["numericNotTabular"], str(m["numericNotTabular"]))
    check("KO no tofu glyphs", not m["tofu"], str(m["tofu"]))
    check("KO low contrast 0", len(kd["lowContrast"]) == 0, json.dumps(kd["lowContrast"], ensure_ascii=False))
    check("KO docOverflow 0", kd["docOverflow"] == 0, str(kd["docOverflow"]))
    row0 = m["rows"][0]
    check("row badge #ECFDF3 / #027A48", row0.get("badge") and row0["badge"]["bg"] == "rgb(236, 253, 243)" and row0["badge"]["color"] == "rgb(2, 122, 72)", json.dumps(row0.get("badge")))
    check("row 2-column (left city / right numbers)", bool(row0.get("leftText")) and bool(row0.get("rightText")) and "맑음" in (row0.get("rightText") or ""), f"{row0.get('leftText')} || {row0.get('rightText')}")
    check("row country #475569", row0.get("countryColor") == "rgb(71, 85, 105)", str(row0.get("countryColor")))
    check("row delta #475569", row0.get("deltaColor") == "rgb(71, 85, 105)", str(row0.get("deltaColor")))
    check("vacation tier track #F2F4F6 + white pill + amber dot",
          m["vacation"]["tierGroupBg"] == "rgb(242, 244, 246)" and m["vacation"]["tiers"][0]["bg"] == "rgb(255, 255, 255)" and m["vacation"]["tiers"][0]["dot"] == "rgb(229, 148, 0)",
          f"track={m['vacation']['tierGroupBg']} sel={m['vacation']['tiers'][0]['bg']} dot={m['vacation']['tiers'][0]['dot']}")
    check("vacation month active still dark", m["vacation"]["monthPressedBg"] == "rgb(15, 23, 40)", str(m["vacation"]["monthPressedBg"]))
    check("vacation tier buttons touch >= 40", all(t["h"] >= 40 for t in m["vacation"]["tiers"]), str([t["h"] for t in m["vacation"]["tiers"]]))
    check("vacation secondary text #475569", m["vacation"]["hintColor"] == "rgb(71, 85, 105)" and m["vacation"]["subHintColor"] == "rgb(71, 85, 105)" and m["vacation"]["cardCountryColor"] == "rgb(71, 85, 105)",
          f"{m['vacation']['hintColor']} / {m['vacation']['subHintColor']} / {m['vacation']['cardCountryColor']}")

    print("===== KO 설 연휴 + 연차 3일(9일)")
    s = report["ko_seollal_9d"]
    ms = s["measure"]
    print("  holidayBox:", ms["holidayBox"], "| activeChip:", ms["activeChip"])
    print("  optionGroup:", ms["optionGroup"])
    print("  options:", json.dumps(ms["options"], ensure_ascii=False))
    for r in ms["rows"]:
        print("   row:", r["text"], "| h", r.get("h"))
    print("  events:", [(e["name"], e["params"]) for e in s["events"] if e["name"].startswith("holiday")])
    check("설 연휴 9d HolidayCard bottom <= 800", ms["holidayInFirstScreen"], f"bottom={ms['holidayBottom']}")
    check("설 연휴 9d scrollWidth 360", ms["doc"]["scrollWidth"] == 360, str(ms["doc"]["scrollWidth"]))
    check("설 연휴 9d low contrast 0", len(s["lowContrast"]) == 0, json.dumps(s["lowContrast"], ensure_ascii=False))
    check("option pills 2", len(ms["options"]) == 2, str([o["text"] for o in ms["options"]]))
    opt9 = [o for o in ms["options"] if o["pressed"] == "true"]
    check("option track #F2F4F6", ms["optionGroup"] and ms["optionGroup"]["bg"] == "rgb(242, 244, 246)", str(ms["optionGroup"]))
    check("selected option white pill + amber dot + dark bold",
          bool(opt9) and opt9[0]["bg"] == "rgb(255, 255, 255)" and opt9[0]["dot"] == "rgb(229, 148, 0)" and opt9[0]["color"] == "rgb(15, 23, 40)" and opt9[0]["text"].endswith("연차 3일(9일)"),
          json.dumps(opt9[0] if opt9 else None, ensure_ascii=False))
    check("selected option hit area >= 40", bool(opt9) and (opt9[0]["h"] + opt9[0]["afterPad"]["top"] * -1 + opt9[0]["afterPad"]["bottom"] * -1) >= 40,
          str(opt9[0]["h"] + opt9[0]["afterPad"]["top"] * -1 + opt9[0]["afterPad"]["bottom"] * -1) if opt9 else "none")
    check("unselected option transparent on track", any(o["pressed"] == "false" and o["bg"] == "rgba(0, 0, 0, 0)" for o in ms["options"]), str([o["bg"] for o in ms["options"]]))
    check("holiday_option_click fired", any(e["name"] == "holiday_option_click" for e in s["events"]), str([e["name"] for e in s["events"]]))
    check("option rows switch to 9d (3 rows)", len(ms["rows"]) == 3 and all(not r.get("skeleton") for r in ms["rows"]), str([r.get("slug") for r in ms["rows"]]))

    print("===== KO 전체 연휴 sheet")
    sh = report["ko_sheet"]
    mo = sh["open_measure"]
    print("  sheet title:", mo["sheet"]["title"], "| sub:", mo["sheet"]["sub"], "| rows:", len(mo["sheet"]["rows"]), "| box:", mo["sheet"]["box"])
    for r in mo["sheet"]["rows"]:
        print("   -", r["text"], "| week", r["week"], "| pressed", r["pressed"], "| h", r["h"])
    print("  sheet low contrast:", sh["open_lowContrast"], "| docOverflow:", sh["open_docOverflow"])
    print("  esc_closed:", sh["esc_closed"], "| backdrop_closed:", sh["backdrop_closed"], "| dialog_open_after_pick:", sh["dialog_open_after"])
    ma = sh["after_select"]
    print("  after pick 5월: activeChip:", ma["activeChip"], "| chips:", [(c["text"], c["pressed"], c["bg"]) for c in ma["chips"]])
    print("  after pick 5월 rows:", [(r.get("slug"), r.get("href")) for r in ma["rows"]], "| holidayBox:", ma["holidayBox"])
    print("  after pick events:", [(e["name"], e["params"]) for e in sh["ga_after"] if e["name"].startswith("holiday")])
    check("sheet opens with 11 KR breaks", bool(mo["sheet"]) and len(mo["sheet"]["rows"]) == 11, str(len(mo["sheet"]["rows"]) if mo["sheet"] else 0))
    check("sheet rows have name · span · 최대 N일 (연차 N일)",
          all(re.search(r"(최대 \d+일 \(연차 \d+일\))", r["text"]) and re.search(r"\d+/\d+–|\d+/\d+", r["text"]) for r in mo["sheet"]["rows"]),
          json.dumps([r["text"] for r in mo["sheet"]["rows"][:4]], ensure_ascii=False))
    check("sheet has 5월 연휴 & 추석 연휴 rows", any("5월 연휴" in r["text"] for r in mo["sheet"]["rows"]) and any("추석 연휴" in r["text"] for r in mo["sheet"]["rows"]), "")
    check("sheet current holiday row pressed", any(r["pressed"] == "true" for r in mo["sheet"]["rows"]), "")
    check("sheet low contrast 0", len(sh["open_lowContrast"]) == 0, json.dumps(sh["open_lowContrast"], ensure_ascii=False))
    check("sheet docOverflow 0", sh["open_docOverflow"] == 0, str(sh["open_docOverflow"]))
    check("GA holiday_sheet_open fired", any(e["name"] == "holiday_sheet_open" for e in sh["ga_open"]), str([e["name"] for e in sh["ga_open"]]))
    check("Escape closes sheet", bool(sh["esc_closed"]))
    check("backdrop closes sheet", bool(sh["backdrop_closed"]))
    check("picking 5월 연휴 closes sheet", sh["dialog_open_after"] is False)
    check("5월 연휴 active in chip row as 3rd chip", any(c["text"] == "5월 연휴" and c["pressed"] == "true" and c["bg"] == "rgb(15, 23, 40)" for c in ma["chips"]),
          str([(c["text"], c["pressed"]) for c in ma["chips"]]))
    check("5월 연휴 card shows week 18 rows", len(ma["rows"]) == 3 and all("w=18" in (r.get("href") or "") for r in ma["rows"]), str([r.get("href") for r in ma["rows"]]))
    check("5월 연휴 HolidayCard bottom <= 800", ma["holidayInFirstScreen"], f"bottom={ma['holidayBottom']}")
    check("5월 연휴 scrollWidth 360", ma["doc"]["scrollWidth"] == 360, str(ma["doc"]["scrollWidth"]))
    check("5월 연휴 low contrast 0", len(sh["after_lowContrast"]) == 0, json.dumps(sh["after_lowContrast"], ensure_ascii=False))
    check("GA holiday_sheet_select fired", any(e["name"] == "holiday_sheet_select" and e["params"].get("week") == 18 for e in sh["ga_after"]), str([(e["name"], e["params"]) for e in sh["ga_after"] if e["name"] == "holiday_sheet_select"]))

    print("===== EN default")
    en = report["en_default"]
    me = en["measure"]
    print("  doc:", me["doc"], "| holidayBox:", me["holidayBox"], "| oneLine:", me["chipRowOneLine"], "maxRight:", me["chipRowMaxRight"])
    print("  chips:", [(c["text"], c["pressed"], c["bg"], c["h"]) for c in me["chips"]])
    print("  detail:", me["detail"])
    for r in me["rows"]:
        print("   row:", r["text"], "| badge", r.get("badge"), "| h", r.get("h"))
    print("  en sheet rows:", len(en["sheet"]["measure"]["sheet"]["rows"]) if en["sheet"]["measure"]["sheet"] else 0)
    print("  font requests:", en["fonts"], "| total bytes:", en["font_total_bytes"])
    print("  lowContrast:", en["lowContrast"])
    check("EN doc scrollWidth === 360", me["doc"]["scrollWidth"] == 360, str(me["doc"]["scrollWidth"]))
    check("EN HolidayCard bottom <= 800", me["holidayInFirstScreen"], f"bottom={me['holidayBottom']}")
    check("EN chip row one line", bool(me["chipRowOneLine"]), f"maxRight={me['chipRowMaxRight']}")
    check("EN chip row inside card (<=344)", (me["chipRowMaxRight"] or 0) <= 344.6, str(me["chipRowMaxRight"]))
    check("EN 3 chips + All", len(me["chips"]) == 4 and me["chips"][-1]["all"] and me["chips"][-1]["text"].strip() == "All", str([c["text"] for c in me["chips"]]))
    check("EN badge Sunny #ECFDF3/#027A48", bool(me["rows"][0].get("badge")) and me["rows"][0]["badge"]["color"] == "rgb(2, 122, 72)" and "Sunny" in me["rows"][0]["rightText"], json.dumps(me["rows"][0].get("badge")))
    check("EN low contrast 0", len(en["lowContrast"]) == 0, json.dumps(en["lowContrast"], ensure_ascii=False))
    check("EN docOverflow 0", en["docOverflow"] == 0, str(en["docOverflow"]))
    check("EN no week code", not me["weekCodeHits"], str(me["weekCodeHits"]))
    check("EN canvas 12 breaks in sheet", bool(en["sheet"]["measure"]["sheet"]) and len(en["sheet"]["measure"]["sheet"]["rows"]) == 12, str(len(en["sheet"]["measure"]["sheet"]["rows"]) if en["sheet"]["measure"]["sheet"] else 0))
    check("EN sheet low contrast 0", len(en["sheet"]["lowContrast"]) == 0, json.dumps(en["sheet"]["lowContrast"], ensure_ascii=False))
    check("EN cold-load font bytes ~47.5 KB", 45000 <= en["font_total_bytes"] <= 50000, str(en["font_total_bytes"]))

    print("===== tokens")
    src_text = ""
    for pat in ("components/**/*.tsx", "lib/**/*.ts", "app/**/*.tsx"):
        for f in ROOT.glob(pat):
            src_text += f.read_text(errors="ignore")
    blue_hits = re.findall(r"#3182F6|#3182f6", src_text)
    check("no #3182F6 in source", not blue_hits, str(blue_hits[:5]))
    check("no console errors", not any("Failed to load resource" not in e for k in ("ko_default", "ko_seollal_9d", "ko_sheet", "en_default") for e in report[k]["errs"]),
          json.dumps({k: [e for e in report[k]["errs"] if "Failed to load resource" not in e] for k in ("ko_default", "ko_seollal_9d", "ko_sheet", "en_default")}, ensure_ascii=False))

    print("saved:", OUT)
    if fails:
        print("FAILED:", fails)
        return 1
    print("ALL PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
