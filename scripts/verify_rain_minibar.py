#!/usr/bin/env python3
"""Playwright verification + captures for the WhereSunny 12-month rain minibar (2026-12-25).

design/city-rain-minibar (base main 319bfca), components/CityGuide.tsx only:
  · CityMonthRanking — between the title row (`언제 가면 가장 맑을까요?` + [순위순] [월순])
    and the <ol>, twelve vertical bars, always January → December regardless of the sort tab.
  · absolute scale — 7 rainy days/week fills the bar (heightPct = rain / 7), same ruler
    for every city; floor line `border-b border-[#E5E8EB]`; min-height 3px.
  · selected month amber `#F59E0B` + extrabold `#B45309` number; others slate `#CBD5E1`
    (hover `#94A3B8`) + semibold `#64748B` number.
  · each bar is one <button> (h 56px, flex-1) → onPickMonth(r.m, r.week).

Screenshots -> downloads/wheresunny-rain-minibar-preview/
Usage: python3 scripts/verify_rain_minibar.py [--port 3155]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-rain-minibar-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3155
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
    if (el.closest('[data-leave-tabs]') || el.closest('[data-month-chips]') || el.closest('[data-hero-ticker]')) return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 20) });
    }
  });
  return { docW: doc.scrollWidth, W, docH: doc.scrollHeight, small: small.slice(0, 8), over: over.slice(0, 8) };
}
"""

GUIDE = r"""
() => {
  const g = document.querySelector('[data-city-guide]');
  const q = (sel) => { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  return {
    exists: !!g,
    mode: g ? g.getAttribute('data-city-mode') : null,
    month: g ? +g.getAttribute('data-guide-month') : null,
    best: g ? +g.getAttribute('data-guide-best') : null,
    summary: q('[data-city-guide-summary]'),
    url: location.href,
    lang: document.documentElement.lang,
  };
}
"""

MINIBAR = r"""
() => {
  const box = document.querySelector('[data-rain-minibar]');
  if (!box) return { exists: false };
  const block = box.closest('[data-month-rank-block]');
  const h2 = block ? block.querySelector('h2') : null;
  const prev = box.previousElementSibling, next = box.nextElementSibling;
  const btns = Array.from(box.querySelectorAll('button[data-rain-bar]'));
  const bars = btns.map((b) => {
    const fill = b.querySelector('[data-rain-bar-fill]');
    const num = b.querySelector('[data-rain-month]');
    const area = fill ? fill.parentElement : null;
    const br = b.getBoundingClientRect(), fr = fill.getBoundingClientRect();
    const ar = area ? area.getBoundingClientRect() : null;
    return {
      m: +b.getAttribute('data-rain-bar'),
      val: +b.getAttribute('data-rain-val'),
      on: b.getAttribute('data-rain-on'),
      pressed: b.getAttribute('aria-pressed'),
      title: b.getAttribute('title'),
      aria: b.getAttribute('aria-label'),
      btnH: +br.height.toFixed(2), btnW: +br.width.toFixed(2),
      fillH: +fr.height.toFixed(2), fillW: +fr.width.toFixed(2),
      areaH: ar ? +ar.height.toFixed(2) : null,
      areaBorderB: area ? getComputedStyle(area).borderBottomWidth : null,
      fillBg: fill ? getComputedStyle(fill).backgroundColor : null,
      fillMinH: fill ? getComputedStyle(fill).minHeight : null,
      fillRadius: fill ? getComputedStyle(fill).borderRadius : null,
      numText: num ? num.textContent.trim() : null,
      numColor: num ? getComputedStyle(num).color : null,
      numWeight: num ? getComputedStyle(num).fontWeight : null,
      numFs: num ? parseFloat(getComputedStyle(num).fontSize) : null,
      numClipped: num ? num.scrollWidth > num.clientWidth + 0.5 : null,
      btnClipped: b.scrollWidth > b.clientWidth + 0.5,
    };
  });
  const r = box.getBoundingClientRect();
  return {
    exists: true,
    afterHeaderRow: !!(prev && prev.contains(h2)),
    beforeList: !!(next && next.tagName === 'OL' && next.hasAttribute('data-month-rank')),
    ariaLabel: box.getAttribute('aria-label'),
    top: +r.top.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1),
    h: +r.height.toFixed(1),
    sortTab: (document.querySelector('[data-month-rank-sort]') || {}).getAttribute?.('data-month-rank-sort'),
    listOrder: (document.querySelector('[data-month-rank]') || {}).getAttribute?.('data-month-rank-order'),
    listFirst: (document.querySelector('[data-month-rank-item]') || {}).getAttribute?.('data-month-rank-item'),
    bars,
  };
}
"""

report: dict = {}
checks: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    checks.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (("  :: " + detail) if (detail and not ok) else ""))


def wait_port(url: str, tries: int = 80) -> bool:
    for _ in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def bar_order(mb: dict) -> list[int]:
    return [b["m"] for b in mb.get("bars", [])]


def bar_layout_checks(prefix: str, mb: dict) -> None:
    bars = mb.get("bars", [])
    check(f"{prefix}: minibar exists, sits between title row and <ol>", mb.get("exists") and mb.get("afterHeaderRow") and mb.get("beforeList"), json.dumps({k: mb.get(k) for k in ["exists", "afterHeaderRow", "beforeList"]}))
    check(f"{prefix}: 12 bars in calendar order 1..12", bar_order(mb) == list(range(1, 13)), str(bar_order(mb)))
    check(f"{prefix}: bar numbers = 1..12", [b["numText"] for b in bars] == [str(i) for i in range(1, 13)], str([b["numText"] for b in bars]))
    check(f"{prefix}: every button height >= 50px (h≈56) and flex-1 widths within 1px of each other", len(bars) == 12 and all(b["btnH"] >= 50 for b in bars) and (max(b["btnW"] for b in bars) - min(b["btnW"] for b in bars)) <= 1.0, json.dumps([(b["m"], b["btnH"], b["btnW"]) for b in bars])[:400])
    check(f"{prefix}: every bar fill height >= 3px", all(b["fillH"] >= 2.99 for b in bars), json.dumps([(b["m"], b["fillH"]) for b in bars]))
    check(f"{prefix}: bar area h=36px with 1px floor line #E5E8EB", all(b["areaH"] == 36 and b["areaBorderB"] == "1px" for b in bars), json.dumps([(b["m"], b["areaH"], b["areaBorderB"]) for b in bars])[:300])
    # absolute scale: fill% of the 35px content box (36 minus 1px border) = rain / 7, capped 100, floor 3px
    errs = []
    for b in bars:
        content = (b["areaH"] or 36) - 1
        pct = min(100.0, max(0.0, (b["val"] / 7.0) * 100.0))
        exp = max(3.0, pct / 100.0 * content)
        if abs(b["fillH"] - exp) > 0.6:
            errs.append({"m": b["m"], "val": b["val"], "fillH": b["fillH"], "exp": round(exp, 2)})
    check(f"{prefix}: bar height = rain/7 on the fixed scale (max 7d/wk, min 3px)", not errs and mb.get("h", 0) == 56, json.dumps(errs)[:400])
    check(f"{prefix}: numbers are not clipped, buttons do not overflow", all(b["numClipped"] is False and b["btnClipped"] is False for b in bars), json.dumps([(b["m"], b["numClipped"], b["btnClipped"]) for b in bars])[:300])
    check(f"{prefix}: bar width fits column (<= 14px, rounded)", all(b["fillW"] <= 14.05 and b["fillW"] >= 6 for b in bars), json.dumps([(b["m"], b["fillW"]) for b in bars])[:300])


def selected_checks(prefix: str, mb: dict, month: int) -> None:
    bars = mb.get("bars", [])
    sel = [b for b in bars if b["on"] == "1"]
    amber, slate = "rgb(245, 158, 11)", "rgb(203, 213, 225)"
    check(f"{prefix}: exactly one amber bar and it is month {month}", len(sel) == 1 and sel[0]["m"] == month and sel[0]["fillBg"] == amber and sel[0]["pressed"] == "true", json.dumps([(b["m"], b["on"], b["fillBg"]) for b in bars if b["on"] == "1"])[:300])
    if sel:
        s = sel[0]
        check(f"{prefix}: selected number extrabold #B45309 and aria-label `{s['title']}`", s["numWeight"] == "800" and s["numColor"] == "rgb(180, 83, 9)" and s["aria"] == s["title"] and s["title"].startswith(s["numText"] + "월" if "월 ·" in s["title"] else ""), json.dumps({"w": s["numWeight"], "c": s["numColor"], "aria": s["aria"], "title": s["title"]}, ensure_ascii=False))
    others = [b for b in bars if b["on"] != "1"]
    check(f"{prefix}: other 11 bars slate #CBD5E1, semibold #64748B", len(others) == 11 and all(b["fillBg"] == slate and b["numWeight"] == "600" and b["numColor"] == "rgb(100, 116, 139)" for b in others), json.dumps([(b["m"], b["fillBg"], b["numWeight"], b["numColor"]) for b in others if b["fillBg"] != slate][:3]))


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-rain-minibar-server.log", "w")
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

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            def new_ctx(locale="ko-KR", cc="KR"):
                return browser.new_context(
                    viewport={"width": 360, "height": 800},
                    device_scale_factor=2,
                    locale=locale,
                    extra_http_headers={"x-vercel-ip-country": cc},
                )

            def open_page(ctx, url):
                page = ctx.new_page()
                errs: list[str] = []
                net: list[str] = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
                page.on("response", lambda r: net.append(f"{r.status} {r.url}") if r.status >= 400 else None)
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.goto(BASE + url, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 350)); }")
                return page, errs, net

            def app_errs(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            def bad_net(net: list[str]) -> list[str]:
                # /_vercel/insights/script.js is injected only on Vercel; it 404s on a local `next start`
                return [n for n in net if "/_vercel/insights/" not in n]

            def snap_block(page, name):
                """month-rank block (title + tabs + minibar + list) at 360 wide, DSF 2"""
                el = page.query_selector("[data-month-rank-block]")
                el.scroll_into_view_if_needed()
                page.wait_for_timeout(150)
                el.screenshot(path=str(OUT / name))

            def snap_full(page, name):
                page.evaluate("() => { let s = document.getElementById('__snap_static'); if (!s) { s = document.createElement('style'); s.id = '__snap_static'; s.textContent = 'header.sticky{position:relative !important;top:auto !important} *,*::before,*::after{animation-play-state:paused !important}'; document.head.appendChild(s); } }")
                page.wait_for_timeout(120)
                page.screenshot(path=str(OUT / name), full_page=True)
                page.evaluate("() => { const s = document.getElementById('__snap_static'); if (s) s.remove(); }")

            # ------------------------------------------------------------ 1. HONOLULU ko (mode B)
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/honolulu")
            m = page.evaluate(MEASURE)
            g = page.evaluate(GUIDE)
            mb = page.evaluate(MINIBAR)
            report["ko_honolulu"] = {"measure": m, "guide": g, "minibar": mb, "errs": app_errs(errs), "net": net[:5]}
            check("ko honolulu: no app errors / no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("ko honolulu 360: no horizontal overflow, text < 12px = 0", m["docW"] == m["W"] and len(m["over"]) == 0 and len(m["small"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "over": m["over"], "small": m["small"]}, ensure_ascii=False)[:400])
            check("ko honolulu: mode B / best month 6 (June amber)", g["mode"] == "year" and g["best"] == 6 and g["month"] == 6, json.dumps(g, ensure_ascii=False)[:300])
            bar_layout_checks("ko honolulu", mb)
            selected_checks("ko honolulu", mb, 6)
            vals = {b["m"]: b["val"] for b in mb.get("bars", [])}
            check("ko honolulu: clear-city profile (all months <= 2.5 d/wk, low even bars)", all(v <= 2.5 for v in vals.values()) and (max(vals.values()) - min(vals.values())) <= 1.5, json.dumps(vals))
            check("ko honolulu: aria-label/title `6월 · 비 X일/주`", any(b["m"] == 6 and b["title"].startswith("6월 · 비 ") and b["title"].endswith("일/주") for b in mb.get("bars", [])) and all((b["title"] or "").startswith(f"{b['m']}월 · 비 ") for b in mb.get("bars", [])), json.dumps([b["title"] for b in mb.get("bars", [])][:3], ensure_ascii=False))
            snap_block(page, "ko-honolulu-360-minibar.png")
            snap_full(page, "ko-honolulu-360-minibar-full.png")
            ctx.close()

            # ------------------------------------------------------------ 2. BANGKOK ko (mode B) + behavior
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/bangkok")
            m = page.evaluate(MEASURE)
            g = page.evaluate(GUIDE)
            mb = page.evaluate(MINIBAR)
            report["ko_bangkok"] = {"measure": m, "guide": g, "minibar": mb, "errs": app_errs(errs), "net": net[:5]}
            check("ko bangkok: no app errors / no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("ko bangkok 360: no horizontal overflow, text < 12px = 0", m["docW"] == m["W"] and len(m["over"]) == 0 and len(m["small"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "over": m["over"], "small": m["small"]}, ensure_ascii=False)[:400])
            check("ko bangkok: mode B, best month = dry season 1st (amber)", g["mode"] == "year" and g["month"] == g["best"] and g["best"] not in (5, 6, 7, 8, 9, 10), json.dumps(g, ensure_ascii=False)[:300])
            bar_layout_checks("ko bangkok", mb)
            selected_checks("ko bangkok", mb, g["month"])
            bvals = {b["m"]: b["val"] for b in mb.get("bars", [])}
            wet = sum(bvals.get(k, 0) for k in (5, 6, 7, 8, 9, 10)) / 6
            dry = sum(bvals.get(k, 0) for k in (1, 2, 3, 11, 12)) / 5
            check("ko bangkok: rainy season (May–Oct) towers over dry season (mean wet > dry + 2 d/wk)", wet > dry + 2.0, json.dumps({"wet": round(wet, 2), "dry": round(dry, 2)}))
            wh = {k: next(b["fillH"] for b in mb["bars"] if b["m"] == k) for k in (5, 6, 7, 8, 9, 10)}
            dh = {k: next(b["fillH"] for b in mb["bars"] if b["m"] == k) for k in (1, 2, 12)}
            check("ko bangkok: May–Oct rainy bars rise (each >= 12px) with Sep tallest (>= 20px) above the 3px dry floor", all(v >= 12 for v in wh.values()) and wh[9] == max(wh.values()) and wh[9] >= 20 and all(v <= 3.01 for v in dh.values()), json.dumps({"wetH": wh, "dryH": dh}))
            snap_block(page, "ko-bangkok-360-minibar.png")
            snap_full(page, "ko-bangkok-360-minibar-full.png")

            # --- behavior: [월순] keeps the minibar at 1..12 while the list re-sorts to 1..12
            page.click('[data-month-sort-tab="month"]')
            page.wait_for_timeout(200)
            mb_month = page.evaluate(MINIBAR)
            report["ko_bangkok"]["after_month_tab"] = mb_month
            check("[월순]: list re-sorts (first item = 1월) AND minibar stays 1..12", mb_month["listOrder"] == "month" and mb_month["listFirst"] == "1" and bar_order(mb_month) == list(range(1, 13)), json.dumps({"order": mb_month["listOrder"], "first": mb_month["listFirst"], "bars": bar_order(mb_month)}))
            # --- back to [순위순]: minibar still 1..12
            page.click('[data-month-sort-tab="rank"]')
            page.wait_for_timeout(200)
            mb_rank = page.evaluate(MINIBAR)
            report["ko_bangkok"]["after_rank_tab"] = mb_rank
            check("[순위순]: minibar stays 1..12 and matches original rain values", bar_order(mb_rank) == list(range(1, 13)) and [b["val"] for b in mb_rank["bars"]] == [b["val"] for b in mb["bars"]], str(bar_order(mb_rank)))

            # --- behavior: click bar `9` → month becomes September
            page.click('button[data-rain-bar="9"]')
            page.wait_for_timeout(400)
            g9 = page.evaluate(GUIDE)
            mb9 = page.evaluate(MINIBAR)
            report["ko_bangkok"]["after_click_9"] = {"guide": g9, "minibar": mb9}
            check("bar click 9월: guide month 9, URL ?m=9, mode month, amber on bar 9", g9["month"] == 9 and g9["mode"] == "month" and "m=9" in g9["url"] and "w=" not in g9["url"], json.dumps(g9, ensure_ascii=False)[:300])
            sel9 = [b["m"] for b in mb9["bars"] if b["on"] == "1"]
            check("bar click 9월: minibar highlights month 9 in amber, order still 1..12", sel9 == [9] and bar_order(mb9) == list(range(1, 13)), json.dumps({"sel": sel9, "bars": bar_order(mb9)}))
            check("bar click 9월: summary + week ranking follow (9월)", "9월" in (g9["summary"] or ""), str(g9["summary"]))
            snap_block(page, "ko-bangkok-360-minibar-after-click-9.png")

            # --- behavior: click bar `1` (dry season) → January
            page.click('button[data-rain-bar="1"]')
            page.wait_for_timeout(400)
            g1 = page.evaluate(GUIDE)
            mb1 = page.evaluate(MINIBAR)
            check("bar click 1월: guide month 1, amber on bar 1", g1["month"] == 1 and [b["m"] for b in mb1["bars"] if b["on"] == "1"] == [1] and ("?m=1" in g1["url"] and "w=" not in g1["url"]), json.dumps({"month": g1["month"], "url": g1["url"]}))
            check("ko bangkok interaction: still no console/page errors", not app_errs(errs), str(app_errs(errs)[:3]))
            ctx.close()

            # ------------------------------------------------------------ 3. BANGKOK en (mode B)
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/en/city/bangkok")
            m = page.evaluate(MEASURE)
            g = page.evaluate(GUIDE)
            mb = page.evaluate(MINIBAR)
            report["en_bangkok"] = {"measure": m, "guide": g, "minibar": mb, "errs": app_errs(errs), "net": net[:5]}
            check("en bangkok: no app errors / no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("en bangkok 360: no horizontal overflow, text < 12px = 0", m["docW"] == m["W"] and len(m["over"]) == 0 and len(m["small"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "over": m["over"], "small": m["small"]}, ensure_ascii=False)[:400])
            bar_layout_checks("en bangkok", mb)
            selected_checks("en bangkok", mb, g["month"])
            check("en bangkok: title `When is it clearest?`, labels EN `Mon · Xd/wk`", page.evaluate("() => (document.querySelector('[data-month-rank-block] h2') || {}).textContent") == "When is it clearest?" and all((b["title"] or "").split(" · ")[0] in ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] and (b["title"] or "").endswith("d/wk") for b in mb.get("bars", [])) and (mb["bars"][0]["title"] or "").startswith("Jan · "), json.dumps([b["title"] for b in mb.get("bars", [])][:4], ensure_ascii=False))
            check("en bangkok: same absolute height as ko (bar vals identical month by month)", [b["val"] for b in mb["bars"]] == [b["val"] for b in report["ko_bangkok"]["minibar"]["bars"]], "")
            # EN [Month] tab keeps 1..12
            page.click('[data-month-sort-tab="month"]')
            page.wait_for_timeout(200)
            mb_en_month = page.evaluate(MINIBAR)
            check("en [Month]: first list row Jan, minibar 1..12", mb_en_month["listOrder"] == "month" and mb_en_month["listFirst"] == "1" and bar_order(mb_en_month) == list(range(1, 13)), json.dumps({"first": mb_en_month["listFirst"], "bars": bar_order(mb_en_month)}))
            # EN click Sep
            page.click('button[data-rain-bar="9"]')
            page.wait_for_timeout(400)
            g9 = page.evaluate(GUIDE)
            mb9 = page.evaluate(MINIBAR)
            check("en bar click Sep: month 9, amber on Sep, summary names Sep", g9["month"] == 9 and [b["m"] for b in mb9["bars"] if b["on"] == "1"] == [9] and "Sep" in (g9["summary"] or ""), json.dumps({"month": g9["month"], "summary": g9["summary"]}, ensure_ascii=False))
            page.click('[data-month-sort-tab="rank"]')
            page.wait_for_timeout(150)
            snap_block(page, "en-bangkok-360-minibar.png")
            snap_full(page, "en-bangkok-360-minibar-full.png")
            check("en bangkok interaction: no console/page errors", not app_errs(errs), str(app_errs(errs)[:3]))
            ctx.close()

            # ------------------------------------------------------------ 4. absolute scale across cities
            hb = {b["m"]: b for b in report["ko_honolulu"]["minibar"]["bars"]}
            bb = {b["m"]: b for b in report["ko_bangkok"]["minibar"]["bars"]}
            # for every month m: fillH / content should be equal to val/7 for both cities
            ok_abs = True
            for mth in range(1, 13):
                for bar in (hb[mth], bb[mth]):
                    content = bar["areaH"] - 1
                    exp = max(3.0, min(100.0, bar["val"] / 7.0 * 100.0) / 100.0 * content)
                    if abs(bar["fillH"] - exp) > 0.6:
                        ok_abs = False
            check("absolute scale: honolulu and bangkok share one ruler (same rain → same px, max=7/wk)", ok_abs, "")
            check("honolulu clearest month bar is shorter than bangkok rainy month (no per-city relative scaling)", hb[6]["fillH"] < bb[9]["fillH"] * 0.4 and hb[6]["fillH"] < 20, json.dumps({"honolulu_jun": hb[6]["fillH"], "bangkok_sep": bb[9]["fillH"]}))

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=8)
        except Exception:
            server.kill()
        log.close()
        print("server stopped")

    fails = [c for c in checks if not c[1]]
    report["checks"] = [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]
    report["summary"] = {"total": len(checks), "pass": len(checks) - len(fails), "fail": len(fails), "verdict": "PASS" if not fails else "FAIL"}
    (OUT / "verify-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n=== {report['summary']['verdict']}  {report['summary']['pass']}/{report['summary']['total']} ===")
    return 0 if not fails else 2


if __name__ == "__main__":
    sys.exit(main())
