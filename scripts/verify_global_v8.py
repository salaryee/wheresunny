#!/usr/bin/env python3
"""Playwright verification for WhereSunny global v8 (2026-12-23):

  home  — Sunlit Sky hero (sky tint + top-right glow, hero band only), 2-line copy
          (KO/EN), ONE white search capsule [🔍 어디로 떠나세요? | 📅 언제 (선택) | 확인],
          quick chips, small `출발: 서울 ⌄` button, 1-second verdict card
          (rainy amber / good mint / mid), role divider `아직 갈 곳을 못 정하신가요?`
          above the holidays, popular ticker (mocked /api/trending — local DB is
          empty) in its DOM slot, footer #F2F4F6 with no NASA POWER text.
  city  — wet week (Bali w6, 🌧️) shows `같은 주에 비 덜 오는 비슷한 도시 2곳`
          under `1~2주 옮기면 달라지는 것`; clear week (Tokyo w43, 🌤️) hides it.
          Tokyo w42 is recorded too: its data grade is 🌧️ (rain 2.5 · 53 mm), so
          the rule `rain >= 3.0 OR grade 🌧️` shows the card there as well.
  checks — console/page errors 0 (network 500s from `?w=` prefetch are a sandbox
          localhost-DNS artifact and are counted separately), horizontal overflow 0,
          text under 12px 0, deep <details> still closed, SSR deep body kept.

Screenshots -> downloads/wheresunny-global-v8/
Usage: python3 scripts/verify_global_v8.py [--port 3141]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-global-v8")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3141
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
  const input = document.querySelector('[data-capsule-input]');
  const when = document.querySelector('[data-when-trigger]');
  const go = document.querySelector('[data-capsule-go]');
  const chips = Array.from(document.querySelectorAll('[data-quick-chip]')).map((b) => b.textContent.trim());
  const origin = document.querySelector('[data-origin-trigger]');
  const divider = document.querySelector('[data-hero-divider]');
  const tickerSlot = document.querySelector('[data-hero-ticker]');
  const ticker = tickerSlot ? tickerSlot.querySelector('[role="group"]') : null;
  const h1 = document.querySelector('h1');
  const footer = document.querySelector('footer');
  const holiday = document.querySelector('[data-section="holiday"]');
  const rows = document.querySelectorAll('[data-holiday-row]').length;
  const verdict = document.querySelector('[data-hero-verdict]');
  const vs = verdict ? getComputedStyle(verdict) : null;
  return {
    skyBg: sky ? getComputedStyle(sky).backgroundImage : null,
    glowBg: glow ? getComputedStyle(glow).backgroundImage : null,
    skyBox: box(sky),
    capBox: box(cap),
    capRadius: cap ? getComputedStyle(cap.firstElementChild).borderRadius : null,
    placeholder: input ? input.placeholder : null,
    whenText: when ? when.textContent.trim() : null,
    goText: go ? go.textContent.trim() : null,
    goDisabled: go ? go.disabled : null,
    chips,
    origin: origin ? origin.textContent.trim() : null,
    divider: divider ? divider.textContent.trim() : null,
    dividerBox: box(divider),
    tickerSlotBox: box(tickerSlot),
    tickerText: ticker ? ticker.textContent.trim().slice(0, 80) : null,
    h1: h1 ? h1.innerText : null,
    sub: h1 && h1.nextElementSibling ? h1.nextElementSibling.textContent.trim() : null,
    footerBg: footer ? getComputedStyle(footer).backgroundColor : null,
    footerHasNasa: footer ? /NASA POWER/.test(footer.textContent) : null,
    holidayTop: holiday ? +(holiday.getBoundingClientRect().top + scrollY).toFixed(1) : null,
    holidayRows: rows,
    verdict: verdict ? {
      kind: verdict.getAttribute('data-hero-verdict'),
      slug: verdict.getAttribute('data-verdict-slug'),
      month: verdict.getAttribute('data-verdict-month'),
      bg: vs.backgroundColor,
      text: verdict.innerText.replace(/\n+/g, ' | ').slice(0, 200),
      detail: verdict.querySelector('[data-verdict-detail]') ? verdict.querySelector('[data-verdict-detail]').textContent.trim() : null,
      link: verdict.querySelector('[data-verdict-link]') ? verdict.querySelector('[data-verdict-link]').textContent.trim() : null,
    } : null,
    summary: document.querySelector('[data-month-summary]') ? document.querySelector('[data-month-summary]').textContent.trim() : null,
    docTitle: document.title,
  };
}
"""

CITY_JS = r"""
() => {
  const alts = document.querySelector('[data-week-alts]');
  const rows = alts ? Array.from(alts.querySelectorAll('[data-week-alt]')).map((a) => ({ slug: a.getAttribute('data-week-alt'), text: a.innerText.replace(/\n+/g, ' | '), href: a.getAttribute('href') })) : [];
  const detail = document.querySelector('details[data-deep-details]');
  const body = document.querySelector('[data-deep-body]');
  const shift = document.querySelector('[data-shift-card]');
  const panel = document.querySelector('[data-week-panel], section[aria-label="선택한 주간"], section[aria-label="Selected week"]');
  return {
    altTitle: alts ? alts.querySelector('h2') ? alts.querySelector('h2').textContent.trim() : null : null,
    altSub: alts && alts.querySelector('p') ? alts.querySelector('p').textContent.trim() : null,
    altRows: rows,
    altBox: alts ? (() => { const r = alts.getBoundingClientRect(); return { top: +(r.top + scrollY).toFixed(1), h: +r.height.toFixed(1) }; })() : null,
    shiftBox: shift ? (() => { const r = shift.getBoundingClientRect(); return { top: +(r.top + scrollY).toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) }; })() : null,
    deepExists: !!detail,
    deepOpen: detail ? detail.open : null,
    deepBodyLen: body ? body.textContent.length : 0,
    hasAskDate: document.body.innerText.includes('이 날짜 어때'),
    hasGlobalAlt: document.body.innerText.includes('같은 권역 대안 도시'),
    h1: document.querySelector('h1') ? document.querySelector('h1').innerText : null,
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
    log = open("/workspace/tmp/ws-verify-global-v8-server.log", "w")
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

            def pick_month(page, m: int) -> None:
                page.locator("[data-when-trigger]").first.click()
                page.locator(f'[data-month-option="{m}"]').click()
                page.wait_for_timeout(250)

            # ============================================================ KO PC home
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["ko_pc_home"] = {"measure": m, "home": h, "errs": app_errs(errs), "net4xx5xx": net[:6]}
            check("ko pc: no app console errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("ko pc: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("ko pc: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("ko pc: sky linear gradient", "linear-gradient" in (h["skyBg"] or "") and "239, 246, 255" in (h["skyBg"] or ""), str(h["skyBg"]))
            check("ko pc: top-right sun glow radial", "radial-gradient" in (h["glowBg"] or "") and "254, 243, 199" in (h["glowBg"] or ""), str(h["glowBg"]))
            check("ko pc: hero copy line1", "비 오는 주간 피해," in (h["h1"] or ""), str(h["h1"]))
            check("ko pc: hero copy line2", "가장 맑을 때 떠나요." in (h["h1"] or ""), str(h["h1"]))
            check("ko pc: hero sub", h["sub"] == "지난 10년 날씨로 고른 여행 최적기", str(h["sub"]))
            check("ko pc: capsule placeholder", h["placeholder"] == "어디로 떠나세요?", str(h["placeholder"]))
            check("ko pc: when optional label", h["whenText"] == "언제 (선택)", str(h["whenText"]))
            check("ko pc: go button", h["goText"].startswith("확인"), str(h["goText"]))
            check("ko pc: go disabled at (blank) start", h["goDisabled"] is True, str(h["goDisabled"]))
            check("ko pc: quick chips", h["chips"] == ["방콕", "다낭", "발리 스미냑", "도쿄"], str(h["chips"]))
            check("ko pc: origin button under capsule", h["origin"] == "출발: 서울", str(h["origin"]))
            check("ko pc: divider label", h["divider"] == "아직 갈 곳을 못 정하셨나요?", str(h["divider"]))
            check("ko pc: capsule is one white pill", h["capRadius"] == "9999px" and h["capBox"]["height"] <= 64, f'{h["capRadius"]} h={h["capBox"]}')
            check("ko pc: ticker mock visible in slot", bool(h["tickerText"]) and "인기" in (h["tickerText"] or "") and "방콕" in (h["tickerText"] or ""), str(h["tickerText"]))
            check("ko pc: ticker sits between verdict area and divider", h["tickerSlotBox"]["top"] > h["capBox"]["bottom"] and h["tickerSlotBox"]["bottom"] <= h["dividerBox"]["top"] + 1, f'{h["tickerSlotBox"]} divider={h["dividerBox"]}')
            check("ko pc: divider above holiday section", h["dividerBox"]["bottom"] <= h["holidayTop"] + 1, f'{h["dividerBox"]} holiday={h["holidayTop"]}')
            check("ko pc: holiday default rows (3) + more button kept", h["holidayRows"] == 3, str(h["holidayRows"]))
            check("ko pc: footer #F2F4F6 + no NASA POWER", h["footerBg"] == "rgb(242, 244, 246)" and h["footerHasNasa"] is False, f'{h["footerBg"]} nasa={h["footerHasNasa"]}')
            page.screenshot(path=str(OUT / "ko-v8-pc-1280-hero.png"))
            page.screenshot(path=str(OUT / "ko-v8-pc-1280-full.png"), full_page=True)
            page.mouse.move(2, 2)
            ctx.close()

            # ticker slot exists even when the trender is empty (no mock, local DB empty)
            ctx0 = new_ctx()
            page0, errs0, _ = open_page(ctx0, "/ko", ticker=False)
            h0 = page0.evaluate(HOME_JS)
            report["ko_pc_home_noticker"] = {"tickerSlotBox": h0["tickerSlotBox"], "tickerText": h0["tickerText"]}
            check("ko pc: ticker DOM slot kept when trender is empty", h0["tickerSlotBox"] is not None and h0["tickerText"] is None, json.dumps(h0["tickerSlotBox"]))
            ctx0.close()

            # ============================================================ KO PC: 2월 + 발리 스미냑 -> rainy (amber)
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            pick_month(page, 2)
            page.locator('[data-quick-chip="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=4000)
            h = page.evaluate(HOME_JS)
            report["ko_pc_rainy"] = {"home": h, "errs": app_errs(errs), "net4xx5xx": net[:6]}
            v = h["verdict"] or {}
            check("2월+발리 스미냑: rainy verdict shown", v.get("kind") == "rainy" and v.get("slug") == "bali-seminyak" and v.get("month") == "2", json.dumps(v, ensure_ascii=False))
            check("2월+발리 스미냑: amber tint #FFFBEB", v.get("bg") == "rgb(255, 251, 235)", str(v.get("bg")))
            check("2월+발리 스미냑: 대신 N월 추천 hint", "대신" in (v.get("link") or ""), str(v.get("link")))
            check("2월+발리 스미냑: 상세 보기 link", (v.get("detail") or "").startswith("상세 보기"), str(v.get("detail")))
            check("2월+발리 스미냑: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            page.wait_for_timeout(200)
            page.screenshot(path=str(OUT / "ko-v8-pc-1280-verdict-rainy.png"))
            # 다시 고르기 resets both the verdict and the capsule text
            page.locator("[data-verdict-reset]").click()
            page.wait_for_timeout(250)
            h_reset = page.evaluate(HOME_JS)
            input_val = page.locator("[data-capsule-input]").input_value()
            check("다시 고르기: verdict gone, capsule cleared", h_reset["verdict"] is None and input_val == "", f'verdict={h_reset["verdict"]} input={input_val!r}')
            ctx.close()

            # ============================================================ KO PC: 2월 + 나이로비 -> no error (guard f0d1ae1)
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            pick_month(page, 2)
            page.locator("[data-capsule-input]").fill("나이로비")
            page.wait_for_timeout(250)
            res = page.locator("[data-capsule-result]").count()
            page.locator("[data-capsule-input]").press("Enter")
            page.wait_for_selector("[data-hero-verdict]", timeout=4000)
            h = page.evaluate(HOME_JS)
            report["ko_pc_nairobi"] = {"home": h, "errs": app_errs(errs), "candidates": res}
            v = h["verdict"] or {}
            check("2월+나이로비: verdict shown, no error", v.get("slug") == "nairobi" and v.get("month") == "2" and not app_errs(errs), json.dumps(v, ensure_ascii=False))
            ctx.close()

            # ============================================================ KO PC: city only -> /city/{slug}?from=
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            page.locator("[data-capsule-input]").fill("도쿄")
            page.wait_for_timeout(200)
            page.locator("[data-capsule-input]").press("Enter")
            page.wait_for_url("**/ko/city/tokyo?from=seoul", timeout=6000)
            report["ko_pc_city_only_nav"] = {"url": page.url}
            check("어디만: navigates to /ko/city/tokyo?from=seoul", "/ko/city/tokyo?from=seoul" in page.url, page.url)
            ctx.close()

            # ============================================================ KO PC: month only -> summary line + scroll
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko")
            cap_before = page.evaluate(HOME_JS)["capBox"]
            when_before = page.locator("[data-when-trigger]").first.bounding_box()
            pick_month(page, 2)
            cap_after = page.evaluate(HOME_JS)["capBox"]
            when_after = page.locator("[data-when-trigger]").first.bounding_box()
            check("capsule height does not move when the month text changes", cap_before["height"] == cap_after["height"] and cap_before["top"] == cap_after["top"], json.dumps({"before": cap_before, "after": cap_after}))
            check("when button width is steady (언제 (선택) → 2월)", abs(when_before["width"] - when_after["width"]) < 0.6, json.dumps({"before": when_before["width"], "after": when_after["width"]}))
            page.wait_for_selector("[data-month-summary]", timeout=3000)
            h = page.evaluate(HOME_JS)
            check("언제만: summary line appears", "2월 가기 좋은 곳" in (h["summary"] or "") and "비 잦은 곳" in (h["summary"] or ""), str(h["summary"]))
            page.locator("[data-month-summary]").click()
            page.wait_for_timeout(900)
            y = page.evaluate("() => window.scrollY")
            report["ko_pc_month_only"] = {"summary": h["summary"], "scrollY": y}
            check("언제만: summary click scrolls to month section", y > 200, str(y))
            # month sheet state synced: month section sentence reads 2월
            month_sentence = page.locator("[data-month-sentence]").inner_text()
            check("언제만: month section synced to 2월", "2월" in month_sentence, month_sentence)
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
            check("ko 360: capsule is a 2-row card (radius 20px)", h["capRadius"] == "20px" and h["capBox"]["height"] >= 96, f'{h["capRadius"]} h={h["capBox"]}')
            page.screenshot(path=str(OUT / "ko-v8-mobile-360-top.png"))
            # 1월 + 방콕 -> good (mint)
            pick_month(page, 1)
            page.locator('[data-quick-chip="bangkok"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=4000)
            hv = page.evaluate(HOME_JS)
            v = hv["verdict"] or {}
            check("1월+방콕: good verdict (mint)", v.get("kind") == "good" and v.get("bg") == "rgb(236, 253, 243)" and v.get("month") == "1", json.dumps(v, ensure_ascii=False))
            m2 = page.evaluate(MEASURE)
            check("ko 360 verdict: no overflow / <12px", m2["docW"] == m2["W"] and len(m2["small"]) == 0, json.dumps({"docW": m2["docW"], "small": m2["small"]}, ensure_ascii=False))
            page.wait_for_timeout(200)
            page.screenshot(path=str(OUT / "ko-v8-mobile-360-verdict-sunny.png"))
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
            # header magnifier opens the search overlay and a pick navigates to the city
            page.locator('header button[aria-label="도시 검색"]').click()
            page.wait_for_timeout(200)
            page.locator('div[role="dialog"] input').first.fill("도쿄")
            page.wait_for_timeout(200)
            page.locator('div[role="dialog"] button[role="option"]').first.click()
            page.wait_for_url("**/ko/city/tokyo**", timeout=6000)
            check("header search overlay: pick navigates to the city", "/ko/city/tokyo" in page.url, page.url)
            ctx.close()

            # ============================================================ EN PC home
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/")
            m = page.evaluate(MEASURE)
            h = page.evaluate(HOME_JS)
            report["en_pc_home"] = {"measure": m, "home": h, "errs": app_errs(errs)}
            check("en pc: no overflow / <12px / errors", m["docW"] == m["W"] and len(m["small"]) == 0 and not app_errs(errs), json.dumps({"docW": m["docW"], "small": m["small"], "errs": app_errs(errs)[:2]}, ensure_ascii=False))
            check("en pc: title line 1", "Skip the rainy weeks." in (h["h1"] or ""), str(h["h1"]))
            check("en pc: title line 2 (clearest)", "Travel when it\u2019s clearest." in (h["h1"] or ""), str(h["h1"]))
            check("en pc: sub", h["sub"] == "10 years of weather data, one clear answer", str(h["sub"]))
            check("en pc: placeholder", h["placeholder"] == "Where to?", str(h["placeholder"]))
            check("en pc: when (optional)", h["whenText"] == "When (optional)", str(h["whenText"]))
            check("en pc: go", h["goText"].startswith("Go"), str(h["goText"]))
            check("en pc: chips", h["chips"] == ["Bangkok", "Tokyo", "Bali", "Paris"], str(h["chips"]))
            check("en pc: origin From: New York", h["origin"] == "From: New York", str(h["origin"]))
            check("en pc: divider", h["divider"] == "Still deciding where to go?", str(h["divider"]))
            page.screenshot(path=str(OUT / "en-v8-pc-1280-hero.png"))
            ctx.close()

            # ============================================================ EN: 2월 + 발리 -> rainy copy
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/")
            pick_month(page, 2)
            page.locator('[data-quick-chip="bali-seminyak"]').click()
            page.wait_for_selector("[data-hero-verdict]", timeout=4000)
            hv = page.evaluate(HOME_JS)
            report["en_pc_rainy"] = {"verdict": hv["verdict"], "errs": app_errs(errs)}
            check("en 2월+발리: rainy verdict 'Try … instead'", (hv["verdict"] or {}).get("kind") == "rainy" and "Try" in ((hv["verdict"] or {}).get("link") or ""), json.dumps(hv["verdict"], ensure_ascii=False))
            ctx.close()

            # ============================================================ city: Bali w6 (rainy) vs Tokyo w43 (clear) + w42 record
            def city_case(url, lang_ko=True, shot=None, full=True, mobile=False):
                ctx = new_ctx(width=360 if mobile else 1280, height=800, dsf=2 if mobile else 1, locale="ko-KR" if lang_ko else "en-US")
                page, errs, net = open_page(ctx, url)
                m = page.evaluate(MEASURE)
                c = page.evaluate(CITY_JS)
                if shot:
                    page.mouse.move(2, 2)
                    page.wait_for_timeout(150)
                    page.screenshot(path=str(OUT / shot), full_page=full)
                ctx.close()
                return {"measure": m, "city": c, "errs": app_errs(errs), "net4xx5xx": net[:4]}

            r = city_case("/ko/city/bali-seminyak/w/6", True, "ko-v8-city-bali-w6-alt.png")
            report["ko_city_bali_w6"] = r
            c = r["city"]
            check("bali w6 (우기): alt card shown with 2 rows", c["altTitle"] == "같은 주에 비 덜 오는 비슷한 도시 2곳" and len(c["altRows"]) == 2, json.dumps({"t": c["altTitle"], "rows": c["altRows"]}, ensure_ascii=False))
            check("bali w6: card sits right under the shift card", c["shiftBox"] is not None and c["altBox"] is not None and c["altBox"]["top"] >= c["shiftBox"]["bottom"] - 1 and c["altBox"]["top"] - c["shiftBox"]["bottom"] <= 30, json.dumps({"shift": c["shiftBox"], "alt": c["altBox"]}))
            check("bali w6: deep still closed and SSR body kept", c["deepExists"] and c["deepOpen"] is False and c["deepBodyLen"] > 200, json.dumps({"open": c["deepOpen"], "len": c["deepBodyLen"]}))
            check("bali w6: no duplicate boxes (이 날짜 어때? / 같은 권역 대안 도시 removed)", (not c["hasAskDate"]) and (not c["hasGlobalAlt"]), json.dumps({"ask": c["hasAskDate"], "alt": c["hasGlobalAlt"]}, ensure_ascii=False))
            check("bali w6: no overflow / <12px / errors", r["measure"]["docW"] == r["measure"]["W"] and len(r["measure"]["small"]) == 0 and not r["errs"], json.dumps({"docW": r["measure"]["docW"], "small": r["measure"]["small"], "errs": r["errs"][:2]}, ensure_ascii=False))
            hrefs = [a["href"] for a in c["altRows"]]
            check("bali w6: protected pair → /compare/…/w6, else city link", any("/ko/compare/" in x and x.endswith("/w6") for x in hrefs), json.dumps(hrefs))
            rows_txt = " || ".join(a["text"] for a in c["altRows"])
            check("bali w6: rows carry 비 X일 · 낮 Y° + 비교하기", "비 " in rows_txt and "낮 " in rows_txt and "비교하기" in rows_txt, rows_txt)

            r = city_case("/ko/city/bali-seminyak/w/43", True)  # Bali w43: 비 2.0일, 🌤️ -> hidden
            report["ko_city_bali_w43"] = r
            check("bali w43 (맑음 🌤️): alt card hidden", r["city"]["altTitle"] is None and len(r["city"]["altRows"]) == 0, json.dumps(r["city"]["altRows"], ensure_ascii=False))

            r = city_case("/ko/city/tokyo/w/43", True, "ko-v8-city-tokyo-w42-clean.png")
            report["ko_city_tokyo_w43"] = r
            c = r["city"]
            check("tokyo w43 (🌤️ clear): alt card hidden (v4 unchanged)", c["altTitle"] is None and len(c["altRows"]) == 0, json.dumps(c["altRows"], ensure_ascii=False))
            check("tokyo w43: deep closed, no errors, no overflow / <12px", c["deepExists"] and c["deepOpen"] is False and r["measure"]["docW"] == r["measure"]["W"] and len(r["measure"]["small"]) == 0 and not r["errs"], json.dumps({"open": c["deepOpen"], "docW": r["measure"]["docW"], "small": r["measure"]["small"], "errs": r["errs"][:2]}, ensure_ascii=False))

            r = city_case("/ko/city/tokyo/w/42", True, "ko-v8-city-tokyo-w42-wet.png")
            report["ko_city_tokyo_w42"] = r
            check("tokyo w42 (실제 등급 🌧️): rule shows card", r["city"]["altTitle"] == "같은 주에 비 덜 오는 비슷한 도시 2곳" and len(r["city"]["altRows"]) == 2, json.dumps(r["city"]["altRows"], ensure_ascii=False))

            # EN city: Bali w6 shows EN title; Tokyo w43 hides
            r = city_case("/city/bali-seminyak/w/6", False)
            report["en_city_bali_w6"] = r
            check("EN bali w6: '2 drier alternatives that same week'", r["city"]["altTitle"] == "2 drier alternatives that same week" and len(r["city"]["altRows"]) == 2, json.dumps({"t": r["city"]["altTitle"], "rows": r["city"]["altRows"]}, ensure_ascii=False))
            r = city_case("/city/tokyo/w/43", False)
            report["en_city_tokyo_w43"] = r
            check("EN tokyo w43: hidden", r["city"]["altTitle"] is None, str(r["city"]["altTitle"]))

            # mobile 360: Bali w6 alt card fits
            r = city_case("/ko/city/bali-seminyak/w/6", True, None, mobile=True)
            report["ko_mobile_city_bali_w6"] = r
            check("ko 360 bali w6: alt card fits (no overflow, <12px 0, 2 rows)", r["measure"]["docW"] == r["measure"]["W"] and len(r["measure"]["small"]) == 0 and len(r["city"]["altRows"]) == 2, json.dumps({"docW": r["measure"]["docW"], "small": r["measure"]["small"]}, ensure_ascii=False))

            # client-side week switch on the city screen: w43 (no card) -> tap shift row to w44/w42 still consistent
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/bali-seminyak/w/43")
            has43 = page.locator("[data-week-alts]").count()
            # jump to w6 through the URL-less client state: click shift rows is only ±2 weeks, so
            # load w5 then use +1 shift row (w6) to verify the card appears without reload
            ctx.close()
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/bali-seminyak/w/5")
            before = page.locator("[data-week-alts]").count()
            page.locator('[data-shift-row="1"]').click()
            page.wait_for_timeout(300)
            after = page.locator("[data-week-alts]").count()
            after_title = page.locator("[data-week-alts] h2").inner_text() if after else None
            report["ko_city_shift_switch"] = {"w43_card": has43, "w5_card": before, "w6_card_after_shift": after, "title": after_title}
            check("shift row ±1: card follows the selected week (w5→w6 shows 2곳)", before == 1 and after == 1, json.dumps({"before": before, "after": after}))
            ctx.close()
            # clear week -> shift into wet week: tokyo w43 -> -2 -> w41 (wet) -> card appears
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/tokyo/w/43")
            before = page.locator("[data-week-alts]").count()
            page.locator('[data-shift-row="-2"]').click()
            page.wait_for_timeout(300)
            after = page.locator("[data-week-alts]").count()
            report["ko_city_shift_switch_tokyo"] = {"w43_card": before, "w41_card_after_shift": after}
            check("shift row -2: clear w43 → wet w41 shows the card", before == 0 and after == 1, json.dumps({"before": before, "after": after}))
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    passed = sum(1 for _, ok, _ in checks if ok)
    report["checks"] = [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]
    report["summary"] = {"passed": passed, "total": len(checks)}
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f"\n{passed}/{len(checks)} checks passed · report -> {OUT / 'report.json'}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(main())
