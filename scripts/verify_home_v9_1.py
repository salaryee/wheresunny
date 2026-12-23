#!/usr/bin/env python3
"""Playwright verification for WhereSunny home v9.1 `asymmetric capsule` (2026-12-24):

  campaign — the v9 hero stayed as Sunlit Sky band + one-line month chips, and on top:
  1. one asymmetric white rounded-full capsule (HeroSearchCapsule):
       left ~24 % `서울 ⌄` (EN `New York ⌄`; mobile fixed 76 px) — a prefilled select
       button that opens the origin sheet;
       a thin hairline `│`;
       right ~76 % `🔍 어디로 떠나세요?` (EN `Where to?`) — the ONE search input
       (no `확인 →` button, only the `×` clear);
     PC 1280 and mobile 360 both stay on ONE line;
  2. the four quick city pills and the old `출발: 서울 ⌄` row are GONE (0 in DOM);
  3. the divider `── 아직 갈 곳을 못 정하셨나요? ──` closes the hero and the popular
     ticker (`[data-hero-ticker]`) now sits right under the divider, directly above
     `다가오는 연휴` (DOM order: divider → ticker → holiday section);
  4. month chips (`전체` · `1월` … `12월`) behave as in v9: `2월` opens the contrast,
     `2월` + `발리 스미냑` (typed into the input) shows the amber 1-second verdict.

Screenshots -> downloads/wheresunny-v9-1/ (5 required captures)
Height compared with the v9 report (downloads/wheresunny-v9/report.json).
Usage: python3 scripts/verify_home_v9_1.py [--port 3143]
"""
from __future__ import annotations

import json
import os
import pathlib
import subprocess
import sys
import time
import urllib.request

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.libs/pwlibs/usr/lib/x86_64-linux-gnu")
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/.pw-browsers")

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path("/workspace/downloads/wheresunny-v9-1")
OUT.mkdir(parents=True, exist_ok=True)
V9_REPORT = pathlib.Path("/workspace/downloads/wheresunny-v9/report.json")
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3143
BASE = f"http://127.0.0.1:{PORT}"

TICKER_MOCK = json.dumps(
    {
        "ok": True,
        "items": [
            {"rank": 1, "slug": "bangkok", "views": 15, "showCount": True},
            {"rank": 2, "slug": "bali-seminyak", "views": 9, "showCount": True},
            {"rank": 3, "slug": "da-nang", "views": 6, "showCount": True},
        ],
    }
)

MEASURE = r"""
() => {
  const W = window.innerWidth, doc = document.documentElement;
  const small = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = (n.textContent || '').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('details:not([open])')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 12) small.push({ t: t.slice(0, 24), fs });
  }
  const over = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 20) });
    }
  });
  return { docW: doc.scrollWidth, W, docH: doc.scrollHeight, small: small.slice(0, 8), over: over.slice(0, 8) };
}
"""

HOME_JS = r"""
() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: +(r.top + scrollY).toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) }; };
  const centerY = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return +(r.top + r.height / 2).toFixed(1); };
  const sky = document.querySelector('[data-hero-sky]');
  const glow = sky ? sky.querySelector('div[aria-hidden]') : null;
  const cap = document.querySelector('[data-hero-capsule]');
  const bar = document.querySelector('[data-capsule-bar]');
  const origin = document.querySelector('[data-capsule-origin]');
  const originName = document.querySelector('[data-capsule-origin-name]');
  const searchSeg = document.querySelector('[data-capsule-search]');
  const capDivider = document.querySelector('[data-capsule-divider]');
  const input = document.querySelector('[data-capsule-input]');
  const clearBtn = cap ? cap.querySelector('button[aria-label="지우기"], button[aria-label="Clear"]') : null;
  const quick = document.querySelectorAll('[data-quick-chip]');
  const quickWrap = document.querySelector('[data-quick-chips]');
  const originTriggers = document.querySelectorAll('[data-origin-trigger]');
  const chipsWrap = document.querySelector('[data-month-chips]');
  const chipEls = Array.from(document.querySelectorAll('[data-month-chip]'));
  const divider = document.querySelector('[data-hero-divider]');
  const tickerSlot = document.querySelector('[data-hero-ticker]');
  const ticker = tickerSlot ? tickerSlot.querySelector('[role="group"]') : null;
  const h1 = document.querySelector('h1');
  const header = document.querySelector('header');
  const headerSearch = header ? Array.from(header.querySelectorAll('button')).filter((b) => /도시 검색|Search cities/.test(b.getAttribute('aria-label') || '')) : [];
  const footer = document.querySelector('footer');
  const heroSection = document.querySelector('[data-section="hero"]');
  const holiday = document.querySelector('[data-section="holiday"]');
  const pto = document.querySelector('[data-section="pto"]');
  const verdict = document.querySelector('[data-hero-verdict]');
  const vs = verdict ? getComputedStyle(verdict) : null;
  const contrast = document.querySelector('[data-month-contrast]');
  const goodRows = contrast ? Array.from(contrast.querySelectorAll('[data-month-col="good"] li[data-slug]')) : [];
  const warnRows = contrast ? Array.from(contrast.querySelectorAll('[data-month-col="warn"] li[data-slug]')) : [];
  const allBtns = Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim());
  const confirmBtns = allBtns.filter((t) => t && (t.startsWith('확인') || t === 'Go' || t.startsWith('Go '))).length;
  const follows = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
  const wrap = bar ? bar.querySelector(':scope > div') : null;
  const barBox = box(bar);
  const originBox = box(origin);
  const divBox = box(capDivider);
  const inputBox = box(input);
  const searchBox = box(searchSeg);
  const capContentW = barBox ? barBox.width : null;
  const capRadius = bar ? getComputedStyle(bar).borderRadius : null;
  const capBg = bar ? getComputedStyle(bar).backgroundColor : null;
  const cs = chipsWrap;
  const cw = chipsWrap;
  const originStyle = origin ? getComputedStyle(origin) : null;
  const nameEl = originName;
  return {
    skyBg: sky ? getComputedStyle(sky).backgroundImage : null,
    glowBg: glow ? getComputedStyle(glow).backgroundImage : null,
    skyBox: box(sky),
    heroSectionBox: box(heroSection),
    capBox: box(cap),
    capBarBox: barBox,
    capRadius,
    capBg,
    capDisplay: bar ? getComputedStyle(bar).display : null,
    capInputs: cap ? cap.querySelectorAll('input').length : 0,
    capButtons: cap ? cap.querySelectorAll('button').length : 0,
    origin: origin ? origin.textContent.trim() : null,
    originTag: origin ? origin.tagName : null,
    originAria: origin ? origin.getAttribute('aria-label') : null,
    originHaspopup: origin ? origin.getAttribute('aria-haspopup') : null,
    originExpanded: origin ? origin.getAttribute('aria-expanded') : null,
    originInCapsule: !!(cap && origin && cap.contains(origin)),
    originTriggers: originTriggers.length,
    originBox,
    originNameBox: box(nameEl),
    originNameScrollW: nameEl ? nameEl.scrollWidth : null,
    originNameClientW: nameEl ? nameEl.clientWidth : null,
    originFontSize: originStyle ? parseFloat(originStyle.fontSize) : null,
    originY: centerY(origin),
    inputY: centerY(input),
    inputBox,
    searchBox,
    searchRatio: barBox && searchBox ? +(searchBox.width / barBox.width).toFixed(4) : null,
    divBox,
    divColor: capDivider ? getComputedStyle(capDivider).backgroundColor : null,
    capDividerBetween: !!(originBox && divBox && inputBox && originBox.right <= divBox.left + 0.6 && divBox.right <= inputBox.left + 0.6),
    originRatio: barBox && originBox ? +(originBox.width / barBox.width).toFixed(4) : null,
    clearBtn: clearBtn ? { box: box(clearBtn), label: clearBtn.getAttribute('aria-label') } : null,
    placeholder: input ? input.placeholder : null,
    quickChipCount: quick.length,
    quickWrapExists: !!quickWrap,
    bodyHasOldOrigin: document.body.innerText.includes('출발: 서울') || document.body.innerText.includes('From: New York'),
    bodyHasOldPills: /방콕\s+다낭\s+발리 스미냑\s+도쿄/.test(document.body.innerText),
    confirmBtns,
    monthChips: chipEls.map((b) => b.textContent.trim()),
    monthActive: chipEls.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()),
    monthChipsRole: chipsWrap ? chipsWrap.getAttribute('role') : null,
    monthChipsAria: chipsWrap ? chipsWrap.getAttribute('aria-label') : null,
    monthChipsOverflowX: cw ? getComputedStyle(cw).overflowX : null,
    monthChipsScrollbar: cw ? getComputedStyle(cw).scrollbarWidth : null,
    monthChipsClientW: cw ? cw.clientWidth : null,
    monthChipsScrollW: cw ? cw.scrollWidth : null,
    monthChipsBox: box(chipsWrap),
    divider: divider ? divider.textContent.trim() : null,
    dividerBox: box(divider),
    tickerSlotBox: box(tickerSlot),
    tickerInHero: !!(heroSection && tickerSlot && heroSection.contains(tickerSlot)),
    tickerText: ticker ? ticker.textContent.trim().slice(0, 80) : null,
    domDividerBeforeTicker: follows(divider, tickerSlot),
    domTickerBeforeHoliday: follows(tickerSlot, holiday),
    domDividerBeforeHoliday: follows(divider, holiday),
    h1: h1 ? h1.innerText : null,
    headerSearchCount: headerSearch.length,
    headerButtonCount: header ? header.querySelectorAll('button').length : 0,
    headerSvgCount: header ? header.querySelectorAll('svg').length : 0,
    sub: h1 && h1.nextElementSibling ? h1.nextElementSibling.textContent.trim() : null,
    footerBg: footer ? getComputedStyle(footer).backgroundColor : null,
    footerHasNasa: footer ? /NASA POWER/.test(footer.textContent) : null,
    holidayTop: holiday ? +(holiday.getBoundingClientRect().top + scrollY).toFixed(1) : null,
    holidayRows: document.querySelectorAll('[data-holiday-row]').length,
    ptoExists: !!pto,
    monthSectionCount: document.querySelectorAll('[data-section="month"]').length,
    bodyHasMonthQuestion: document.body.innerText.includes('몇 월에 떠나세요') || document.body.innerText.includes('Which month are you traveling?'),
    verdict: verdict ? {
      kind: verdict.getAttribute('data-hero-verdict'),
      slug: verdict.getAttribute('data-verdict-slug'),
      month: verdict.getAttribute('data-verdict-month'),
      bg: vs.backgroundColor,
      box: box(verdict),
      text: verdict.innerText.replace(/\n+/g, ' | ').slice(0, 220),
      detail: verdict.querySelector('[data-verdict-detail]') ? verdict.querySelector('[data-verdict-detail]').textContent.trim() : null,
      link: verdict.querySelector('[data-verdict-link]') ? verdict.querySelector('[data-verdict-link]').textContent.trim() : null,
    } : null,
    contrast: contrast ? {
      month: contrast.getAttribute('data-month'),
      box: box(contrast),
      aria: contrast.getAttribute('aria-label'),
      goodTitle: contrast.querySelector('[data-month-col="good"] h3') ? contrast.querySelector('[data-month-col="good"] h3').textContent.trim() : null,
      warnTitle: contrast.querySelector('[data-month-col="warn"] h3') ? contrast.querySelector('[data-month-col="warn"] h3').textContent.trim() : null,
      goodBox: box(contrast.querySelector('[data-month-col="good"]')),
      warnBox: box(contrast.querySelector('[data-month-col="warn"]')),
      goodRows: goodRows.map((li) => ({ slug: li.getAttribute('data-slug'), text: li.innerText.replace(/\n+/g, ' | ').slice(0, 80), href: (li.querySelector('a') || {}).getAttribute ? li.querySelector('a').getAttribute('href') : null })),
      warnRows: warnRows.map((li) => ({ slug: li.getAttribute('data-slug'), text: li.innerText.replace(/\n+/g, ' | ').slice(0, 80), bestMonth: li.getAttribute('data-best-month'), href: li.querySelector('a').getAttribute('href') })),
      warnEmpty: contrast.querySelector('[data-month-warn-empty]') ? contrast.querySelector('[data-month-warn-empty]').textContent.trim() : null,
    } : null,
    docTitle: document.title,
  };
}
"""

report: dict = {}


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
    log = open("/workspace/tmp/ws-verify-v9-1-server.log", "w")
    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"],
        cwd=str(ROOT),
        env=env,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    if not wait_port(f"{BASE}/robots.txt"):
        print("server did not start", file=sys.stderr)
        server.terminate()
        return 1

    checks: list[tuple[str, bool, str]] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append((name, bool(ok), detail))
        print(("PASS " if ok else "FAIL ") + name + (("  :: " + detail) if (detail and not ok) else ""))

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            def new_ctx(width=1280, height=800, dsf=1, locale="ko-KR", cc="KR"):
                return browser.new_context(
                    viewport={"width": width, "height": height},
                    device_scale_factor=dsf,
                    locale=locale,
                    extra_http_headers={"x-vercel-ip-country": cc},
                )

            def open_page(ctx, url, ticker=True):
                page = ctx.new_page()
                errs: list[str] = []
                net: list[str] = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
                page.on("response", lambda r: net.append(f"{r.status} {r.url}") if r.status >= 400 else None)
                if ticker:
                    page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.goto(BASE + url, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); }")
                return page, errs, net

            def app_errs(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            # ============================================================ KO PC home (default: 전체)
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["ko_pc_home"] = {"measure": m, "home": h, "errs": app_errs(errs), "net4xx5xx": net[:6]}
            check("ko pc: no app console errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("ko pc: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("ko pc: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("ko pc: sky linear gradient kept", "linear-gradient" in (h["skyBg"] or "") and "239, 246, 255" in (h["skyBg"] or ""), str(h["skyBg"]))
            check("ko pc: home header search icon removed (0 buttons, brand svg only)", h["headerSearchCount"] == 0 and h["headerButtonCount"] == 0 and h["headerSvgCount"] == 1, json.dumps({k: h[k] for k in ["headerSearchCount", "headerButtonCount", "headerSvgCount"]}))
            check("ko pc: top-right sun glow kept", "radial-gradient" in (h["glowBg"] or "") and "254, 243, 199" in (h["glowBg"] or ""), str(h["glowBg"]))
            check("ko pc: hero copy kept", "비 오는 주간 피해," in (h["h1"] or "") and "가장 맑을 때 떠나요." in (h["h1"] or ""), str(h["h1"]))
            check("ko pc: sub kept", h["sub"] == "지난 10년 날씨로 고른 여행 최적기", str(h["sub"]))
            # capsule: asymmetric one line
            check("ko pc: capsule is one white rounded-full pill", h["capRadius"] == "9999px" and h["capBg"] == "rgb(255, 255, 255)" and h["capBarBox"]["height"] <= 64, f'{h["capRadius"]} {h["capBg"]} h={h["capBarBox"]}')
            check("ko pc: capsule is ONE line (flex, single row, h<=64)", h["capDisplay"] == "flex" and h["capBarBox"]["height"] <= 64 and abs((h["originY"] or 0) - (h["inputY"] or 0)) <= 1.5, json.dumps({"d": h["capDisplay"], "h": h["capBarBox"]["height"], "oy": h["originY"], "iy": h["inputY"]}))
            check("ko pc: left origin is a prefilled button `서울 ⌄`", h["originTag"] == "BUTTON" and h["origin"] == "서울" and h["originInCapsule"] and h["originHaspopup"] == "dialog" and h["originExpanded"] == "false", json.dumps({k: h[k] for k in ["originTag", "origin", "originInCapsule", "originHaspopup", "originExpanded"]}, ensure_ascii=False))
            check("ko pc: origin segment ~24% width (22–26%)", h["originRatio"] is not None and 0.22 <= h["originRatio"] <= 0.26, str(h["originRatio"]))
            check("ko pc: thin hairline divider between origin and input", h["divBox"] is not None and abs(h["divBox"]["width"] - 1) <= 0.6 and 14 <= h["divBox"]["height"] <= 26 and h["capDividerBetween"], json.dumps(h["divBox"]))
            check("ko pc: ONE input (placeholder 어디로 떠나세요?) right of divider", h["capInputs"] == 1 and h["placeholder"] == "어디로 떠나세요?" and h["inputBox"]["left"] >= h["divBox"]["right"] - 0.6, f'{h["placeholder"]} inputs={h["capInputs"]} in={h["inputBox"]} div={h["divBox"]}')
            check("ko pc: right search segment ~76% (72–78%)", h["searchRatio"] is not None and 0.72 <= h["searchRatio"] <= 0.78 and h["searchBox"]["left"] >= h["divBox"]["right"] - 0.6, f'{h["searchRatio"]} search={h["searchBox"]} div={h["divBox"]}')
            check("ko pc: 확인/Go button = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("ko pc: origin trigger exists once, inside capsule", h["originTriggers"] == 1 and h["originInCapsule"], f'{h["originTriggers"]}')
            check("ko pc: quick city pills removed (0 in DOM)", h["quickChipCount"] == 0 and h["quickWrapExists"] is False, json.dumps({"n": h["quickChipCount"], "w": h["quickWrapExists"]}))
            check("ko pc: old `출발: 서울` row removed", h["bodyHasOldOrigin"] is False and h["bodyHasOldPills"] is False, json.dumps({"o": h["bodyHasOldOrigin"], "p": h["bodyHasOldPills"]}, ensure_ascii=False))
            check("ko pc: month chips = 전체 + 1월..12월", h["monthChips"] == ["전체"] + [f"{i}월" for i in range(1, 13)], str(h["monthChips"]))
            check("ko pc: default chip = 전체 (no month picked)", h["monthActive"] == ["전체"], str(h["monthActive"]))
            check("ko pc: no answer panel on 전체", h["contrast"] is None and h["verdict"] is None, json.dumps({"c": h["contrast"], "v": h["verdict"]}, ensure_ascii=False))
            check("ko pc: month chips overflow-x auto + hidden scrollbar", h["monthChipsOverflowX"] == "auto" and h["monthChipsScrollbar"] == "none", f'{h["monthChipsOverflowX"]} {h["monthChipsScrollbar"]}')
            check("ko pc: month chips fit one line (13 visible, no scroll at 1280)", h["monthChipsScrollW"] <= h["monthChipsClientW"] + 1, f'{h["monthChipsScrollW"]} vs {h["monthChipsClientW"]}')
            check("ko pc: month chips sit right under capsule", 0 <= h["monthChipsBox"]["top"] - h["capBarBox"]["bottom"] <= 20, f'{h["monthChipsBox"]} cap={h["capBarBox"]}')
            check("ko pc: hero ends cleanly after chips (chips bottom above divider)", h["monthChipsBox"]["bottom"] <= h["dividerBox"]["top"] and h["heroSectionBox"]["bottom"] <= h["dividerBox"]["top"] + 30, json.dumps({"chips": h["monthChipsBox"], "hero": h["heroSectionBox"], "div": h["dividerBox"]}))
            check("ko pc: divider label kept", h["divider"] == "아직 갈 곳을 못 정하셨나요?", str(h["divider"]))
            check("ko pc: ticker mock visible in slot", bool(h["tickerText"]) and "인기" in (h["tickerText"] or "") and "방콕" in (h["tickerText"] or ""), str(h["tickerText"]))
            check("ko pc: ticker sits right under divider, above holiday", 0 <= h["tickerSlotBox"]["top"] - h["dividerBox"]["bottom"] <= 24 and h["tickerSlotBox"]["bottom"] <= h["holidayTop"] + 1, json.dumps({"div": h["dividerBox"], "tick": h["tickerSlotBox"], "hol": h["holidayTop"]}))
            check("ko pc: ticker is NOT inside hero section", h["tickerInHero"] is False, str(h["tickerInHero"]))
            check("ko pc: DOM order divider → ticker → holiday", h["domDividerBeforeTicker"] and h["domTickerBeforeHoliday"] and h["domDividerBeforeHoliday"], json.dumps({"dt": h["domDividerBeforeTicker"], "th": h["domTickerBeforeHoliday"]}))
            check("ko pc: holiday default rows (3) kept", h["holidayRows"] == 3, str(h["holidayRows"]))
            check("ko pc: PTO golden break section kept", h["ptoExists"] is True, str(h["ptoExists"]))
            check("ko pc: bottom 몇 월에 떠나세요? section gone (0)", h["monthSectionCount"] == 0 and h["bodyHasMonthQuestion"] is False, json.dumps({"sec": h["monthSectionCount"], "q": h["bodyHasMonthQuestion"]}, ensure_ascii=False))
            check("ko pc: footer #F2F4F6 + no NASA POWER", h["footerBg"] == "rgb(242, 244, 246)" and h["footerHasNasa"] is False, f'{h["footerBg"]} nasa={h["footerHasNasa"]}')
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-1-pc-1280-hero.png"))
            page.screenshot(path=str(OUT / "ko-v9-1-pc-1280-full.png"), full_page=True)
            ctx.close()

            # ticker slot exists even when the trender is empty (no mock, local DB empty)
            ctx0 = new_ctx()
            page0, errs0, _ = open_page(ctx0, "/ko", ticker=False)
            h0 = page0.evaluate(HOME_JS)
            report["ko_pc_home_noticker"] = {"tickerSlotBox": h0["tickerSlotBox"], "tickerText": h0["tickerText"]}
            check("ko pc: ticker DOM slot kept when trender is empty", h0["tickerSlotBox"] is not None and h0["tickerText"] is None, json.dumps(h0["tickerSlotBox"]))
            ctx0.close()

            # ============================================================ KO PC: origin sheet from the capsule's left segment
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator("[data-capsule-origin]").click()
            page.wait_for_selector('[role="dialog"]', timeout=3000)
            dlg = page.locator('[role="dialog"]').first
            dlg_label = dlg.get_attribute("aria-label")
            origin_pick = dlg.locator("button").count()
            expanded = page.locator("[data-capsule-origin]").get_attribute("aria-expanded")
            report["ko_pc_origin_sheet"] = {"label": dlg_label, "buttons": origin_pick, "expanded": expanded}
            check("capsule `서울 ⌄` opens the origin sheet", bool(dlg_label) and origin_pick > 5 and expanded == "true", f'{dlg_label} buttons={origin_pick} expanded={expanded}')
            # pick 부산 → the left segment shows 부산 and the sheet closes
            busan = dlg.locator("button", has_text="부산").first
            if busan.count() == 0:
                dlg.locator("input").first.fill("부산")
                page.wait_for_timeout(300)
                dlg.locator("button", has_text="부산").first.click()
            else:
                busan.click()
            page.wait_for_timeout(400)
            hb = page.evaluate(HOME_JS)
            origin_after = hb["origin"]
            report["ko_pc_origin_pick"] = {"origin": origin_after, "expanded": hb["originExpanded"], "dialogs": page.locator('[role="dialog"]').count()}
            check("origin sheet pick updates the capsule left segment (부산)", origin_after == "부산" and hb["originExpanded"] == "false", json.dumps({"o": origin_after, "e": hb["originExpanded"]}, ensure_ascii=False))
            # the home header no longer carries a search icon (v9.1); subpage headers keep theirs
            home_search = page.locator('header button[aria-label="도시 검색"]').count()
            page.goto(BASE + "/ko/city/tokyo/w/42", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); }")
            city_search = page.locator('header button[aria-label="도시 검색"]').count()
            page.goto(BASE + "/ko/compare/bangkok-vs-bali-seminyak/w6", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); }")
            cmp_search = page.locator('header button[aria-label="도시 검색"]').count()
            report["subpage_header_search"] = {"home": home_search, "city_tokyo_w42": city_search, "compare": cmp_search}
            check("home header: no 도시 검색 button after origin pick", home_search == 0, str(home_search))
            check("city detail header keeps 도시 검색 button (1)", city_search == 1, str(city_search))
            # compare never passed onSearch (SiteHeader renders the passive spacer), same as main f72dd03
            check("compare header unchanged: no search icon (as before)", cmp_search == 0, str(cmp_search))
            ctx.close()

            # ============================================================ KO PC: 2월 chip only -> contrast opens immediately
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-month-chip="2"]').click()
            # read with no extra wait: the panel must already be there (0 ms, no button)
            h = page.evaluate(HOME_JS)
            c = h["contrast"] or {}
            report["ko_pc_feb_open"] = {"home": {"contrast": c, "monthActive": h["monthActive"], "verdict": h["verdict"], "monthChipsBox": h["monthChipsBox"], "dividerBox": h["dividerBox"]}, "errs": app_errs(errs)}
            check("2월 chip: contrast opens at once (no wait)", h["contrast"] is not None and c.get("month") == "2", json.dumps(c, ensure_ascii=False)[:200])
            check("2월 chip: active chip = 2월", h["monthActive"] == ["2월"], str(h["monthActive"]))
            check("2월 chip: good column = ✓ 지금 가기 좋아요 · 3곳", c.get("goodTitle") == "✓ 지금 가기 좋아요" and len(c.get("goodRows") or []) == 3, json.dumps(c.get("goodTitle"), ensure_ascii=False) + " rows=" + str(len(c.get("goodRows") or [])))
            check("2월 chip: warn column = ⚠ 이 달은 비가 잦아요 · 최대 3곳", c.get("warnTitle") == "⚠ 이 달은 비가 잦아요" and 1 <= len(c.get("warnRows") or []) <= 3, json.dumps({"t": c.get("warnTitle"), "n": len(c.get("warnRows") or [])}, ensure_ascii=False))
            check("2월 chip: contrast sits right under the chips", 0 <= c.get("box", {}).get("top", 1e9) - h["monthChipsBox"]["bottom"] <= 20, f'{c.get("box")} chips={h["monthChipsBox"]}')
            check("2월 chip: PC contrast is side by side (good left of warn)", c.get("warnBox", {}).get("left", 0) > c.get("goodBox", {}).get("left", 0) and abs(c.get("warnBox", {}).get("top", 0) - c.get("goodBox", {}).get("top", 0)) < 2, json.dumps({"g": c.get("goodBox"), "w": c.get("warnBox")}))
            check("2월 chip: no verdict while no city picked", h["verdict"] is None, str(h["verdict"]))
            rows_txt = " || ".join(r["text"] for r in (c.get("goodRows") or []))
            warn_txt = " || ".join(r["text"] for r in (c.get("warnRows") or []))
            check("2월 chip: good rows carry 비 X일 · 낮 Y° + 맑음", "비 " in rows_txt and "낮 " in rows_txt and "맑음" in rows_txt, rows_txt[:200])
            check("2월 chip: warn rows carry 대신 N월 →", "대신" in warn_txt and "→" in warn_txt, warn_txt[:200])
            check("2월 chip: no app errors / overflow / <12px", not app_errs(errs) and page.evaluate(MEASURE)["docW"] == page.evaluate(MEASURE)["W"] and len(page.evaluate(MEASURE)["small"]) == 0, str(app_errs(errs)[:2]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-1-pc-1280-feb-open.png"))
            # same chip again → closes back to 전체
            page.locator('[data-month-chip="2"]').click()
            h_closed = page.evaluate(HOME_JS)
            check("2월 chip again: contrast closes, chip returns to 전체", h_closed["contrast"] is None and h_closed["monthActive"] == ["전체"], json.dumps({"c": h_closed["contrast"] is not None, "a": h_closed["monthActive"]}, ensure_ascii=False))
            # 2월 → 전체 chip also closes
            page.locator('[data-month-chip="2"]').click()
            page.locator('[data-month-chip="all"]').click()
            h_all = page.evaluate(HOME_JS)
            check("전체 chip: clears the month (contrast closed)", h_all["contrast"] is None and h_all["monthActive"] == ["전체"], json.dumps(h_all["monthActive"], ensure_ascii=False))
            ctx.close()

            # ============================================================ KO PC: 2월 + 발리 스미냑 (typed in the capsule) -> rainy verdict
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-month-chip="2"]').click()
            page.wait_for_selector("[data-month-contrast]", timeout=2000)
            page.locator("[data-capsule-input]").fill("발리 스미냑")
            page.wait_for_selector('[data-capsule-result="bali-seminyak"]', timeout=2000)
            clear_present = page.evaluate("() => { const c = document.querySelector('[data-hero-capsule]'); return !!c.querySelector('button[aria-label=\"지우기\"]'); }")
            page.locator('[data-capsule-result="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            h = page.evaluate(HOME_JS)
            report["ko_pc_rainy"] = {"home": {"verdict": h["verdict"], "contrast": h["contrast"] is not None, "clearBtn": h["clearBtn"]}, "errs": app_errs(errs), "net4xx5xx": net[:6]}
            v = h["verdict"] or {}
            check("2월+발리 스미냑: rainy verdict shown", v.get("kind") == "rainy" and v.get("slug") == "bali-seminyak" and v.get("month") == "2", json.dumps(v, ensure_ascii=False))
            check("2월+발리 스미냑: amber tint #FFFBEB", v.get("bg") == "rgb(255, 251, 235)", str(v.get("bg")))
            check("2월+발리 스미냑: 대신 N월 추천 hint", "대신" in (v.get("link") or "") and "추천" in (v.get("link") or ""), str(v.get("link")))
            check("2월+발리 스미냑: 상세 보기 link", (v.get("detail") or "").startswith("상세 보기"), str(v.get("detail")))
            check("2월+발리 스미냑: verdict replaces the contrast under the chips", h["contrast"] is None and 0 <= v.get("box", {}).get("top", 1e9) - h["monthChipsBox"]["bottom"] <= 20, f'verdict={v.get("box")} chips={h["monthChipsBox"]}')
            check("2월+발리 스미냑: search field shows the city name", page.locator("[data-capsule-input]").input_value() == "발리 스미냑", page.locator("[data-capsule-input]").input_value())
            check("2월+발리 스미냑: clear × appears (the only capsule action button)", clear_present and h["clearBtn"] is not None and h["clearBtn"]["box"]["right"] <= h["capBarBox"]["right"], json.dumps(h["clearBtn"]))
            check("2월+발리 스미냑: active chip 2월", h["monthActive"] == ["2월"], str(h["monthActive"]))
            check("2월+발리 스미냑: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-1-pc-1280-verdict-rainy.png"))
            # 다시 고르기 resets both the verdict and the capsule text + chip → 전체
            page.locator("[data-verdict-reset]").click()
            page.wait_for_timeout(200)
            h_reset = page.evaluate(HOME_JS)
            input_val = page.locator("[data-capsule-input]").input_value()
            check("다시 고르기: verdict gone, chip 전체, capsule cleared", h_reset["verdict"] is None and h_reset["contrast"] is None and h_reset["monthActive"] == ["전체"] and input_val == "", f'v={h_reset["verdict"]} a={h_reset["monthActive"]} input={input_val!r}')
            ctx.close()

            # ============================================================ KO PC: 2월 + 나이로비 via input dropdown -> no error (guard f0d1ae1)
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-month-chip="2"]').click()
            page.locator("[data-capsule-input]").fill("나이로비")
            page.wait_for_timeout(200)
            res = page.locator("[data-capsule-result]").count()
            page.locator('[data-capsule-result="nairobi"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            h = page.evaluate(HOME_JS)
            report["ko_pc_nairobi"] = {"verdict": h["verdict"], "errs": app_errs(errs), "candidates": res}
            v = h["verdict"] or {}
            check("2월+나이로비: dropdown click shows verdict, no error", v.get("slug") == "nairobi" and v.get("month") == "2" and not app_errs(errs), json.dumps(v, ensure_ascii=False)[:200])
            ctx.close()

            # ============================================================ KO PC: city only (전체) -> input dropdown pick navigates at once
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator("[data-capsule-input]").fill("도쿄")
            page.wait_for_timeout(200)
            page.locator('[data-capsule-result="tokyo"]').click()
            page.wait_for_url("**/ko/city/tokyo?from=seoul", timeout=6000)
            report["ko_pc_city_only_nav"] = {"url": page.url}
            check("어디만 (전체): input dropdown pick navigates to /ko/city/tokyo?from=seoul", "/ko/city/tokyo?from=seoul" in page.url, page.url)
            ctx.close()

            # ============================================================ KO mobile 360
            ctx = new_ctx(width=360, height=800, dsf=2)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["ko_mobile_home"] = {"measure": m, "home": h, "errs": app_errs(errs)}
            check("ko 360: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("ko 360: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("ko 360: no app console errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("ko 360: home header search icon removed (0 buttons)", h["headerSearchCount"] == 0 and h["headerButtonCount"] == 0, json.dumps({k: h[k] for k in ["headerSearchCount", "headerButtonCount"]}))
            check("ko 360: capsule is ONE line (h<=60, flex, origin & input same row)", h["capRadius"] == "9999px" and h["capDisplay"] == "flex" and h["capBarBox"]["height"] <= 60 and abs((h["originY"] or 0) - (h["inputY"] or 0)) <= 1.5 and h["capInputs"] == 1, json.dumps({"h": h["capBarBox"]["height"], "oy": h["originY"], "iy": h["inputY"], "inputs": h["capInputs"]}))
            check("ko 360: origin segment fixed 74–80px", 74 <= h["originBox"]["width"] <= 80, str(h["originBox"]["width"]))
            check("ko 360: origin = `서울` in capsule, not truncated", h["origin"] == "서울" and h["originNameScrollW"] <= h["originNameClientW"] + 1, json.dumps({"o": h["origin"], "sw": h["originNameScrollW"], "cw": h["originNameClientW"]}, ensure_ascii=False))
            check("ko 360: divider hairline between origin and input", h["divBox"] is not None and abs(h["divBox"]["width"] - 1) <= 0.6 and 14 <= h["divBox"]["height"] <= 26 and h["capDividerBetween"], json.dumps(h["divBox"]))
            check("ko 360: 확인 buttons on page = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("ko 360: quick pills removed + old origin row removed", h["quickChipCount"] == 0 and h["quickWrapExists"] is False and h["bodyHasOldOrigin"] is False and h["originTriggers"] == 1, json.dumps({"q": h["quickChipCount"], "o": h["bodyHasOldOrigin"], "tr": h["originTriggers"]}))
            check("ko 360: month chips = 전체 + 12 months, scrollable 1 line", h["monthChips"] == ["전체"] + [f"{i}월" for i in range(1, 13)] and h["monthChipsScrollbar"] == "none" and h["monthChipsScrollW"] > h["monthChipsClientW"], f'{len(h["monthChips"])} wrap={h["monthChipsScrollW"]}/{h["monthChipsClientW"]}')
            check("ko 360: ticker under divider, above holiday (DOM)", h["domDividerBeforeTicker"] and h["domTickerBeforeHoliday"] and h["tickerInHero"] is False and 0 <= h["tickerSlotBox"]["top"] - h["dividerBox"]["bottom"] <= 24 and h["tickerSlotBox"]["bottom"] <= h["holidayTop"] + 1, json.dumps({"div": h["dividerBox"], "tick": h["tickerSlotBox"], "hol": h["holidayTop"]}))
            check("ko 360: ticker mock visible in slot", bool(h["tickerText"]) and "방콕" in (h["tickerText"] or ""), str(h["tickerText"]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-1-mobile-360-top.png"))
            # 2월 chip → contrast opens, stacked (good above warn)
            page.locator('[data-month-chip="2"]').click()
            h2 = page.evaluate(HOME_JS)
            m2 = page.evaluate(MEASURE)
            c2 = h2["contrast"] or {}
            check("ko 360 2월: contrast opens immediately", h2["contrast"] is not None and c2.get("month") == "2" and len(c2.get("goodRows") or []) == 3, json.dumps({"m": c2.get("month"), "n": len(c2.get("goodRows") or [])}, ensure_ascii=False))
            check("ko 360 2월: mobile stacks the columns (good above warn)", c2.get("warnBox", {}).get("top", 0) >= c2.get("goodBox", {}).get("bottom", 0) - 1, json.dumps({"g": c2.get("goodBox"), "w": c2.get("warnBox")}))
            check("ko 360 2월: no overflow / <12px / errors", m2["docW"] == m2["W"] and len(m2["small"]) == 0 and not app_errs(errs), json.dumps({"docW": m2["docW"], "small": m2["small"]}, ensure_ascii=False))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-1-mobile-360-feb-open.png"))
            # 2월 + 방콕 (typed in the capsule) → good (mint) verdict
            page.locator("[data-capsule-input]").fill("방콕")
            page.wait_for_selector('[data-capsule-result="bangkok"]', timeout=2000)
            page.locator('[data-capsule-result="bangkok"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            hv = page.evaluate(HOME_JS)
            v = hv["verdict"] or {}
            m3 = page.evaluate(MEASURE)
            check("ko 360 2월+방콕: good verdict (mint #ECFDF3)", v.get("kind") == "good" and v.get("bg") == "rgb(236, 253, 243)" and v.get("month") == "2", json.dumps(v, ensure_ascii=False)[:200])
            check("ko 360 verdict: no overflow / <12px", m3["docW"] == m3["W"] and len(m3["small"]) == 0, json.dumps({"docW": m3["docW"], "small": m3["small"]}, ensure_ascii=False))
            ctx.close()

            # ============================================================ EN PC home
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["en_pc_home"] = {"measure": m, "home": h, "errs": app_errs(errs)}
            check("en pc: no overflow / <12px / errors", m["docW"] == m["W"] and len(m["small"]) == 0 and not app_errs(errs), json.dumps({"docW": m["docW"], "small": m["small"], "errs": app_errs(errs)[:2]}, ensure_ascii=False))
            check("en pc: home header search icon removed (0 buttons)", h["headerSearchCount"] == 0 and h["headerButtonCount"] == 0 and h["headerSvgCount"] == 1, json.dumps({k: h[k] for k in ["headerSearchCount", "headerButtonCount", "headerSvgCount"]}))
            check("en pc: title lines kept", "Skip the rainy weeks." in (h["h1"] or "") and "Travel when it\u2019s clearest." in (h["h1"] or ""), str(h["h1"]))
            check("en pc: sub kept", h["sub"] == "10 years of weather data, one clear answer", str(h["sub"]))
            check("en pc: capsule ONE line with origin `New York` (~24%)", h["capRadius"] == "9999px" and h["capDisplay"] == "flex" and h["capBarBox"]["height"] <= 64 and h["origin"] == "New York" and h["originRatio"] is not None and 0.22 <= h["originRatio"] <= 0.26 and abs((h["originY"] or 0) - (h["inputY"] or 0)) <= 1.5, json.dumps({"o": h["origin"], "r": h["originRatio"], "h": h["capBarBox"]["height"], "oy": h["originY"], "iy": h["inputY"]}))
            check("en pc: placeholder Where to? + one input", h["placeholder"] == "Where to?" and h["capInputs"] == 1, f'{h["placeholder"]} {h["capInputs"]}')
            check("en pc: Go/확인 buttons = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("en pc: quick pills removed (0 in DOM)", h["quickChipCount"] == 0 and h["quickWrapExists"] is False, str(h["quickChipCount"]))
            check("en pc: month chips = All + Jan..Dec", h["monthChips"] == ["All", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] and h["monthActive"] == ["All"], str(h["monthChips"]))
            check("en pc: divider", h["divider"] == "Still deciding where to go?", str(h["divider"]))
            check("en pc: ticker under divider, above holiday (DOM)", h["domDividerBeforeTicker"] and h["domTickerBeforeHoliday"] and h["tickerInHero"] is False and 0 <= h["tickerSlotBox"]["top"] - h["dividerBox"]["bottom"] <= 24 and h["tickerSlotBox"]["bottom"] <= h["holidayTop"] + 1, json.dumps({"div": h["dividerBox"], "tick": h["tickerSlotBox"], "hol": h["holidayTop"]}))
            check("en pc: bottom month section gone", h["monthSectionCount"] == 0 and h["bodyHasMonthQuestion"] is False, json.dumps({"sec": h["monthSectionCount"], "q": h["bodyHasMonthQuestion"]}))
            check("en pc: footer #F2F4F6 + no NASA POWER", h["footerBg"] == "rgb(242, 244, 246)" and h["footerHasNasa"] is False, f'{h["footerBg"]} nasa={h["footerHasNasa"]}')
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "en-v9-1-pc-1280-hero.png"))
            # EN Feb chip opens the EN contrast; Feb + Bali (typed) → rainy copy
            page.locator('[data-month-chip="2"]').click()
            hf = page.evaluate(HOME_JS)
            cf = hf["contrast"] or {}
            check("en Feb chip: EN contrast (Good to go | Rainier this month)", cf.get("goodTitle") == "✓ Good to go" and (cf.get("warnTitle") or "").startswith("⚠") and len(cf.get("goodRows") or []) == 3, json.dumps({"g": cf.get("goodTitle"), "w": cf.get("warnTitle"), "n": len(cf.get("goodRows") or [])}, ensure_ascii=False))
            page.locator("[data-capsule-input]").fill("Bali")
            page.wait_for_timeout(200)
            page.locator('[data-capsule-result="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            hv = page.evaluate(HOME_JS)
            check("en Feb+Bali: rainy verdict 'Try … instead'", (hv["verdict"] or {}).get("kind") == "rainy" and "Try" in ((hv["verdict"] or {}).get("link") or ""), json.dumps(hv["verdict"], ensure_ascii=False)[:200])
            ctx.close()

            # ============================================================ EN mobile 360: the origin name must not clip
            ctx = new_ctx(width=360, height=800, dsf=2, locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["en_mobile_home"] = {"measure": m, "home": {k: h[k] for k in ["origin", "originBox", "originNameScrollW", "originNameClientW", "capBarBox", "divBox", "inputBox"]}}
            check("en 360: no overflow / <12px / errors", m["docW"] == m["W"] and len(m["small"]) == 0 and not app_errs(errs), json.dumps({"docW": m["docW"], "small": m["small"]}, ensure_ascii=False))
            check("en 360: `New York` fits the 74–80px origin segment without clipping", 74 <= h["originBox"]["width"] <= 80 and h["origin"] == "New York" and h["originNameScrollW"] <= h["originNameClientW"] + 1, json.dumps({"w": h["originBox"]["width"], "o": h["origin"], "sw": h["originNameScrollW"], "cw": h["originNameClientW"]}, ensure_ascii=False))
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    # height vs v9 (same day, same holiday data)
    v9 = {}
    if V9_REPORT.exists():
        try:
            r9 = json.loads(V9_REPORT.read_text())
            v9 = {
                "ko_pc": r9["ko_pc_home"]["measure"]["docH"],
                "ko_mobile": r9["ko_mobile_home"]["measure"]["docH"],
                "en_pc": r9["en_pc_home"]["measure"]["docH"],
            }
        except Exception:
            v9 = {}
    v91 = {
        "ko_pc": report["ko_pc_home"]["measure"]["docH"],
        "ko_mobile": report["ko_mobile_home"]["measure"]["docH"],
        "en_pc": report["en_pc_home"]["measure"]["docH"],
    }
    report["height"] = {
        "v9": v9,
        "v9_1": v91,
        "saved_px": {k: (v9[k] - v91[k]) if k in v9 else None for k in v91},
    }

    passed = sum(1 for _, ok, _ in checks if ok)
    report["checks"] = [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]
    report["summary"] = {"passed": passed, "total": len(checks)}
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f"\n{passed}/{len(checks)} checks passed · report -> {OUT / 'report.json'}")
    print("height v9 -> v9.1:", json.dumps(report["height"], ensure_ascii=False))
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(main())
