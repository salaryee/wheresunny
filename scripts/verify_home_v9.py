#!/usr/bin/env python3
"""Playwright verification for WhereSunny home v9 `instant` (2026-12-24):

  hero — Sunlit Sky band kept (sky tint + top-right glow), ONE white search field
         (`🔍 어디로 떠나세요?` / `Where to?`) with NO `언제 (선택)` dropdown and NO
         `확인 →` button, one horizontal line of month chips (`전체` · `1월` … `12월`,
         overflow-x auto + hidden scrollbar), quick chips + `출발: 서울 ⌄`, popular
         ticker slot (`/api/trending` mocked), divider, holiday + PTO sections only
         (no bottom `몇 월에 떠나세요?`).
  behaviour —
         · month chip only (`2월`)      → two-column contrast opens right under the chips
                                           (3 good picks | up to 3 rainy traps), 0 ms;
         · same chip again / `전체`     → contrast closes;
         · month chip + city (quick or dropdown) → 1-second verdict (amber/mint) right
                                           under the chips, no `확인`;
         · city only (`전체`)           → navigates straight to /city/{slug}?from=
  checks — console/page errors 0, horizontal overflow 0, text under 12px 0, `확인` 0,
           bottom month section 0, 2월+나이로비 error 0, ticker mock in slot, footer
           #F2F4F6 with no NASA POWER text.
  height — doc scrollHeight compared with the v8 report (downloads/wheresunny-global-v8).

Screenshots -> downloads/wheresunny-v9/
Usage: python3 scripts/verify_home_v9.py [--port 3142]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-v9")
OUT.mkdir(parents=True, exist_ok=True)
V8_REPORT = pathlib.Path("/workspace/downloads/wheresunny-global-v8/report.json")
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3142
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
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: +(r.top + scrollY).toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1), left: +r.left.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) }; };
  const sky = document.querySelector('[data-hero-sky]');
  const glow = sky ? sky.querySelector('div[aria-hidden]') : null;
  const cap = document.querySelector('[data-hero-capsule]');
  const bar = document.querySelector('[data-capsule-bar]');
  const input = document.querySelector('[data-capsule-input]');
  const when = document.querySelector('[data-when-trigger]');
  const go = document.querySelector('[data-capsule-go]');
  const chipsWrap = document.querySelector('[data-month-chips]');
  const chipEls = Array.from(document.querySelectorAll('[data-month-chip]'));
  const quick = Array.from(document.querySelectorAll('[data-quick-chip]')).map((b) => b.textContent.trim());
  const origin = document.querySelector('[data-origin-trigger]');
  const divider = document.querySelector('[data-hero-divider]');
  const tickerSlot = document.querySelector('[data-hero-ticker]');
  const ticker = tickerSlot ? tickerSlot.querySelector('[role="group"]') : null;
  const h1 = document.querySelector('h1');
  const footer = document.querySelector('footer');
  const holiday = document.querySelector('[data-section="holiday"]');
  const pto = document.querySelector('[data-section="pto"]');
  const verdict = document.querySelector('[data-hero-verdict]');
  const vs = verdict ? getComputedStyle(verdict) : null;
  const contrast = document.querySelector('[data-month-contrast]');
  const goodRows = contrast ? Array.from(contrast.querySelectorAll('[data-month-col="good"] li[data-slug]')) : [];
  const warnRows = contrast ? Array.from(contrast.querySelectorAll('[data-month-col="warn"] li[data-slug]')) : [];
  const allBtns = Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim());
  const cw = chipsWrap;
  const confirmBtns = allBtns.filter((t) => t && (t.startsWith('확인') || t === 'Go' || t.startsWith('Go '))).length;
  return {
    skyBg: sky ? getComputedStyle(sky).backgroundImage : null,
    glowBg: glow ? getComputedStyle(glow).backgroundImage : null,
    skyBox: box(sky),
    capBox: box(cap),
    capRadius: bar ? getComputedStyle(bar).borderRadius : null,
    capInputs: cap ? cap.querySelectorAll('input').length : 0,
    capButtons: cap ? cap.querySelectorAll('button').length : 0,
    placeholder: input ? input.placeholder : null,
    hasWhen: !!when,
    hasGo: !!go,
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
    quickChips: quick,
    quickBox: box(document.querySelector('[data-quick-chips]')),
    origin: origin ? origin.textContent.trim() : null,
    originBox: box(origin),
    divider: divider ? divider.textContent.trim() : null,
    dividerBox: box(divider),
    tickerSlotBox: box(tickerSlot),
    tickerText: ticker ? ticker.textContent.trim().slice(0, 80) : null,
    h1: h1 ? h1.innerText : null,
    sub: h1 && h1.nextElementSibling ? h1.nextElementSibling.textContent.trim() : null,
    footerBg: footer ? getComputedStyle(footer).backgroundColor : null,
    footerHasNasa: footer ? /NASA POWER/.test(footer.textContent) : null,
    holidayTop: holiday ? +(holiday.getBoundingClientRect().top + scrollY).toFixed(1) : null,
    holidayRows: document.querySelectorAll('[data-holiday-row]').length,
    ptoExists: !!pto,
    monthSectionCount: document.querySelectorAll('[data-section="month"]').length,
    bodyHasMonthQuestion: document.body.innerText.includes('몇 월에 떠나세요') || document.body.innerText.includes('Which month are you traveling?'),
    monthTriggerCount: document.querySelectorAll('[data-month-trigger],[data-duration-trigger],[data-month-sentence]').length,
    summaryCount: document.querySelectorAll('[data-month-summary]').length,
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
    log = open("/workspace/tmp/ws-verify-v9-server.log", "w")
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
            check("ko pc: top-right sun glow kept", "radial-gradient" in (h["glowBg"] or "") and "254, 243, 199" in (h["glowBg"] or ""), str(h["glowBg"]))
            check("ko pc: hero copy kept", "비 오는 주간 피해," in (h["h1"] or "") and "가장 맑을 때 떠나요." in (h["h1"] or ""), str(h["h1"]))
            check("ko pc: sub kept", h["sub"] == "지난 10년 날씨로 고른 여행 최적기", str(h["sub"]))
            check("ko pc: ONE search field (placeholder)", h["placeholder"] == "어디로 떠나세요?" and h["capInputs"] == 1, f'{h["placeholder"]} inputs={h["capInputs"]}')
            check("ko pc: no 언제 dropdown", h["hasWhen"] is False, str(h["hasWhen"]))
            check("ko pc: no 확인/Go button near capsule", h["hasGo"] is False and h["capButtons"] == 0, f'hasGo={h["hasGo"]} capButtons={h["capButtons"]}')
            check("ko pc: 확인 buttons on page = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("ko pc: capsule is one rounded-full white pill", h["capRadius"] == "9999px" and h["capBox"]["height"] <= 64, f'{h["capRadius"]} h={h["capBox"]}')
            check("ko pc: month chips = 전체 + 1월..12월", h["monthChips"] == ["전체"] + [f"{i}월" for i in range(1, 13)], str(h["monthChips"]))
            check("ko pc: default chip = 전체 (no month picked)", h["monthActive"] == ["전체"], str(h["monthActive"]))
            check("ko pc: no answer panel on 전체", h["contrast"] is None and h["verdict"] is None, json.dumps({"c": h["contrast"], "v": h["verdict"]}, ensure_ascii=False))
            check("ko pc: month chips overflow-x auto + hidden scrollbar", h["monthChipsOverflowX"] == "auto" and h["monthChipsScrollbar"] == "none", f'{h["monthChipsOverflowX"]} {h["monthChipsScrollbar"]}')
            check("ko pc: month chips fit one line (all 13 visible, no scroll at 1280)", h["monthChipsScrollW"] <= h["monthChipsClientW"] + 1, f'{h["monthChipsScrollW"]} vs {h["monthChipsClientW"]}')
            check("ko pc: month chips sit right under the search field", 0 <= h["monthChipsBox"]["top"] - h["capBox"]["bottom"] <= 20, f'{h["monthChipsBox"]} cap={h["capBox"]}')
            check("ko pc: quick chips = 방콕·다낭·발리 스미냑·도쿄", h["quickChips"] == ["방콕", "다낭", "발리 스미냑", "도쿄"], str(h["quickChips"]))
            check("ko pc: origin button under chips", h["origin"] == "출발: 서울" and h["originBox"]["top"] >= h["quickBox"]["bottom"] - 1, f'{h["origin"]} {h["originBox"]}')
            check("ko pc: divider label kept", h["divider"] == "아직 갈 곳을 못 정하셨나요?", str(h["divider"]))
            check("ko pc: ticker mock visible in slot", bool(h["tickerText"]) and "인기" in (h["tickerText"] or "") and "방콕" in (h["tickerText"] or ""), str(h["tickerText"]))
            check("ko pc: ticker sits under origin, above divider", h["tickerSlotBox"]["top"] >= h["originBox"]["bottom"] - 1 and h["tickerSlotBox"]["bottom"] <= h["dividerBox"]["top"] + 1, f'{h["tickerSlotBox"]} origin={h["originBox"]} divider={h["dividerBox"]}')
            check("ko pc: divider above holiday section", h["dividerBox"]["bottom"] <= h["holidayTop"] + 1, f'{h["dividerBox"]} holiday={h["holidayTop"]}')
            check("ko pc: holiday default rows (3) kept", h["holidayRows"] == 3, str(h["holidayRows"]))
            check("ko pc: PTO golden break section kept", h["ptoExists"] is True, str(h["ptoExists"]))
            check("ko pc: bottom 몇 월에 떠나세요? section gone (0)", h["monthSectionCount"] == 0 and h["bodyHasMonthQuestion"] is False and h["monthTriggerCount"] == 0 and h["summaryCount"] == 0, json.dumps({"sec": h["monthSectionCount"], "q": h["bodyHasMonthQuestion"], "trig": h["monthTriggerCount"], "sum": h["summaryCount"]}, ensure_ascii=False))
            check("ko pc: footer #F2F4F6 + no NASA POWER", h["footerBg"] == "rgb(242, 244, 246)" and h["footerHasNasa"] is False, f'{h["footerBg"]} nasa={h["footerHasNasa"]}')
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-pc-1280-hero.png"))
            page.screenshot(path=str(OUT / "ko-v9-pc-1280-full.png"), full_page=True)
            ctx.close()

            # ticker slot exists even when the trender is empty (no mock, local DB empty)
            ctx0 = new_ctx()
            page0, errs0, _ = open_page(ctx0, "/ko", ticker=False)
            h0 = page0.evaluate(HOME_JS)
            report["ko_pc_home_noticker"] = {"tickerSlotBox": h0["tickerSlotBox"], "tickerText": h0["tickerText"]}
            check("ko pc: ticker DOM slot kept when trender is empty", h0["tickerSlotBox"] is not None and h0["tickerText"] is None, json.dumps(h0["tickerSlotBox"]))
            ctx0.close()

            # ============================================================ KO PC: 2월 chip only -> contrast opens immediately
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-month-chip="2"]').click()
            # read with no extra wait: the panel must already be there (0 ms, no button)
            h = page.evaluate(HOME_JS)
            c = h["contrast"] or {}
            report["ko_pc_feb_open"] = {"home": {"contrast": c, "monthActive": h["monthActive"], "verdict": h["verdict"], "monthChipsBox": h["monthChipsBox"], "quickBox": h["quickBox"]}, "errs": app_errs(errs)}
            check("2월 chip: contrast opens at once (no wait)", h["contrast"] is not None and c.get("month") == "2", json.dumps(c, ensure_ascii=False)[:200])
            check("2월 chip: active chip = 2월", h["monthActive"] == ["2월"], str(h["monthActive"]))
            check("2월 chip: good column = ✓ 지금 가기 좋아요 · 3곳", c.get("goodTitle") == "✓ 지금 가기 좋아요" and len(c.get("goodRows") or []) == 3, json.dumps(c.get("goodTitle"), ensure_ascii=False) + " rows=" + str(len(c.get("goodRows") or [])))
            check("2월 chip: warn column = ⚠ 이 달은 비가 잦아요 · 최대 3곳", c.get("warnTitle") == "⚠ 이 달은 비가 잦아요" and 1 <= len(c.get("warnRows") or []) <= 3, json.dumps({"t": c.get("warnTitle"), "n": len(c.get("warnRows") or [])}, ensure_ascii=False))
            check("2월 chip: contrast sits right under the chips", 0 <= c.get("box", {}).get("top", 1e9) - h["monthChipsBox"]["bottom"] <= 20, f'{c.get("box")} chips={h["monthChipsBox"]}')
            check("2월 chip: quick chips stay below the contrast", h["quickBox"]["top"] >= c.get("box", {}).get("bottom", 0) - 1, f'{h["quickBox"]} contrast={c.get("box")}')
            check("2월 chip: PC contrast is side by side (good left of warn)", c.get("warnBox", {}).get("left", 0) > c.get("goodBox", {}).get("left", 0) and abs(c.get("warnBox", {}).get("top", 0) - c.get("goodBox", {}).get("top", 0)) < 2, json.dumps({"g": c.get("goodBox"), "w": c.get("warnBox")}))
            check("2월 chip: no verdict while no city picked", h["verdict"] is None, str(h["verdict"]))
            rows_txt = " || ".join(r["text"] for r in (c.get("goodRows") or []))
            warn_txt = " || ".join(r["text"] for r in (c.get("warnRows") or []))
            check("2월 chip: good rows carry 비 X일 · 낮 Y° + 맑음", "비 " in rows_txt and "낮 " in rows_txt and "맑음" in rows_txt, rows_txt[:200])
            check("2월 chip: warn rows carry 대신 N월 →", "대신" in warn_txt and "→" in warn_txt, warn_txt[:200])
            check("2월 chip: no app errors / overflow / <12px", not app_errs(errs) and page.evaluate(MEASURE)["docW"] == page.evaluate(MEASURE)["W"] and len(page.evaluate(MEASURE)["small"]) == 0, str(app_errs(errs)[:2]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-pc-1280-feb-open.png"))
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

            # ============================================================ KO PC: 2월 + 발리 스미냑 -> rainy verdict (amber) in place
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-month-chip="2"]').click()
            page.wait_for_selector("[data-month-contrast]", timeout=2000)
            page.locator('[data-quick-chip="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            h = page.evaluate(HOME_JS)
            report["ko_pc_rainy"] = {"home": {"verdict": h["verdict"], "contrast": h["contrast"] is not None}, "errs": app_errs(errs), "net4xx5xx": net[:6]}
            v = h["verdict"] or {}
            check("2월+발리 스미냑: rainy verdict shown", v.get("kind") == "rainy" and v.get("slug") == "bali-seminyak" and v.get("month") == "2", json.dumps(v, ensure_ascii=False))
            check("2월+발리 스미냑: amber tint #FFFBEB", v.get("bg") == "rgb(255, 251, 235)", str(v.get("bg")))
            check("2월+발리 스미냑: 대신 N월 추천 hint", "대신" in (v.get("link") or "") and "추천" in (v.get("link") or ""), str(v.get("link")))
            check("2월+발리 스미냑: 상세 보기 link", (v.get("detail") or "").startswith("상세 보기"), str(v.get("detail")))
            check("2월+발리 스미냑: verdict replaces the contrast under the chips", h["contrast"] is None and 0 <= v.get("box", {}).get("top", 1e9) - h["monthChipsBox"]["bottom"] <= 20, f'verdict={v.get("box")} chips={h["monthChipsBox"]}')
            check("2월+발리 스미냑: search field shows the city name", page.locator("[data-capsule-input]").input_value() == "발리 스미냑", page.locator("[data-capsule-input]").input_value())
            check("2월+발리 스미냑: active chip 2월 + active quick chip", h["monthActive"] == ["2월"] and page.locator('[data-quick-chip="bali-seminyak"]').get_attribute("aria-pressed") == "true", str(h["monthActive"]))
            check("2월+발리 스미냑: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-pc-1280-verdict-rainy.png"))
            # 다시 고르기 resets both the verdict and the capsule text + chip → 전체
            page.locator("[data-verdict-reset]").click()
            page.wait_for_timeout(200)
            h_reset = page.evaluate(HOME_JS)
            input_val = page.locator("[data-capsule-input]").input_value()
            check("다시 고르기: verdict gone, chip 전체, capsule cleared", h_reset["verdict"] is None and h_reset["contrast"] is None and h_reset["monthActive"] == ["전체"] and input_val == "", f'v={h_reset["verdict"]} a={h_reset["monthActive"]} input={input_val!r}')
            ctx.close()

            # ============================================================ KO PC: 2월 + 나이로비 via dropdown click -> no error (guard f0d1ae1)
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

            # ============================================================ KO PC: city only (전체) -> dropdown pick navigates at once
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator("[data-capsule-input]").fill("도쿄")
            page.wait_for_timeout(200)
            page.locator('[data-capsule-result="tokyo"]').click()
            page.wait_for_url("**/ko/city/tokyo?from=seoul", timeout=6000)
            report["ko_pc_city_only_nav"] = {"url": page.url}
            check("어디만 (전체): dropdown click navigates to /ko/city/tokyo?from=seoul", "/ko/city/tokyo?from=seoul" in page.url, page.url)
            ctx.close()

            # ============================================================ KO PC: city only via quick chip -> navigates
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator('[data-quick-chip="bangkok"]').click()
            page.wait_for_url("**/ko/city/bangkok?from=seoul", timeout=6000)
            check("전체 + quick chip: navigates straight to /ko/city/bangkok?from=seoul", "/ko/city/bangkok?from=seoul" in page.url, page.url)
            ctx.close()

            # ============================================================ origin button opens the origin sheet; header search still navigates
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator("[data-origin-trigger]").first.click()
            page.wait_for_selector('[role="dialog"]', timeout=3000)
            dlg = page.locator('[role="dialog"]').first
            dlg_label = dlg.get_attribute("aria-label")
            origin_pick = dlg.locator("button").count()
            report["ko_pc_origin_sheet"] = {"label": dlg_label, "buttons": origin_pick}
            check("출발: 서울 button opens the origin sheet", bool(dlg_label) and origin_pick > 5, f'{dlg_label} buttons={origin_pick}')
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            page.locator('header button[aria-label="도시 검색"]').click()
            page.wait_for_timeout(200)
            page.locator('div[role="dialog"] input').first.fill("도쿄")
            page.wait_for_timeout(200)
            page.locator('div[role="dialog"] button[role="option"]').first.click()
            page.wait_for_url("**/ko/city/tokyo**", timeout=6000)
            check("header search overlay: pick navigates to the city", "/ko/city/tokyo" in page.url, page.url)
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
            check("ko 360: same ONE-field pill (rounded-full, 56px)", h["capRadius"] == "9999px" and h["capBox"]["height"] <= 60 and h["capInputs"] == 1 and h["hasWhen"] is False and h["hasGo"] is False, f'{h["capRadius"]} h={h["capBox"]} when={h["hasWhen"]} go={h["hasGo"]}')
            check("ko 360: 확인 buttons on page = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("ko 360: month chips = 전체 + 12 months, scrollable 1 line", h["monthChips"] == ["전체"] + [f"{i}월" for i in range(1, 13)] and h["monthChipsScrollbar"] == "none" and h["monthChipsScrollW"] > h["monthChipsClientW"], f'{len(h["monthChips"])} wrap={h["monthChipsScrollW"]}/{h["monthChipsClientW"]}')
            check("ko 360: bottom month section gone", h["monthSectionCount"] == 0 and h["bodyHasMonthQuestion"] is False, json.dumps({"sec": h["monthSectionCount"], "q": h["bodyHasMonthQuestion"]}, ensure_ascii=False))
            check("ko 360: ticker mock visible in slot", bool(h["tickerText"]) and "방콕" in (h["tickerText"] or ""), str(h["tickerText"]))
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-v9-mobile-360-top.png"))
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
            page.screenshot(path=str(OUT / "ko-v9-mobile-360-feb-open.png"))
            # 2월 + 방콕 → good (mint) verdict
            page.locator('[data-quick-chip="bangkok"]').click()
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
            check("en pc: title lines kept", "Skip the rainy weeks." in (h["h1"] or "") and "Travel when it\u2019s clearest." in (h["h1"] or ""), str(h["h1"]))
            check("en pc: sub kept", h["sub"] == "10 years of weather data, one clear answer", str(h["sub"]))
            check("en pc: ONE field placeholder Where to?", h["placeholder"] == "Where to?" and h["capInputs"] == 1 and h["hasWhen"] is False and h["hasGo"] is False, f'{h["placeholder"]} when={h["hasWhen"]} go={h["hasGo"]}')
            check("en pc: Go/확인 buttons = 0", h["confirmBtns"] == 0, str(h["confirmBtns"]))
            check("en pc: month chips = All + Jan..Dec", h["monthChips"] == ["All", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] and h["monthActive"] == ["All"], str(h["monthChips"]))
            check("en pc: quick chips", h["quickChips"] == ["Bangkok", "Tokyo", "Bali", "Paris"], str(h["quickChips"]))
            check("en pc: origin From: New York", h["origin"] == "From: New York", str(h["origin"]))
            check("en pc: divider", h["divider"] == "Still deciding where to go?", str(h["divider"]))
            check("en pc: bottom month section gone", h["monthSectionCount"] == 0 and h["bodyHasMonthQuestion"] is False, json.dumps({"sec": h["monthSectionCount"], "q": h["bodyHasMonthQuestion"]}))
            check("en pc: footer #F2F4F6 + no NASA POWER", h["footerBg"] == "rgb(242, 244, 246)" and h["footerHasNasa"] is False, f'{h["footerBg"]} nasa={h["footerHasNasa"]}')
            page.mouse.move(2, 2)
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "en-v9-pc-1280-hero.png"))
            # EN Feb chip opens the EN contrast; Feb + Bali → rainy copy
            page.locator('[data-month-chip="2"]').click()
            hf = page.evaluate(HOME_JS)
            cf = hf["contrast"] or {}
            check("en Feb chip: EN contrast (Good to go | Rainier this month)", cf.get("goodTitle") == "✓ Good to go" and (cf.get("warnTitle") or "").startswith("⚠") and len(cf.get("goodRows") or []) == 3, json.dumps({"g": cf.get("goodTitle"), "w": cf.get("warnTitle"), "n": len(cf.get("goodRows") or [])}, ensure_ascii=False))
            page.locator('[data-quick-chip="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=3000)
            hv = page.evaluate(HOME_JS)
            check("en Feb+Bali: rainy verdict 'Try … instead'", (hv["verdict"] or {}).get("kind") == "rainy" and "Try" in ((hv["verdict"] or {}).get("link") or ""), json.dumps(hv["verdict"], ensure_ascii=False)[:200])
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    # height vs v8 (same day, same holiday data)
    v8 = {}
    if V8_REPORT.exists():
        try:
            r8 = json.loads(V8_REPORT.read_text())
            v8 = {
                "ko_pc": r8["ko_pc_home"]["measure"]["docH"],
                "ko_mobile": r8["ko_mobile_home"]["measure"]["docH"],
                "en_pc": r8["en_pc_home"]["measure"]["docH"],
            }
        except Exception:
            v8 = {}
    v9 = {
        "ko_pc": report["ko_pc_home"]["measure"]["docH"],
        "ko_mobile": report["ko_mobile_home"]["measure"]["docH"],
        "en_pc": report["en_pc_home"]["measure"]["docH"],
    }
    report["height"] = {
        "v8": v8,
        "v9": v9,
        "saved_px": {k: (v8[k] - v9[k]) if k in v8 else None for k in v9},
    }

    passed = sum(1 for _, ok, _ in checks if ok)
    report["checks"] = [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]
    report["summary"] = {"passed": passed, "total": len(checks)}
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f"\n{passed}/{len(checks)} checks passed · report -> {OUT / 'report.json'}")
    print("height v8 -> v9:", json.dumps(report["height"], ensure_ascii=False))
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(main())
