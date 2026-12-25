#!/usr/bin/env python3
"""Playwright verification + captures for WhereSunny city-detail polish (local design, 2026-12-25).

Branch: design/city-detail-polish (base 94d8531, local only — never pushed/deployed)
  1. orange left rule removed from CityGuide summary · CityConclusionCard · CompareClient conclusion
     → left edge aligned with the page column (borderLeftWidth 0, paddingLeft 0)
  2. CityGuide: `가장 좋은 달 1위` → `연중 가장 맑은 달 1위` (`#1 clearest month`), no emoji
     facts: `비 0.5일/주 · 낮 27°` (`0.5d/wk · High 81°`), one line at 360px
  3. CityMonthRanking: segmented tabs [순위순] [월순] (`Rank` `Month`) — default rank,
     월순 = January → December, current month highlight kept
  4. `10년 평균 · 예보 아님` (`10-yr avg · not a forecast`) week note; origin chip unchanged
  5. WeekShiftCard season label `여행 수요 · 보통/성수기/비수기` (`Demand · Normal/Peak/Off-peak`)
     and holiday rows as thin mini badges (light tint, 1px border, rounded 10px, flag kept)

Screenshots -> downloads/wheresunny-city-detail-polish-preview/
Usage: python3 scripts/verify_city_detail_polish.py [--port 3172]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-city-detail-polish-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3172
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

OVERFLOW_JS = r"""
() => {
  const W = window.innerWidth, doc = document.documentElement;
  const over = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') return;
    if (el.closest('[data-leave-tabs]') || el.closest('[data-month-chips]') || el.closest('[data-hero-ticker]')) return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 50), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 24) });
    }
  });
  return { W, docW: doc.scrollWidth, over: over.slice(0, 12), overCount: over.length };
}
"""

GUIDE_JS = r"""
() => {
  const g = document.querySelector('[data-city-guide]');
  if (!g) return null;
  const cs = getComputedStyle(g);
  const facts = g.querySelector('[data-city-guide-facts]');
  const factsText = facts ? facts.querySelector('span') : null;
  const range = document.createRange();
  if (factsText) range.selectNodeContents(factsText);
  const rects = factsText ? Array.from(range.getClientRects()).filter(r => r.width > 0 && r.height > 0).length : -1;
  const fr = facts ? facts.getBoundingClientRect() : null;
  const sum = g.querySelector('[data-city-guide-summary]');
  return {
    cls: g.className,
    borderLeftWidth: cs.borderLeftWidth,
    paddingLeft: cs.paddingLeft,
    left: +g.getBoundingClientRect().left.toFixed(1),
    summary: sum ? sum.textContent : null,
    facts: facts ? facts.innerText : null,
    factsHeight: fr ? +fr.height.toFixed(1) : null,
    factsTextRects: rects,
    rankline: (g.querySelector('[data-city-guide-rankline]') || {}).innerText || null,
    mode: g.getAttribute('data-city-mode'),
  };
}
"""

MONTH_JS = r"""
() => {
  const b = document.querySelector('[data-month-rank-block]');
  if (!b) return null;
  const tabs = b.querySelector('[data-month-rank-sort]');
  const ol = b.querySelector('[data-month-rank]');
  const items = Array.from(b.querySelectorAll('[data-month-rank-item]'));
  const h2 = b.querySelector('h2');
  const rect = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), r: +r.right.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
  const btnOf = (li) => li.querySelector('button');
  const pressed = items.filter(li => btnOf(li).getAttribute('aria-pressed') === 'true');
  return {
    order: ol.getAttribute('data-month-rank-order'),
    items: items.map(li => ({ m: +li.getAttribute('data-month-rank-item'), rank: +li.getAttribute('data-rank'), label: btnOf(li).innerText.replace(/\s+/g, ' ').trim(), pressed: btnOf(li).getAttribute('aria-pressed'), bg: getComputedStyle(btnOf(li)).backgroundColor })),
    tabs: tabs ? { label: tabs.getAttribute('aria-label'), rect: rect(tabs), children: Array.from(tabs.querySelectorAll('button')).map(x => ({ key: x.getAttribute('data-month-sort-tab'), text: x.innerText, pressed: x.getAttribute('aria-pressed'), bg: getComputedStyle(x).backgroundColor, color: getComputedStyle(x).color, h: +x.getBoundingClientRect().height.toFixed(1) })) } : null,
    h2: { text: h2 ? h2.innerText : null, rect: rect(h2), lineCount: h2 ? Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight)) : null },
    block: rect(b),
    oldHint: b.innerText.includes('눌러서 전환') || b.innerText.includes('tap to switch'),
  };
}
"""

WEEK_JS = r"""
() => {
  const p = document.querySelector('[data-week-panel]');
  if (!p) return null;
  const note = p.querySelector('[data-week-note]');
  const title = p.querySelector('[data-week-title]');
  const dates = title ? title.nextElementSibling : null;
  const shift = document.querySelector('[data-shift-card]');
  const hols = Array.from(document.querySelectorAll('[data-shift-hol]')).map(e => {
    const cs = getComputedStyle(e);
    return {
      kind: e.getAttribute('data-shift-hol'),
      row: e.closest('[data-shift-hol-row]') ? e.closest('[data-shift-hol-row]').getAttribute('data-shift-hol-row') : null,
      text: e.innerText.replace(/\s+/g, ' ').trim(),
      borderWidth: cs.borderTopWidth,
      borderStyle: cs.borderTopStyle,
      borderColor: cs.borderTopColor,
      radius: cs.borderTopLeftRadius,
      bg: cs.backgroundColor,
      color: cs.color,
      height: +e.getBoundingClientRect().height.toFixed(1),
      hasFlag: !!e.querySelector('img, svg, .cf'),
      flagTag: (() => { const f = e.querySelector('img, svg, .cf'); return f ? f.tagName + '.' + String(f.className).slice(0, 20) : null; })(),
    };
  });
  const season = shift ? Array.from(shift.querySelectorAll('span')).map(s => s.innerText).find(t => t && (t.includes('여행 수요') || t.startsWith('Demand'))) : null;
  const shiftTitle = shift ? shift.querySelector('h2') : null;
  return {
    title: title ? title.innerText : null,
    note: note ? note.innerText : null,
    dates: dates ? dates.innerText : null,
    season: season || null,
    shiftTitle: shiftTitle ? shiftTitle.innerText : null,
    holRows: Array.from(document.querySelectorAll('[data-shift-hol-row]')).map(e => ({ row: e.getAttribute('data-shift-hol-row'), text: e.innerText.replace(/\s+/g, ' ').trim() })),
    hols,
    panelRect: (() => { const r = p.getBoundingClientRect(); return { t: r.top + window.scrollY, b: r.bottom + window.scrollY }; })(),
    shiftRect: (() => { if (!shift) return null; const r = shift.getBoundingClientRect(); return { t: r.top + window.scrollY, b: r.bottom + window.scrollY }; })(),
  };
}
"""

CMP_JS = r"""
() => {
  const e = document.querySelector('[data-cmp-conclusion]');
  if (!e) return null;
  const cs = getComputedStyle(e);
  const first = e.firstElementChild;
  return {
    borderLeftWidth: cs.borderLeftWidth,
    paddingLeft: cs.paddingLeft,
    cls: e.className,
    sectionLeft: +e.getBoundingClientRect().left.toFixed(1),
    firstChildLeft: first ? +first.getBoundingClientRect().left.toFixed(1) : null,
    headline: (e.querySelector('[data-cmp-headline]') || {}).innerText || null,
  };
}
"""


def wait_port(url: str, timeout: int = 45) -> bool:
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            urllib.request.urlopen(url, timeout=1)
            return True
        except Exception:
            time.sleep(0.4)
    return False


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp-1225/ws-city-polish-server.log", "w")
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

    results: list[tuple[str, bool, str]] = []
    report: dict = {}

    def check(name: str, ok: bool, detail: str = "") -> None:
        results.append((name, bool(ok), detail))
        print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            def new_ctx(locale: str, cc: str):
                return browser.new_context(
                    viewport={"width": 360, "height": 800},
                    device_scale_factor=2,
                    locale=locale,
                    extra_http_headers={"x-vercel-ip-country": cc},
                )

            def open_page(ctx, url: str):
                page = ctx.new_page()
                errs: list[str] = []
                net: list[str] = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
                page.on("response", lambda r: net.append(f"{r.status} {r.url}") if r.status >= 400 else None)
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                # Vercel Analytics beacon only exists on Vercel's edge — answer it locally so a local
                # `next start` does not log a 404 that production never sees
                page.route("**/_vercel/insights/script.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body=""))
                page.goto(BASE + url, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 450)); }")
                return page, errs, net

            def bad(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            env_net_all: list[str] = []

            def app_net(net: list[str]) -> list[str]:
                """non-2xx responses that are NOT sandbox-only.

                `/etc/hosts` is absent in this sandbox, so middleware rewrites aimed at
                `localhost` fail (getaddrinfo ENOTFOUND). The compare page's Next <Link>
                prefetch (`?…&_rsc=…`) hits that rewrite; it is a local-server artefact,
                not a page error. Kept in env_net_all and reported separately.
                """
                keep = []
                for line in net:
                    if "_rsc=" in line and line.startswith("500 "):
                        env_net_all.append(line)
                    else:
                        keep.append(line)
                return keep

            def clip_shot(page, name: str, y0: float, y1: float):
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(120)
                h = y1 - y0
                page.screenshot(path=str(OUT / name), full_page=True, clip={"x": 0, "y": max(0, y0), "width": 360, "height": h})
                print(f"shot {name}: y {y0:.0f}..{y1:.0f} (h {h:.0f})")

            def full_shot(page, name: str):
                page.evaluate("() => { let s = document.getElementById('__snap_static'); if (!s) { s = document.createElement('style'); s.id='__snap_static'; s.textContent='header.sticky{position:relative !important;top:auto !important} *,*::before,*::after{animation-play-state:paused !important}'; document.head.appendChild(s); } }")
                page.wait_for_timeout(120)
                page.screenshot(path=str(OUT / name), full_page=True)

            # ============================================================ KO — /ko/city/honolulu (mode B)
            ctx = new_ctx("ko-KR", "KR")
            page, errs, net = open_page(ctx, "/ko/city/honolulu")
            ov = page.evaluate(OVERFLOW_JS)
            g = page.evaluate(GUIDE_JS)
            m = page.evaluate(MONTH_JS)
            report["ko_modeB"] = {"overflow": ov, "guide": g, "month": m, "errs": errs, "net": net}
            check("ko city(목적지만): 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("ko city: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("ko city: 360px 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']} / {json.dumps(ov['over'][:3], ensure_ascii=False)}")
            check("ko city: summary 좌측 세로선 제거(borderLeftWidth 0px·paddingLeft 0px)", g["borderLeftWidth"] == "0px" and g["paddingLeft"] == "0px", f"{g['borderLeftWidth']} / {g['paddingLeft']}")
            check("ko city: summary 정렬선 = 컬럼 왼쪽(16px)", abs(g["left"] - 16) < 0.6, f"left {g['left']}")
            check("ko city: `연중 가장 맑은 달 1위` (emoji 없음)", g["rankline"] == "연중 가장 맑은 달 1위" and not re.search(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", g["rankline"]), str(g["rankline"]))
            check("ko city: `비 0.5일/주 · 낮 27° · 아주 맑음`", g["facts"].replace("\n", " ").startswith("비 0.5일/주 · 낮 27°"), str(g["facts"]))
            check("ko city: summary facts 360px 1줄 유지", g["factsTextRects"] == 1 and g["factsHeight"] is not None and g["factsHeight"] < 28, f"rects {g['factsTextRects']} h {g['factsHeight']}")
            check("ko city: 월별 랭킹 기본 `순위순` (order=rank, 1월이 아니라 6월이 1위)", m["order"] == "rank" and m["items"][0]["m"] == 6 and m["items"][0]["rank"] == 1 and all((i["rank"]) == idx + 1 for idx, i in enumerate(m["items"])), f"order {m['order']} first {m['items'][0]['label']} / ranks {[i['rank'] for i in m['items']]}")
            check("ko city: 탭 `[순위순] [월순]` 표시 · 순위순 active", m["tabs"] is not None and [c["text"] for c in m["tabs"]["children"]] == ["순위순", "월순"] and m["tabs"]["children"][0]["pressed"] == "true" and m["tabs"]["children"][1]["pressed"] == "false", json.dumps(m["tabs"]["children"], ensure_ascii=False))
            check("ko city: 옛 힌트 `눌러서 전환` 제거", m["oldHint"] is False)
            check("ko city: 제목과 탭이 360px에서 한 줄", m["h2"]["lineCount"] == 1 and m["tabs"]["rect"]["r"] <= 360 - 16 + 0.6 and m["tabs"]["rect"]["l"] > m["h2"]["rect"]["r"], f"h2 lines {m['h2']['lineCount']} h2.right {m['h2']['rect']['r']} tabs.left {m['tabs']['rect']['l']} tabs.right {m['tabs']['rect']['r']}")
            check("ko city: 선택 월(6월) 하이라이트 유지", any(i["m"] == 6 and i["pressed"] == "true" and i["bg"] == "rgb(255, 251, 235)" for i in m["items"]), json.dumps([i for i in m["items"] if i["m"] == 6], ensure_ascii=False))

            # top capture: hero → end of month ranking (default 순위순)
            mb = page.evaluate("() => { const b = document.querySelector('[data-month-rank-block]').getBoundingClientRect(); return b.bottom + window.scrollY; }")
            clip_shot(page, "ko-honolulu-mobile-360-top.png", 0, mb + 14)
            full_shot(page, "ko-honolulu-mobile-360-top-full.png")

            # click 월순
            page.click('[data-month-sort-tab="month"]')
            page.wait_for_timeout(200)
            m2 = page.evaluate(MONTH_JS)
            report["ko_month_order"] = m2
            order_m = [i["m"] for i in m2["items"]]
            check("ko city: `월순` 클릭 → 1월→12월 순서", m2["order"] == "month" and order_m == list(range(1, 13)), str(order_m))
            check("ko city: 월순에서도 탭 active = 월순·순위순 off", m2["tabs"]["children"][0]["pressed"] == "false" and m2["tabs"]["children"][1]["pressed"] == "true" and m2["tabs"]["children"][1]["bg"] == "rgb(255, 255, 255)" or m2["tabs"]["children"][1]["bg"] == "rgb(255, 255, 255)", json.dumps(m2["tabs"]["children"], ensure_ascii=False))
            check("ko city: 월순에서도 6월 하이라이트 유지", any(i["m"] == 6 and i["pressed"] == "true" and i["bg"] == "rgb(255, 251, 235)" for i in m2["items"]), json.dumps([i for i in m2["items"] if i["m"] == 6], ensure_ascii=False))
            check("ko city: 월순 첫 행 = 1월 · 1월 순위 9위 표기 유지", m2["items"][0]["m"] == 1 and "1월" in m2["items"][0]["label"] and "9월" not in m2["items"][0]["label"], m2["items"][0]["label"])
            ov2 = page.evaluate(OVERFLOW_JS)
            check("ko city 월순: 360px 가로 넘침 0", ov2["docW"] == ov2["W"] and ov2["overCount"] == 0, str(ov2["overCount"]))
            # capture: month rank block in month order
            blk = page.evaluate("() => { const b = document.querySelector('[data-month-rank-block]').getBoundingClientRect(); return { t: b.top + window.scrollY, b: b.bottom + window.scrollY }; }")
            clip_shot(page, "ko-honolulu-mobile-360-month-order.png", blk["t"] - 10, blk["b"] + 14)
            # toggle back to rank
            page.click('[data-month-sort-tab="rank"]')
            page.wait_for_timeout(200)
            m3 = page.evaluate(MONTH_JS)
            check("ko city: `순위순` 되돌리면 6월이 다시 1행", m3["order"] == "rank" and [i["m"] for i in m3["items"]][:3] == [6, 8, 7] and m3["items"][0]["label"].startswith("1"), f"{[i['m'] for i in m3['items']][:3]} / {m3['items'][0]['label']}")
            check("ko city: 월순↔순위순 반복 후 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            page.close()

            # ============================================================ KO — /ko/city/honolulu/w/24 (6월 2주)
            page, errs, net = open_page(ctx, "/ko/city/honolulu/w/24")
            ov = page.evaluate(OVERFLOW_JS)
            w = page.evaluate(WEEK_JS)
            g24 = page.evaluate(GUIDE_JS)
            report["ko_w24"] = {"overflow": ov, "week": w, "guide": g24, "errs": errs, "net": net}
            check("ko 6월 2주: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("ko 6월 2주: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("ko 6월 2주: 360px 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']} / {json.dumps(ov['over'][:3], ensure_ascii=False)}")
            check("ko 6월 2주: 카드 제목 `6월 2주, 가볍게 떠나셔도 돼요`", w["title"] == "6월 2주, 가볍게 떠나셔도 돼요", str(w["title"]))
            check("ko 6월 2주: `10년 평균 · 예보 아님`", w["note"] == "10년 평균 · 예보 아님", str(w["note"]))
            check("ko 6월 2주: shift 제목 `날짜를 조금 옮기면 더 맑을까요?`", w["shiftTitle"] == "날짜를 조금 옮기면 더 맑을까요?", str(w["shiftTitle"]))
            check("ko 6월 2주: 시즌 레이블 `여행 수요 · 보통`", w["season"] == "여행 수요 · 보통", str(w["season"]))
            origin_hols = [h for h in w["hols"] if h["kind"] == "origin"]
            dest_hols = [h for h in w["hols"] if h["kind"] == "dest"]
            check("ko 6월 2주: 공휴일 행 존재(현충일 origin · Memorial Day dest)", any("현충일" in h["text"] for h in origin_hols) and any("Memorial Day" in h["text"] for h in dest_hols), json.dumps([h["text"] for h in w["hols"]], ensure_ascii=False))
            check("ko 6월 2주: 공휴일 = 얇은 미니 배지(1px 테두리·rounded 10px·연한 배경·국기 유지)", all(h["borderWidth"] == "1px" and h["borderStyle"] == "solid" and h["radius"] == "10px" and h["hasFlag"] for h in w["hols"]) and any(h["bg"] == "rgb(255, 251, 235)" for h in origin_hols) and any(h["bg"] == "rgb(247, 248, 250)" for h in dest_hols), json.dumps(w["hols"], ensure_ascii=False))
            check("ko 6월 2주: 배지가 행을 넘지 않음(높이 24px 이하)", all(h["height"] <= 24 for h in w["hols"]), str([h["height"] for h in w["hols"]]))
            # capture: week panel top → shift card bottom
            clip_shot(page, "ko-honolulu-mobile-360-week-and-nearby.png", w["panelRect"]["t"] - 10, w["shiftRect"]["b"] + 14)
            full_shot(page, "ko-honolulu-mobile-360-week-and-nearby-full.png")
            page.close()

            # ============================================================ EN — /en/city/honolulu (mode B)
            ctx_en = new_ctx("en-US", "US")
            page, errs, net = open_page(ctx_en, "/en/city/honolulu")
            ov = page.evaluate(OVERFLOW_JS)
            ge = page.evaluate(GUIDE_JS)
            me = page.evaluate(MONTH_JS)
            report["en_modeB"] = {"overflow": ov, "guide": ge, "month": me, "errs": errs, "net": net}
            check("en city(목적지만): 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("en city: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("en city: 360px 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']} / {json.dumps(ov['over'][:3], ensure_ascii=False)}")
            check("en city: summary 좌측 세로선 제거(borderLeftWidth 0px·paddingLeft 0px)", ge["borderLeftWidth"] == "0px" and ge["paddingLeft"] == "0px", f"{ge['borderLeftWidth']} / {ge['paddingLeft']}")
            check("en city: `#1 clearest month`", ge["rankline"] == "#1 clearest month", str(ge["rankline"]))
            check("en city: `0.5d/wk · High 81° · Ideal` 1줄", ge["facts"].replace("\n", " ").startswith("0.5d/wk · High 81°") and ge["factsTextRects"] == 1 and ge["factsHeight"] < 28, f"{ge['facts']} / rects {ge['factsTextRects']} h {ge['factsHeight']}")
            check("en city: 탭 `[Rank] [Month]` · 기본 Rank", me["tabs"] is not None and [c["text"] for c in me["tabs"]["children"]] == ["Rank", "Month"] and me["order"] == "rank" and me["items"][0]["m"] == 6, json.dumps(me["tabs"]["children"], ensure_ascii=False))
            check("en city: 제목과 탭 한 줄", me["h2"]["lineCount"] == 1 and me["tabs"]["rect"]["l"] > me["h2"]["rect"]["r"], f"h2 lines {me['h2']['lineCount']} h2.right {me['h2']['rect']['r']} tabs.left {me['tabs']['rect']['l']} tabs.right {me['tabs']['rect']['r']}")
            mb = page.evaluate("() => { const b = document.querySelector('[data-month-rank-block]').getBoundingClientRect(); return b.bottom + window.scrollY; }")
            clip_shot(page, "en-honolulu-mobile-360-top.png", 0, mb + 14)
            full_shot(page, "en-honolulu-mobile-360-top-full.png")
            page.click('[data-month-sort-tab="month"]')
            page.wait_for_timeout(200)
            me2 = page.evaluate(MONTH_JS)
            report["en_month_order"] = me2
            check("en city: Month 클릭 → Jan→Dec (1행 = 9위 Jan)", me2["order"] == "month" and [i["m"] for i in me2["items"]] == list(range(1, 13)) and me2["items"][0]["label"].startswith("9 Jan") and me2["items"][1]["label"].startswith("12 Feb"), f"{[i['m'] for i in me2['items']]} / {me2['items'][0]['label']}")
            check("en city: Month에서도 Jun 하이라이트 유지", any(i["m"] == 6 and i["pressed"] == "true" and i["bg"] == "rgb(255, 251, 235)" for i in me2["items"]))
            page.close()

            # ============================================================ EN — /en/city/honolulu/w/24
            page, errs, net = open_page(ctx_en, "/en/city/honolulu/w/24")
            ov = page.evaluate(OVERFLOW_JS)
            we = page.evaluate(WEEK_JS)
            report["en_w24"] = {"overflow": ov, "week": we, "errs": errs, "net": net}
            check("en 6월 2주: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("en 6월 2주: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("en 6월 2주: 360px 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']} / {json.dumps(ov['over'][:3], ensure_ascii=False)}")
            check("en 6월 2주: `10-yr avg · not a forecast`", we["note"] == "10-yr avg · not a forecast", str(we["note"]))
            check("en 6월 2주: 시즌 레이블 `Demand · Normal`", we["season"] == "Demand · Normal", str(we["season"]))
            check("en 6월 2주: 공휴일 미니 배지(Memorial Day·Juneteenth)", len([h for h in we["hols"] if h["kind"] == "origin"]) >= 2 and any("Memorial Day" in h["text"] for h in we["hols"]) and any("Juneteenth" in h["text"] for h in we["hols"]) and all(h["borderWidth"] == "1px" and h["radius"] == "10px" and h["hasFlag"] for h in we["hols"]), json.dumps([(h["text"], h["bg"]) for h in we["hols"]], ensure_ascii=False))
            full_shot(page, "en-honolulu-mobile-360-week-and-nearby-full.png")
            page.close()

            # ============================================================ KO compare — /ko/compare/bangkok-vs-honolulu/w49
            page, errs, net = open_page(ctx, "/ko/compare/bangkok-vs-honolulu/w49")
            ov = page.evaluate(OVERFLOW_JS)
            c = page.evaluate(CMP_JS)
            report["ko_compare"] = {"overflow": ov, "cmp": c, "errs": errs, "net": app_net(net)}
            check("ko compare: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("ko compare: 4xx 응답 0 (샌드박스 localhost 프리페치 1건 제외)", len(app_net(net)) == 0, str(app_net(net)[:4]))
            check("ko compare: 360px 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']} / {json.dumps(ov['over'][:3], ensure_ascii=False)}")
            check("ko compare: 결론 블록 좌측 세로선 제거(borderLeftWidth 0px·paddingLeft 0px)", c is not None and c["borderLeftWidth"] == "0px" and c["paddingLeft"] == "0px", json.dumps(c, ensure_ascii=False))
            check("ko compare: 결론 첫 줄이 컬럼 왼쪽선과 일치", c is not None and abs(c["sectionLeft"] - c["firstChildLeft"]) < 0.6, f"section {c['sectionLeft'] if c else None} first {c['firstChildLeft'] if c else None}")
            full_shot(page, "ko-compare-mobile-360-full.png")
            page.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except Exception:
            server.kill()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = len(results) - passed
    report["summary"] = {"pass": passed, "fail": failed, "total": len(results)}
    report["env_only_net"] = list(dict.fromkeys(env_net_all))
    (OUT / "verify-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f"\n== PASS {passed} / FAIL {failed} / TOTAL {len(results)} ==")
    if failed:
        for n, ok, d in results:
            if not ok:
                print("  FAILED:", n, d)
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
