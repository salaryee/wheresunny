#!/usr/bin/env python3
"""Local 360×800 verification for the WhereSunny home v4 unified 3-mode card (2026-12-22):

  one card under the hero — 내 일정에 딱 맞는 가장 맑은 곳 — with a Toss segmented
  intent track (연휴 · 연차로 최대 · 기간 선택):

  1. tab 1 연휴: pure holidays (0 PTO) chips 크리스마스 · 새해 · 설 연휴 + 전체 ⌄,
     summary `크리스마스 · 12/25–27 · 3일 연휴`, 3 Toss rows + green 맑음 badge.
  2. tab 2 연차로 최대: 연차 1일/2일/3일 chips, golden break row
     (추석 6일 · 5월 5일 · 부처님오신날 4일 → 추석 9일(2일) ... → 설날 9일(3일) ...),
     summary `추석 · 9/11–16 · 9/13 연차 1일 시 6일`.
  3. tab 3 기간 선택: 3~4일/5~6일/7일+ chips, 6×2 month grid (32 px visual / 40 px hit),
     vacation-picks rows (쾌적도 + 맑음 + 비일수) and `이 달 전체 순위 보기 →`.
  4. 전체 ⌄ bottom sheet: pure breaks with base days & max PTO days.
  5. bottom page: old vacation section removed, lightweight 월별 전체 순위 보기 1~12월
     link row between the timing feed and the guides strip (SEO links kept).
  6. GA4: home_mode_tab · pto_chip_click · pto_break_click · vacation_duration_click ·
     vacation_city_click · month_chip_click · holiday_sheet_open · holiday_sheet_select ·
     holiday_chip_click · holiday_city_click · vacation_month_open.
  7. tokens: no #3182F6, tabular-nums, scrollWidth === 360, WCAG contrast misses 0,
     card bottom <= 800 on every tab, EN cold-load font bytes ~47.5 KB.

Screenshots -> downloads/wheresunny-home-v4-unified/:
    ko-tab1-holiday-360.png · ko-tab2-pto-360.png · ko-tab2-pto-3d-360.png ·
    ko-tab3-length-360.png · ko-holiday-sheet-360.png · en-tab1-360.png (+ extras)

Usage: python3 scripts/verify_home_v4_unified.py [--port 3133]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-home-v4-unified")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3133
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
  const cs = (el) => (el ? getComputedStyle(el) : null);
  const doc = document.documentElement;
  const h = document.querySelector('section[aria-labelledby="holiday-picks"]');
  const modeBtns = h ? Array.from(h.querySelectorAll('button[data-mode]')) : [];
  const seg = modeBtns.length ? modeBtns[0].parentElement : null;
  const chips = h ? Array.from(h.querySelectorAll('button[data-chip]')) : [];
  const allBtn = h ? h.querySelector('button[data-holiday-all]') : null;
  const ptoBtns = h ? Array.from(h.querySelectorAll('button[data-pto]')) : [];
  const ptoBreakBtns = h ? Array.from(h.querySelectorAll('button[data-pto-break]')) : [];
  const ptoBreakTrack = ptoBreakBtns.length ? ptoBreakBtns[0].parentElement : null;
  const durBtns = h ? Array.from(h.querySelectorAll('button[data-duration]')) : [];
  const monthBtns = h ? Array.from(h.querySelectorAll('button[data-month]')) : [];
  const monthGrid = monthBtns.length ? monthBtns[0].parentElement : null;
  const summaryP = h ? Array.from(h.querySelectorAll('p')).find((p) => !p.closest('[role="dialog"]')) : null;
  const rowEls = h ? Array.from(h.querySelectorAll('ul li, ol li')) : [];
  const rows = rowEls.map((li) => {
    const a = li.querySelector('a');
    if (!a) return { skeleton: true, h: num(li.getBoundingClientRect().height) };
    const spans = Array.from(a.querySelectorAll('span'));
    const badge = spans.find((s) => /^(맑음|Sunny)$/.test((s.textContent || '').trim()));
    const bcs = cs(badge);
    const right = a.querySelector('span.text-right');
    const rightTop = right ? right.children[0] : null;
    return {
      slug: li.getAttribute('data-slug'), segment: li.getAttribute('data-segment'),
      week: li.getAttribute('data-week'), region: li.getAttribute('data-region'),
      text: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'),
      h: num(li.getBoundingClientRect().height),
      rightText: right ? right.innerText.replace(/\s+/g, ' ').trim() : null,
      badge: badge ? { bg: bcs.backgroundColor, color: bcs.color } : null,
    };
  });
  const hbox = box(h);
  const sheet = document.querySelector('[role="dialog"]');
  const sheetRows = sheet ? Array.from(sheet.querySelectorAll('button[data-holiday]')) : [];
  const numeric = [];
  const scanNumeric = (root) => {
    if (!root) return;
    root.querySelectorAll('*').forEach((e) => {
      if (e.children.length === 0 && /\d/.test(e.textContent || '')) numeric.push({ text: e.textContent.trim().slice(0, 30), fv: getComputedStyle(e).fontVariantNumeric });
    });
  };
  scanNumeric(h);
  const monthTops = monthBtns.map((b) => Math.round(b.getBoundingClientRect().top));
  const monthCols = monthBtns.length ? new Set(monthBtns.map((b) => Math.round(b.getBoundingClientRect().left))).size : 0;
  const openLink = h ? h.querySelector('a[href*="/month/"], a[href*="/best-time/"]') : null;
  const rankSection = document.querySelector('section[aria-labelledby="month-rank-title"]');
  const rankLinks = rankSection ? Array.from(rankSection.querySelectorAll('a')) : [];
  const guides = document.querySelector('#guides-strip');
  const timing = Array.from(document.querySelectorAll('section')).find((s) => s.querySelector('h2') && /타이밍|Timing/i.test(s.querySelector('h2').innerText));

  return {
    viewport: { W, H },
    doc: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight },
    holidayBox: hbox,
    holidayBottom: hbox ? hbox.bottom : null,
    holidayInFirstScreen: hbox ? hbox.bottom <= H : null,
    title: h ? (h.querySelector('h2') || {}).innerText || null : null,
    segment: seg ? { bg: cs(seg).backgroundColor, radius: cs(seg).borderRadius, box: box(seg) } : null,
    modes: modeBtns.map((b) => {
      const bcs = cs(b); const dot = b.querySelector('i');
      return { id: b.getAttribute('data-mode'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), bg: bcs.backgroundColor, color: bcs.color, dot: dot ? cs(dot).backgroundColor : null };
    }),
    activeMode: (() => { const b = modeBtns.find((x) => x.getAttribute('aria-pressed') === 'true'); return b ? b.getAttribute('data-mode') : null; })(),
    chips: chips.map((b) => {
      const bcs = cs(b);
      return { text: b.innerText.trim().replace(/\s+/g, ' '), key: b.getAttribute('data-chip'), week: b.getAttribute('data-holiday-week'), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), bg: bcs.backgroundColor, color: bcs.color };
    }),
    allBtn: allBtn ? { text: allBtn.innerText.trim().replace(/\s+/g, ' '), h: num(allBtn.getBoundingClientRect().height), right: num(allBtn.getBoundingClientRect().right), hasSvg: !!allBtn.querySelector('svg') } : null,
    ptoBtns: ptoBtns.map((b) => ({ n: b.getAttribute('data-pto'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), bg: cs(b).backgroundColor, color: cs(b).color, after: (() => { const a = getComputedStyle(b, '::after'); return [parseFloat(a.top) || 0, parseFloat(a.bottom) || 0]; })() })),
    ptoBreaks: ptoBreakBtns.map((b) => { const bcs = cs(b); const dot = b.querySelector('i'); return { key: b.getAttribute('data-pto-break'), text: b.innerText.trim().replace(/\s+/g, ' '), pressed: b.getAttribute('aria-pressed'), days: b.getAttribute('data-days'), leaveDays: b.getAttribute('data-leave-days'), title: b.getAttribute('title'), h: num(b.getBoundingClientRect().height), bg: bcs.backgroundColor, color: bcs.color, dot: dot ? cs(dot).backgroundColor : null, after: (() => { const a = getComputedStyle(b, '::after'); return [parseFloat(a.top) || 0, parseFloat(a.bottom) || 0]; })() }; }),
    ptoBreakTrack: ptoBreakTrack ? { bg: cs(ptoBreakTrack).backgroundColor, box: box(ptoBreakTrack), right: num(ptoBreakTrack.getBoundingClientRect().right) } : null,
    durBtns: durBtns.map((b) => ({ id: b.getAttribute('data-duration'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), bg: cs(b).backgroundColor, color: cs(b).color, after: (() => { const a = getComputedStyle(b, '::after'); return [parseFloat(a.top) || 0, parseFloat(a.bottom) || 0]; })() })),
    monthBtns: monthBtns.map((b) => ({ m: b.getAttribute('data-month'), text: b.innerText.trim(), pressed: b.getAttribute('aria-pressed'), h: num(b.getBoundingClientRect().height), w: num(b.getBoundingClientRect().width), top: num(b.getBoundingClientRect().top), bg: cs(b).backgroundColor, after: (() => { const a = getComputedStyle(b, '::after'); return [parseFloat(a.top) || 0, parseFloat(a.bottom) || 0]; })() })),
    monthGrid: monthGrid ? { box: box(monthGrid), cols: monthCols, rows: monthTops.length ? new Set(monthTops).size : 0 } : null,
    summary: summaryP ? summaryP.innerText.trim() : null,
    rows,
    openLink: openLink ? { text: openLink.innerText.trim().replace(/\s+/g, ' '), href: openLink.getAttribute('href'), h: num(openLink.getBoundingClientRect().height) } : null,
    weekCodeHits: h ? ((h.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\d{1,2}(?![0-9])/g) || []) : [],
    numericNotTabular: numeric.filter((n) => n.fv !== 'tabular-nums' && n.text.length <= 24).slice(0, 8),
    sheet: sheet ? {
      title: (sheet.querySelector('h2') || {}).innerText || null,
      sub: (sheet.querySelector('h2 + p') || {}).innerText || null,
      rows: sheetRows.map((b) => ({ text: b.innerText.replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed'), key: b.getAttribute('data-holiday'), week: b.getAttribute('data-holiday-week'), h: num(b.getBoundingClientRect().height) })),
      box: box(sheet.querySelector('.sheet-panel')),
    } : null,
    oldVacationSection: !!document.querySelector('section[aria-labelledby="vacation-title"]'),
    bottom: {
      rankTitle: rankSection ? (rankSection.querySelector('h2') || {}).innerText.trim() : null,
      rankLinks: rankLinks.map((a) => ({ text: a.innerText.trim(), href: a.getAttribute('href'), h: num(a.getBoundingClientRect().height) })),
      rankBox: box(rankSection),
      timingBox: box(timing),
      guidesBox: box(guides),
    },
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

ARM_PREVENT = """() => {
  window.__preventOnce = (e) => { e.preventDefault(); };
  document.addEventListener('click', window.__preventOnce, { capture: true, once: true });
}"""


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
    log = open("/workspace/tmp/ws-verify-v4-unified-server.log", "w")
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
                    page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a, section[aria-labelledby=\"holiday-picks\"] ol a').length === 3", timeout=6000)
                except Exception:
                    pass
                page.wait_for_timeout(350)
                return page, errs

            def snap(page, name):
                page.mouse.move(2, 2)
                page.wait_for_timeout(80)
                page.screenshot(path=str(OUT / name))

            # ============================================================ KO: tab 1 default + all tabs
            ctx = new_ctx()
            page, errs = open_page(ctx, f"{BASE}/ko?from=seoul")
            m1 = page.evaluate(MEASURE_JS)
            c1 = page.evaluate(CMEASURE)
            snap(page, "ko-tab1-holiday-360.png")
            page.screenshot(path=str(OUT / "ko-tab1-full-360.png"), full_page=True)
            page.evaluate("() => { const s = document.querySelector('#month-rank-title'); if (s) window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 70); }")
            page.wait_for_timeout(300)
            snap(page, "ko-month-rank-360.png")
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(200)
            report["ko_tab1"] = {"measure": m1, "lowContrast": c1["lowContrast"][:12], "docOverflow": c1["docOverflow"], "errs": errs[:5]}

            # tab 1: pick the 2nd pure chip (새해) → rows change, holiday_chip_click;
            # then a city row click (navigation prevented) → holiday_city_click (mode holiday)
            page.locator('section[aria-labelledby="holiday-picks"] button[data-chip]').nth(1).click()
            page.wait_for_timeout(400)
            m1b = page.evaluate(MEASURE_JS)
            snap(page, "ko-tab1-newyear-360.png")
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] ul a').first.click()
            page.wait_for_timeout(220)
            ev_t1 = page.evaluate(GA_EVENTS_JS)
            report["ko_tab1"]["newyear"] = m1b
            report["ko_tab1"]["events"] = ev_t1

            # ---- tab 2: 연차로 최대
            page.locator('section[aria-labelledby="holiday-picks"] button[data-mode="pto"]').click()
            page.wait_for_timeout(400)
            try:
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=9000)
            except Exception:
                pass
            page.wait_for_timeout(450)
            m2 = page.evaluate(MEASURE_JS)
            c2 = page.evaluate(CMEASURE)
            snap(page, "ko-tab2-pto-360.png")

            # 연차 2일
            page.locator('section[aria-labelledby="holiday-picks"] button[data-pto="2"]').click()
            page.wait_for_timeout(450)
            m2b = page.evaluate(MEASURE_JS)
            snap(page, "ko-tab2-pto-2d-360.png")
            c2b = page.evaluate(CMEASURE)

            # 연차 3일
            page.locator('section[aria-labelledby="holiday-picks"] button[data-pto="3"]').click()
            page.wait_for_timeout(500)
            m2c = page.evaluate(MEASURE_JS)
            c2c = page.evaluate(CMEASURE)
            snap(page, "ko-tab2-pto-3d-360.png")

            # pick a break chip (2nd) on 연차 3일 → 5월 9일(3일), week 18
            page.locator('section[aria-labelledby="holiday-picks"] button[data-pto-break]').nth(1).click()
            page.wait_for_timeout(450)
            m2d = page.evaluate(MEASURE_JS)
            ga_after_pto = page.evaluate(GA_EVENTS_JS)

            # pto city click (navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] ul a').first.click()
            page.wait_for_timeout(220)
            ga_after_pto = page.evaluate(GA_EVENTS_JS)

            # ---- tab 3: 기간 선택
            page.locator('section[aria-labelledby="holiday-picks"] button[data-mode="length"]').click()
            page.wait_for_timeout(450)
            m3 = page.evaluate(MEASURE_JS)
            c3 = page.evaluate(CMEASURE)
            snap(page, "ko-tab3-length-360.png")

            # 5~6일 + 7월
            page.locator('section[aria-labelledby="holiday-picks"] button[data-duration="mid"]').click()
            page.wait_for_timeout(300)
            m3b = page.evaluate(MEASURE_JS)
            page.locator('section[aria-labelledby="holiday-picks"] button[data-month="7"]').click()
            page.wait_for_timeout(350)
            m3c = page.evaluate(MEASURE_JS)
            c3c = page.evaluate(CMEASURE)
            snap(page, "ko-tab3-length-jul-360.png")
            # month link (navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] a[href*="/month/"]').first.click()
            page.wait_for_timeout(220)
            # vacation city click (navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] ol a').first.click()
            page.wait_for_timeout(220)
            ga_all = page.evaluate(GA_EVENTS_JS)
            # bottom month rank links present? (use the first page state)
            report["ko_tab2"] = {
                "pto1": m2, "pto2": m2b, "pto3": m2c, "pto3_break2": m2d,
                "lowContrast": c2["lowContrast"][:12], "lowContrast2": c2b["lowContrast"][:12], "lowContrast3": c2c["lowContrast"][:12],
                "docOverflow": [c2["docOverflow"], c2b["docOverflow"], c2c["docOverflow"]],
                "events": ga_after_pto,
            }
            report["ko_tab3"] = {
                "default": m3, "mid": m3b, "mid_jul": m3c,
                "lowContrast": c3["lowContrast"][:12], "lowContrastJul": c3c["lowContrast"][:12],
                "docOverflow": [c3["docOverflow"], c3c["docOverflow"]],
                "events": ga_all,
            }
            ctx.close()

            # ============================================================ KO: sheet (from tab 1)
            ctx = new_ctx()
            page, errs = open_page(ctx, f"{BASE}/ko?from=seoul")
            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(350)
            ms = page.evaluate(MEASURE_JS)
            cs_ = page.evaluate(CMEASURE)
            snap(page, "ko-holiday-sheet-360.png")
            ga_open = page.evaluate(GA_EVENTS_JS)

            page.keyboard.press("Escape")
            page.wait_for_timeout(250)
            esc_closed = page.evaluate("() => !document.querySelector('[role=\"dialog\"]')")

            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(200)
            page.locator('[role="dialog"] > button.backdrop-fade').click(position={"x": 20, "y": 20})
            page.wait_for_timeout(250)
            backdrop_closed = page.evaluate("() => !document.querySelector('[role=\"dialog\"]')")

            page.locator('section[aria-labelledby="holiday-picks"] button[data-holiday-all]').click()
            page.wait_for_selector('[role="dialog"]', timeout=4000)
            page.wait_for_timeout(250)
            page.locator('[role="dialog"] button[data-holiday]').filter(has_text="5월 연휴").first.click()
            page.wait_for_timeout(500)
            try:
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=9000)
            except Exception:
                pass
            page.wait_for_timeout(450)
            ms2 = page.evaluate(MEASURE_JS)
            cs2 = page.evaluate(CMEASURE)
            ga_after_sheet = page.evaluate(GA_EVENTS_JS)
            snap(page, "ko-tab1-may-360.png")
            dialog_open_after = page.evaluate("() => !!document.querySelector('[role=\"dialog\"]')")
            report["ko_sheet"] = {
                "open": ms, "openLowContrast": cs_["lowContrast"][:12], "openDocOverflow": cs_["docOverflow"],
                "esc_closed": esc_closed, "backdrop_closed": backdrop_closed, "ga_open": ga_open,
                "after": ms2, "afterLowContrast": cs2["lowContrast"][:12], "afterDocOverflow": cs2["docOverflow"],
                "ga_after": ga_after_sheet, "dialog_open_after": dialog_open_after, "errs": errs[:5],
            }
            ctx.close()

            # ============================================================ EN default (US)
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
            snap(page, "en-tab1-360.png")
            # EN tab 2
            page.locator('section[aria-labelledby="holiday-picks"] button[data-mode="pto"]').click()
            page.wait_for_timeout(400)
            try:
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=9000)
            except Exception:
                pass
            page.wait_for_timeout(450)
            me2 = page.evaluate(MEASURE_JS)
            ce2 = page.evaluate(CMEASURE)
            snap(page, "en-tab2-pto-360.png")
            # EN tab 3
            page.locator('section[aria-labelledby="holiday-picks"] button[data-mode="length"]').click()
            page.wait_for_timeout(450)
            me3 = page.evaluate(MEASURE_JS)
            ce3 = page.evaluate(CMEASURE)
            snap(page, "en-tab3-length-360.png")
            report["en"] = {
                "tab1": me, "tab2": me2, "tab3": me3,
                "lowContrast": ce["lowContrast"][:12], "lowContrast2": ce2["lowContrast"][:12], "lowContrast3": ce3["lowContrast"][:12],
                "docOverflow": [ce["docOverflow"], ce2["docOverflow"], ce3["docOverflow"]],
                "fonts": font_resp, "font_total_bytes": sum(f["bytes"] or 0 for f in font_resp), "errs": errs[:5],
            }
            ctx.close()

            # ============================================================ desktop sanity
            ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1, locale="ko-KR")
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(f"{BASE}/ko", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
            md = page.evaluate(MEASURE_JS)
            report["desktop_ko"] = {"doc": md["doc"], "holidayBox": md["holidayBox"], "bottom": md["bottom"]}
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

    fails: list[str] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        print(("  PASS " if ok else "  FAIL ") + name + (f" — {detail}" if detail else ""))
        if not ok:
            fails.append(name)

    # ================================================================ assertions
    print("===== KO tab1 연휴")
    t1 = report["ko_tab1"]; m = t1["measure"]
    print("  title:", m["title"], "| box:", m["holidayBox"], "| doc:", m["doc"])
    print("  segment:", m["segment"])
    print("  modes:", [(x["id"], x["text"], x["pressed"], x["bg"], x["dot"]) for x in m["modes"]])
    print("  chips:", [(c["text"], c["pressed"], c["bg"], c["h"]) for c in m["chips"]], "| all:", m["allBtn"])
    print("  summary:", m["summary"])
    for r in m["rows"]:
        print("   row:", r.get("slug"), "|", r.get("text"), "| h", r.get("h"), "| badge", r.get("badge"))
    print("  bottom:", m["bottom"]["rankTitle"], "| links:", len(m["bottom"]["rankLinks"]), "| oldVacation:", m["oldVacationSection"])
    check("title = 내 일정에 딱 맞는 가장 맑은 곳", m["title"] == "내 일정에 딱 맞는 가장 맑은 곳", str(m["title"]))
    check("3 mode tabs", [x["text"] for x in m["modes"]] == ["연휴", "연차로 최대", "기간 선택"], str([x["text"] for x in m["modes"]]))
    check("segment track #F2F4F6", m["segment"] and m["segment"]["bg"] == "rgb(242, 244, 246)", str(m["segment"]))
    mo = m["modes"][0]
    check("active mode white pill + amber dot", mo["pressed"] == "true" and mo["bg"] == "rgb(255, 255, 255)" and mo["dot"] == "rgb(229, 148, 0)", json.dumps(mo, ensure_ascii=False))
    check("tab1 chips = 3 pure + 전체", [c["text"] for c in m["chips"]] == ["크리스마스", "새해", "설 연휴"] and bool(m["allBtn"]) and m["allBtn"]["text"] == "전체" and m["allBtn"]["hasSvg"], str([c["text"] for c in m["chips"]]) + " " + str(m["allBtn"]))
    check("tab1 active chip dark #0F1728", m["chips"][0]["pressed"] == "true" and m["chips"][0]["bg"] == "rgb(15, 23, 40)", m["chips"][0]["bg"])
    check("tab1 summary line", m["summary"] == "크리스마스 · 12/25–27 · 3일 연휴", str(m["summary"]))
    check("tab1 rows 3 with 맑음 badge", len(m["rows"]) == 3 and all(r.get("badge") and r["badge"]["color"] == "rgb(2, 122, 72)" for r in m["rows"]), str([r.get("badge") for r in m["rows"]]))
    check("tab1 Card bottom <= 800", bool(m["holidayInFirstScreen"]), f"bottom={m['holidayBottom']}")
    check("tab1 scrollWidth === 360", m["doc"]["scrollWidth"] == 360, str(m["doc"]["scrollWidth"]))
    check("tab1 low contrast 0", len(t1["lowContrast"]) == 0, json.dumps(t1["lowContrast"], ensure_ascii=False))
    check("tab1 docOverflow 0", t1["docOverflow"] == 0, str(t1["docOverflow"]))
    check("tab1 no week code", not m["weekCodeHits"], str(m["weekCodeHits"]))
    check("tab1 numeric tabular-nums", not m["numericNotTabular"], str(m["numericNotTabular"]))
    check("no tofu glyphs", not m["tofu"], str(m["tofu"]))
    check("old vacation section removed", m["oldVacationSection"] is False)
    check("bottom month rank 12 links to /ko/month/N", len(m["bottom"]["rankLinks"]) == 12 and [a["href"] for a in m["bottom"]["rankLinks"]] == [f"/ko/month/{i}" for i in range(1, 13)], str([a["href"] for a in m["bottom"]["rankLinks"]][:3]))
    tb, rb, gb = m["bottom"]["timingBox"], m["bottom"]["rankBox"], m["bottom"]["guidesBox"]
    check("flow timing → month rank → guides", bool(tb and rb and tb["top"] < rb["top"]) and (gb is None or rb["top"] < gb["top"]), f"timing {tb and tb['top']} rank {rb and rb['top']} guides {gb and gb['top']}")

    print("===== KO tab2 연차로 최대")
    t2 = report["ko_tab2"]
    for key, label in (("pto1", "연차 1일"), ("pto2", "연차 2일"), ("pto3", "연차 3일")):
        mm = t2[key]
        print(f"  -- {label}: mode={mm['activeMode']} | bottom={mm['holidayBottom']} | docW={mm['doc']['scrollWidth']}")
        print("     pto:", [(b["text"], b["pressed"], b["bg"], b["h"]) for b in mm["ptoBtns"]])
        print("     breaks:", [(b["text"], b["pressed"], b["days"], b["leaveDays"]) for b in mm["ptoBreaks"]])
        print("     summary:", mm["summary"])
        for r in mm["rows"]:
            print("      row:", r.get("slug"), r.get("segment"), r.get("href"), "| h", r.get("h"))
        check(f"{label} mode active + bottom <= 800", mm["activeMode"] == "pto" and mm["holidayInFirstScreen"], f"bottom={mm['holidayBottom']}")
        check(f"{label} scrollWidth 360", mm["doc"]["scrollWidth"] == 360, str(mm["doc"]["scrollWidth"]))

    p1 = t2["pto1"]
    check("pto chips 연차 1일/2일/3일 (dark active)", [b["text"] for b in p1["ptoBtns"]] == ["연차 1일", "연차 2일", "연차 3일"] and p1["ptoBtns"][0]["pressed"] == "true" and p1["ptoBtns"][0]["bg"] == "rgb(15, 23, 40)", str([(b["text"], b["pressed"], b["bg"]) for b in p1["ptoBtns"]]))
    check("연차 1일 breaks = 추석 6일 · 5월 5일 · 부처님오신날 4일", [b["text"] for b in p1["ptoBreaks"]] == ["추석 6일", "5월 5일", "부처님오신날 4일"], str([b["text"] for b in p1["ptoBreaks"]]))
    check("연차 1일 default selected first + white pill/amber dot", p1["ptoBreaks"][0]["pressed"] == "true" and p1["ptoBreaks"][0]["bg"] == "rgb(255, 255, 255)" and p1["ptoBreaks"][0]["dot"] == "rgb(229, 148, 0)", json.dumps(p1["ptoBreaks"][0], ensure_ascii=False))
    check("연차 1일 summary", p1["summary"] == "추석 · 9/11–16 · 9/13 연차 1일 시 6일", str(p1["summary"]))
    check("연차 1일 rows 3 (6d → 2 near + 1 far)", len(p1["rows"]) == 3 and [r.get("segment") for r in p1["rows"]] == ["near", "near", "far"], str([r.get("segment") for r in p1["rows"]]))
    p2 = t2["pto2"]
    check("연차 2일 breaks = 추석 9일(2일) · 5월 5일(1일) · 부처님오신날 4일(1일)", [b["text"] for b in p2["ptoBreaks"]] == ["추석 9일(2일)", "5월 5일(1일)", "부처님오신날 4일(1일)"], str([b["text"] for b in p2["ptoBreaks"]]))
    check("연차 2일 summary", p2["summary"] == "추석 · 9/11–19 · 9/13·9/17 연차 2일 시 9일", str(p2["summary"]))
    p3 = t2["pto3"]
    check("연차 3일 breaks = 설날 9일(3일) · 5월 9일(3일) · 추석 9일(2일)", [b["text"] for b in p3["ptoBreaks"]] == ["설날 9일(3일)", "5월 9일(3일)", "추석 9일(2일)"], str([b["text"] for b in p3["ptoBreaks"]]))
    check("연차 3일 default selected 설날 + summary", p3["ptoBreaks"][0]["pressed"] == "true" and p3["summary"] == "설날 · 2/6–14 · 2/10–12 연차 3일 시 9일", str(p3["summary"]))
    p4 = t2["pto3_break2"]
    check("break chip click (5월 9일) switches summary", p4["ptoBreaks"][1]["pressed"] == "true" and p4["summary"] == "5월 · 5/1–9 · 5/4·5/6–7 연차 3일 시 9일", str(p4["summary"]))
    check("tab2 low contrast 0 (all)", all(len(t2[k]) == 0 for k in ("lowContrast", "lowContrast2", "lowContrast3")), json.dumps(t2["lowContrast"] + t2["lowContrast2"] + t2["lowContrast3"], ensure_ascii=False))
    check("tab2 docOverflow 0 (all)", t2["docOverflow"] == [0, 0, 0], str(t2["docOverflow"]))
    check("tab2 break chips hit >= 40", all((b["h"] + (-b["after"][0]) + (-b["after"][1])) >= 40 for b in p1["ptoBreaks"]), str([(b["h"], b["after"]) for b in p1["ptoBreaks"]]))
    check("tab2 pto chips hit >= 40", all((b["h"] + (-b["after"][0]) + (-b["after"][1])) >= 40 for b in p1["ptoBtns"]), str([(b["h"], b["after"]) for b in p1["ptoBtns"]]))

    print("===== KO tab3 기간 선택")
    t3 = report["ko_tab3"]; m3 = t3["default"]
    print("  duration:", [(b["id"], b["text"], b["pressed"], b["bg"], b["h"]) for b in m3["durBtns"]])
    print("  month grid:", m3["monthGrid"], "| pressed:", [b["m"] for b in m3["monthBtns"] if b["pressed"] == "true"], "| h:", sorted(set(b["h"] for b in m3["monthBtns"])))
    print("  rows:", [(r.get("slug"), r.get("week"), r.get("region"), r.get("text"), r.get("href")) for r in m3["rows"]])
    print("  openLink:", m3["openLink"], "| bottom:", m3["holidayBottom"])
    print("  mid:", m3["summary"], "| jul summary:", t3["mid_jul"]["openLink"])
    check("tab3 mode active + bottom <= 800", m3["activeMode"] == "length" and m3["holidayInFirstScreen"], f"bottom={m3['holidayBottom']}")
    check("tab3 scrollWidth 360", m3["doc"]["scrollWidth"] == 360, str(m3["doc"]["scrollWidth"]))
    check("duration chips 3~4일/5~6일/7일+ dark active", [b["text"] for b in m3["durBtns"]] == ["3~4일", "5~6일", "7일+"] and m3["durBtns"][0]["pressed"] == "true" and m3["durBtns"][0]["bg"] == "rgb(15, 23, 40)", str([(b["text"], b["pressed"], b["bg"]) for b in m3["durBtns"]]))
    check("12 month chips 6×2", len(m3["monthBtns"]) == 12 and m3["monthGrid"]["cols"] == 6 and m3["monthGrid"]["rows"] == 2, str(m3["monthGrid"]))
    check("month chip visual 32px + hit 40", all(b["h"] == 32 and (b["h"] + (-b["after"][0]) + (-b["after"][1])) >= 40 for b in m3["monthBtns"]), str([(b["h"], b["after"]) for b in m3["monthBtns"][:2]]))
    check("duration chips hit >= 40", all((b["h"] + (-b["after"][0]) + (-b["after"][1])) >= 40 for b in m3["durBtns"]), str([(b["h"], b["after"]) for b in m3["durBtns"]]))
    check("default month = 1월 (next month)", [b["text"] for b in m3["monthBtns"] if b["pressed"] == "true"] == ["1월"], str([b["text"] for b in m3["monthBtns"] if b["pressed"] == "true"]))
    check("tab3 rows 3 with 맑음 badge + 쾌적도/비일수", len(m3["rows"]) == 3 and all(r.get("badge") and "쾌적도" in (r.get("rightText") or "") and "주당 비" in (r.get("rightText") or "") for r in m3["rows"]), str([r.get("rightText") for r in m3["rows"]]))
    check("tab3 footer link 이 달 전체 순위 보기 → /ko/month/1", bool(m3["openLink"]) and m3["openLink"]["text"].startswith("이 달 전체 순위 보기") and m3["openLink"]["href"] == "/ko/month/1", str(m3["openLink"]))
    check("tab3 mid/7월 switch: link /ko/month/7", t3["mid_jul"]["openLink"] and t3["mid_jul"]["openLink"]["href"] == "/ko/month/7", str(t3["mid_jul"]["openLink"]))
    check("tab3 mid/7월 rows loaded (3)", len(t3["mid_jul"]["rows"]) == 3 and not t3["mid_jul"]["rows"][0].get("skeleton"), str([r.get("slug") for r in t3["mid_jul"]["rows"]]))
    check("tab3 bottom <= 800 after switching (mid/jul)", t3["mid_jul"]["holidayInFirstScreen"], f"bottom={t3['mid_jul']['holidayBottom']}")
    check("tab3 low contrast 0", len(t3["lowContrast"]) == 0 and len(t3["lowContrastJul"]) == 0, json.dumps(t3["lowContrast"] + t3["lowContrastJul"], ensure_ascii=False))
    check("tab3 docOverflow 0", t3["docOverflow"] == [0, 0], str(t3["docOverflow"]))
    check("tab3 no week code", not m3["weekCodeHits"], str(m3["weekCodeHits"]))

    print("===== KO 전체 sheet")
    sh = report["ko_sheet"]; so = sh["open"]
    print("  sheet:", so["sheet"]["title"], "|", so["sheet"]["sub"], "| rows:", len(so["sheet"]["rows"]), "| box:", so["sheet"]["box"])
    for r in so["sheet"]["rows"]:
        print("   -", r["text"], "| pressed", r["pressed"], "| week", r["week"])
    print("  esc:", sh["esc_closed"], "backdrop:", sh["backdrop_closed"], "dialog open after pick:", sh["dialog_open_after"])
    sa = sh["after"]
    print("  after 5월: chips:", [(c["text"], c["pressed"], c["bg"]) for c in sa["chips"]], "| summary:", sa["summary"], "| bottom:", sa["holidayBottom"])
    print("  after rows:", [(r.get("slug"), r.get("href")) for r in sa["rows"]])
    check("sheet opens with pure KR breaks (10)", bool(so["sheet"]) and len(so["sheet"]["rows"]) == 10, str(len(so["sheet"]["rows"]) if so["sheet"] else 0))
    check("sheet rows: base days + max PTO days", any("12/25–27 · 3일 연휴" in r["text"] for r in so["sheet"]["rows"]) and any("2/6–9 · 4일 연휴 · 최대 9일(연차 3일)" in r["text"] for r in so["sheet"]["rows"]) and any("5/1–3 · 3일 연휴 · 최대 9일(연차 3일)" in r["text"] for r in so["sheet"]["rows"]), json.dumps([r["text"] for r in so["sheet"]["rows"][:6]], ensure_ascii=False))
    check("sheet has no PTO-only break (부처님오신날)", not any("부처님" in r["text"] for r in so["sheet"]["rows"]), "")
    check("sheet current row pressed", any(r["pressed"] == "true" and "크리스마스" in r["text"] for r in so["sheet"]["rows"]), "")
    check("sheet low contrast 0", len(sh["openLowContrast"]) == 0, json.dumps(sh["openLowContrast"], ensure_ascii=False))
    check("sheet docOverflow 0", sh["openDocOverflow"] == 0, str(sh["openDocOverflow"]))
    check("Escape closes sheet", bool(sh["esc_closed"]))
    check("backdrop closes sheet", bool(sh["backdrop_closed"]))
    check("picking 5월 연휴 closes sheet", sh["dialog_open_after"] is False)
    check("5월 연휴 active as 3rd chip + summary", any(c["text"] == "5월 연휴" and c["pressed"] == "true" and c["bg"] == "rgb(15, 23, 40)" for c in sa["chips"]) and sa["summary"] == "5월 연휴 · 5/1–3 · 3일 연휴", f"{sa['summary']} | {[(c['text'], c['pressed']) for c in sa['chips']]}")
    check("5월 연휴 rows w=18 (3)", len(sa["rows"]) == 3 and all("w=18" in (r.get("href") or "") for r in sa["rows"]), str([r.get("href") for r in sa["rows"]]))
    check("5월 연휴 bottom <= 800", sa["holidayInFirstScreen"], f"bottom={sa['holidayBottom']}")
    check("5월 연휴 scrollWidth 360", sa["doc"]["scrollWidth"] == 360, str(sa["doc"]["scrollWidth"]))
    check("5월 연휴 low contrast 0", len(sh["afterLowContrast"]) == 0, json.dumps(sh["afterLowContrast"], ensure_ascii=False))

    print("===== GA4 events")
    ev_t1 = t1.get("events") or []
    ev_pto = t2["events"]
    ev_len = t3["events"]
    ev_sheet = sh["ga_after"]
    all_names = [e["name"] for e in ev_t1 + ev_pto + ev_len + ev_sheet]
    for e in ev_pto + ev_len:
        if e["name"] in ("home_mode_tab", "pto_chip_click", "pto_break_click", "holiday_city_click", "vacation_duration_click", "month_chip_click", "vacation_city_click", "vacation_month_open"):
            print("   ", e["name"], json.dumps(e["params"], ensure_ascii=False))
    ga_open_names = [e["name"] for e in sh["ga_open"]]
    print("   sheet open:", ga_open_names)
    print("   all:", all_names)
    for nm in ("home_mode_tab", "holiday_chip_click", "pto_chip_click", "pto_break_click", "vacation_duration_click", "month_chip_click", "vacation_city_click", "vacation_month_open", "holiday_city_click"):
        check(f"GA {nm} fired", nm in all_names, str([e for e in ev_t1 + ev_pto + ev_len if e['name'] == nm][:1]))
    ny = t1.get("newyear") or {}
    check("tab1 chip click switches (새해 · 1/1–3 · 3일 연휴)", ny.get("summary") == "새해 · 1/1–3 · 3일 연휴" and any(c["text"] == "새해" and c["pressed"] == "true" for c in ny.get("chips", [])), str(ny.get("summary")))
    check("GA holiday_city_click fired (mode holiday)", any(e["name"] == "holiday_city_click" and e["params"].get("mode") == "holiday" for e in ev_t1), str([e for e in ev_t1 if e['name'] == 'holiday_city_click'][:1]))
    check("GA holiday_sheet_open fired", "holiday_sheet_open" in ga_open_names, str(ga_open_names))
    check("GA holiday_sheet_select fired (week 18)", any(e["name"] == "holiday_sheet_select" and e["params"].get("week") == 18 for e in ev_sheet), str([e for e in ev_sheet if e['name'] == 'holiday_sheet_select']))
    check("GA holiday_city_click fired (mode pto)", any(e["name"] == "holiday_city_click" and e["params"].get("mode") == "pto" for e in ev_pto), str([e for e in ev_pto if e['name'] == 'holiday_city_click'][:1]))
    check("GA vacation_month_open fired (source card)", any(e["name"] == "vacation_month_open" and e["params"].get("source") == "card" for e in ev_len), str([e for e in ev_len if e['name'] == 'vacation_month_open'][:2]))
    check("GA vacation_city_click fired", any(e["name"] == "vacation_city_click" for e in ev_len), "")
    check("GA pto_chip_click pto values 2 & 3", sorted({e["params"].get("pto") for e in ev_pto if e["name"] == "pto_chip_click"}) == [2, 3], str([e["params"] for e in ev_pto if e["name"] == "pto_chip_click"]))
    check("GA pto_break_click fired", any(e["name"] == "pto_break_click" for e in ev_pto), "")

    # ---- property-based GA check: the t1 default page -> click holiday chip -> holiday_city_click
    # (covered in a dedicated small run below)
    print("===== EN")
    en = report["en"]
    for key in ("tab1", "tab2", "tab3"):
        mm = en[key]
        print(f"  -- {key}: title={mm['title']} mode={mm['activeMode']} bottom={mm['holidayBottom']} docW={mm['doc']['scrollWidth']}")
        print("     modes:", [x["text"] for x in mm["modes"]], "| chips:", [c["text"] for c in mm["chips"]], "| ptoBreaks:", [b["text"] for b in mm["ptoBreaks"]], "| dur:", [b["text"] for b in mm["durBtns"]])
        print("     summary:", mm["summary"], "| openLink:", mm["openLink"])
        for r in mm["rows"]:
            print("      row:", r.get("slug"), "|", r.get("text"), "|", r.get("rightText"))
    e1, e2, e3 = en["tab1"], en["tab2"], en["tab3"]
    check("EN title = Sunniest places for your trip", e1["title"] == "Sunniest places for your trip", str(e1["title"]))
    check("EN mode tabs Holidays / Best PTO / By length", [x["text"] for x in e1["modes"]] == ["Holidays", "Best PTO", "By length"], str([x["text"] for x in e1["modes"]]))
    check("EN tab1 chips Christmas · New Year's · MLK Day + All", [c["text"] for c in e1["chips"]] == ["Christmas", "New Year's", "MLK Day"] and e1["allBtn"] and e1["allBtn"]["text"] == "All", str([c["text"] for c in e1["chips"]]) + " " + str(e1["allBtn"]))
    check("EN tab1 summary", e1["summary"] == "Christmas · Dec 25–27 · 3-day weekend", str(e1["summary"]))
    check("EN tab1 bottom <= 800 + scrollWidth 360", e1["holidayInFirstScreen"] and e1["doc"]["scrollWidth"] == 360, f"bottom={e1['holidayBottom']} w={e1['doc']['scrollWidth']}")
    check("EN tab1 low contrast 0", len(en["lowContrast"]) == 0, json.dumps(en["lowContrast"], ensure_ascii=False))
    check("EN pto chips +1d/+2d/+3d PTO", [b["text"] for b in e2["ptoBtns"]] == ["+1d PTO", "+2d PTO", "+3d PTO"], str([b["text"] for b in e2["ptoBtns"]]))
    check("EN tab2 filled 3 breaks", len(e2["ptoBreaks"]) == 3, str([b["text"] for b in e2["ptoBreaks"]]))
    check("EN tab2 bottom <= 800 + scrollWidth 360", e2["holidayInFirstScreen"] and e2["doc"]["scrollWidth"] == 360, f"bottom={e2['holidayBottom']} w={e2['doc']['scrollWidth']}")
    check("EN tab2 low contrast 0", len(en["lowContrast2"]) == 0, json.dumps(en["lowContrast2"], ensure_ascii=False))
    check("EN tab3 duration chips", [b["text"] for b in e3["durBtns"]] == ["3–4 days", "5–6 days", "7+ days"], str([b["text"] for b in e3["durBtns"]]))
    check("EN tab3 bottom <= 800 + scrollWidth 360", e3["holidayInFirstScreen"] and e3["doc"]["scrollWidth"] == 360, f"bottom={e3['holidayBottom']} w={e3['doc']['scrollWidth']}")
    check("EN tab3 low contrast 0", len(en["lowContrast3"]) == 0, json.dumps(en["lowContrast3"], ensure_ascii=False))
    check("EN tab3 openLink /best-time/january", e3["openLink"] and e3["openLink"]["href"] == "/best-time/january", str(e3["openLink"]))
    check("EN bottom month rank /best-time/* 12 links", len(e1["bottom"]["rankLinks"]) == 12 and e1["bottom"]["rankLinks"][0]["href"] == "/best-time/january" and e1["bottom"]["rankLinks"][11]["href"] == "/best-time/december", str([a["href"] for a in e1["bottom"]["rankLinks"]][:3]))
    check("EN cold-load font bytes ~47.5 KB", 45000 <= en["font_total_bytes"] <= 50000, str(en["font_total_bytes"]))

    print("===== tokens")
    src_text = ""
    for pat in ("components/**/*.tsx", "lib/**/*.ts", "app/**/*.tsx"):
        for f in ROOT.glob(pat):
            src_text += f.read_text(errors="ignore")
    blue_hits = re.findall(r"#3182F6|#3182f6", src_text)
    check("no #3182F6 in source", not blue_hits, str(blue_hits[:5]))
    errs_all = {k: report[k]["errs"] for k in ("ko_tab1", "ko_sheet", "en")}
    bad_errs = {k: [e for e in v if "Failed to load resource" not in e] for k, v in errs_all.items()}
    check("no console errors", not any(bad_errs.values()), json.dumps(bad_errs, ensure_ascii=False)[:400])

    print("saved:", OUT)
    if fails:
        print("FAILED:", fails)
        return 1
    print("ALL PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
