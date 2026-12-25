#!/usr/bin/env python3
"""Playwright verification + captures for WhereSunny home / search polish (local design, 2026-12-25).

Branch: design/home-search-polish (base 40e9b76, local only — never pushed/deployed)

  A-1  HolidayCard day states: `오늘 출발`/`Today` on the first day (12/25 Christmas),
       `진행 중`/`Now` inside a break, `임박`/`Soon` 1–7 days before; data-holiday-soon /
       data-days-left kept, data-holiday-tag names the state.
  A-2  TrendingTicker: views < 10 → `· 맑은 시기 보기` / `· See best time` (count hidden),
       views >= 10 → `· 15명 확인` / `· 15 checked`; TRENDING_MIN_SHOWN stays 1.
  A-3  hero line 2 loses its period; hero/ticker spacing 8 px tighter → the third break
       (`설 연휴`, 9일) ends inside the 360×800 first fold.
  B-4  shared ranker (lib/search-cities.ts): prefix → fame → best; `프` → 파리 1위.
  B-5  capsule dropdown: 0 16px 40px rgba(15,23,42,0.16) shadow, opaque white, one
       `도시` / `최적기` header line, py-[9px] rows, six results with a clean bottom edge.
  B-6  amber (#B45309) extrabold highlight on the typed part; per-row `최적기` caption gone.

Screenshots -> downloads/wheresunny-home-search-polish-preview/
Usage: python3 scripts/verify_home_search_polish.py [--port 3175]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-home-search-polish-preview")
OUT.mkdir(parents=True, exist_ok=True)
TMP = pathlib.Path("/workspace/tmp-1225")
TMP.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3175
BASE = f"http://127.0.0.1:{PORT}"

TICKER_MOCK = json.dumps(
    {
        "ok": True,
        "items": [
            {"rank": 1, "slug": "bangkok", "views": 15, "showCount": True},
            {"rank": 2, "slug": "bali-seminyak", "views": 9, "showCount": False},
            {"rank": 3, "slug": "da-nang", "views": 6, "showCount": False},
        ],
    }
)

HOME_JS = r"""
() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), h: +r.height.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1) }; };
  const hero = document.querySelector('[data-section="hero"]');
  const h1 = hero ? hero.querySelector('h1') : null;
  const tickerHost = document.querySelector('[data-hero-ticker]');
  const tickerBar = tickerHost ? tickerHost.querySelector(':scope > div') : null;
  const tickerLink = tickerBar ? tickerBar.querySelector('a') : null;
  const clusters = Array.from(document.querySelectorAll('[data-holiday-cluster]')).map((li) => {
    const tagEl = li.querySelector('[data-holiday-soon]');
    const titleEl = li.querySelector('[data-holiday-cluster-title]');
    const r = li.getBoundingClientRect();
    const cs = tagEl ? getComputedStyle(tagEl) : null;
    return {
      key: li.getAttribute('data-holiday-cluster'),
      title: titleEl ? titleEl.innerText : null,
      hidden: getComputedStyle(li).display === 'none',
      top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1),
      tag: tagEl ? {
        text: tagEl.innerText,
        daysLeft: tagEl.getAttribute('data-days-left'),
        kind: tagEl.getAttribute('data-holiday-tag'),
        bg: cs.backgroundColor, color: cs.color,
        h: +tagEl.getBoundingClientRect().height.toFixed(1),
      } : null,
      lines: Array.from(li.querySelectorAll('[data-holiday-line]')).map((l) => {
        const lr = l.getBoundingClientRect();
        return { text: l.innerText.replace(/\s+/g, ' ').trim(), bottom: +lr.bottom.toFixed(1) };
      }),
    };
  });
  const doc = document.documentElement;
  const over = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const c = getComputedStyle(el);
    if (c.visibility === 'hidden' || c.display === 'none' || c.position === 'fixed') return;
    if (el.closest('[data-month-chips]') || el.closest('[data-hero-ticker]')) return;
    if (r.right > window.innerWidth + 0.6 || r.left < -0.6) over.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: +r.left.toFixed(1), rr: +(r.right - window.innerWidth).toFixed(1) });
  });
  return {
    vh: window.innerHeight,
    h1Lines: h1 ? h1.innerText.split('\n') : [],
    h1: R(h1),
    capsule: R(document.querySelector('[data-hero-capsule]')),
    chips: R(document.querySelector('[data-month-chips]')),
    divider: R(document.querySelector('[data-hero-divider]')),
    ticker: R(tickerBar),
    tickerRow: tickerLink ? tickerLink.innerText.replace(/\s+/g, ' ').trim() : null,
    tickerBarText: tickerBar ? tickerBar.innerText.replace(/\s+/g, ' ').trim() : null,
    holiday: R(document.querySelector('[data-section="holiday"]')),
    clusters,
    docW: doc.scrollWidth, W: window.innerWidth, over: over.slice(0, 8), overCount: over.length,
  };
}
"""

SEARCH_JS = r"""
(sel) => {
  const box = document.getElementById(sel);
  if (!box) return null;
  const cs = getComputedStyle(box);
  const r = box.getBoundingClientRect();
  const rowSel = sel === 'ws-capsule-results' ? '[data-capsule-result]' : '[role="option"]';
  const rowEls = Array.from(box.querySelectorAll(rowSel));
  const rows = rowEls.map((b) => {
    const br = b.getBoundingClientRect();
    const nameEl = b.querySelector('span.block.truncate') || b.querySelector('[data-hit-name]');
    return {
      slug: b.getAttribute('data-capsule-result') || b.getAttribute('data-overlay-result') || null,
      text: b.innerText.replace(/\s+/g, ' ').trim(),
      top: +br.top.toFixed(1), bottom: +br.bottom.toFixed(1), h: +br.height.toFixed(1),
      hits: Array.from(b.querySelectorAll('[data-search-hit]')).map((h) => ({ t: h.innerText, color: getComputedStyle(h).color, weight: getComputedStyle(h).fontWeight })),
      hasBestLabel: /최적기|Best time/.test(b.innerText),
    };
  });
  const hdr = box.querySelector('[data-capsule-header], [data-overlay-header]');
  const last = rowEls.length ? rowEls[rowEls.length - 1].getBoundingClientRect() : null;
  // v10.6.1: what sits right behind the panel's bottom edge — the `새해` date line must be
  // fully covered and the panel must stop in the white band above the `설 연휴` title
  const cl = Array.from(document.querySelectorAll('[data-holiday-cluster]'));
  const titleOf = (li) => { const t = li.querySelector('[data-holiday-cluster-title]'); return t ? t.innerText.replace(/\s+/g, ' ').trim() : ''; };
  const ny = cl.find((li) => titleOf(li) === '새해');
  const seol = cl.find((li) => titleOf(li) === '설 연휴');
  const nyLines = ny ? Array.from(ny.querySelectorAll('[data-holiday-line]')) : [];
  const nyLineBottom = nyLines.length ? Math.max(...nyLines.map((l) => l.getBoundingClientRect().bottom)) : null;
  const seolTitleEl = seol ? seol.querySelector('[data-holiday-cluster-title]') : null;
  const seolTitleTop = seolTitleEl ? seolTitleEl.getBoundingClientRect().top : null;
  const behind = sel === 'ws-capsule-results' && nyLineBottom != null && seolTitleTop != null ? {
    newYearLineBottom: +nyLineBottom.toFixed(1),
    seolTitleTop: +seolTitleTop.toFixed(1),
    covered: r.bottom >= nyLineBottom + 2,
    clean: r.bottom <= seolTitleTop - 1,
  } : null;
  return {
    behind,
    header: hdr ? hdr.innerText.replace(/\s+/g, ' ').trim() : null,
    rows,
    background: cs.backgroundColor,
    boxShadow: cs.boxShadow,
    radius: cs.borderTopLeftRadius,
    box: { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), h: +r.height.toFixed(1) },
    scrollH: box.scrollHeight, clientH: box.clientHeight,
    lastRowBottom: last ? +last.bottom.toFixed(1) : null,
    bottomPad: last ? +(r.bottom - last.bottom).toFixed(1) : null,
    inViewport: r.bottom <= window.innerHeight + 0.5,
  };
}
"""


def wait_port(url: str, timeout: int = 60) -> bool:
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            urllib.request.urlopen(url, timeout=1)
            return True
        except Exception:
            time.sleep(0.4)
    return False


def trending_unit_check() -> dict:
    """lib/trending.ts showCount rule with a stubbed views read (no DB in the sandbox)."""
    js = r"""
const ts = require('module').createRequire('/workspace/wheresunny/package.json')('typescript');
const fs = require('fs');
const Module = require('module');
const file = '/workspace/wheresunny/lib/trending.ts';
const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
const stub = {
  'next/cache': { unstable_cache: (fn) => fn },
  './data': { CITY_BY_SLUG: new Map(['bangkok', 'bali-seminyak', 'da-nang', 'paris'].map((s) => [s, { slug: s }])) },
  './views-db': {
    viewsDbConfigured: () => true,
    topCityViews: async () => [
      { slug: 'bangkok', views: 15 },
      { slug: 'bali-seminyak', views: 9 },
      { slug: 'da-nang', views: 1 },
      { slug: 'paris', views: 10 },
    ],
  },
};
const m = new Module(file);
m.filename = file;
m.paths = Module._nodeModulePaths('/workspace/wheresunny/lib');
const orig = Module._load;
Module._load = function (request) { if (Object.prototype.hasOwnProperty.call(stub, request)) return stub[request]; return orig.apply(this, arguments); };
m._compile(out, file);
(async () => {
  const rows = await m.exports.trendingCities();
  console.log(JSON.stringify({ MIN_SHOWN: m.exports.TRENDING_MIN_SHOWN, MIN_COUNT: m.exports.TRENDING_MIN_COUNT_SHOWN, rows }));
})();
"""
    f = TMP / "verify_trending_showcount.cjs"
    f.write_text(js)
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    p = subprocess.run(["node", str(f)], cwd=str(ROOT), env=env, capture_output=True, text=True, timeout=60)
    try:
        return json.loads(p.stdout.strip().splitlines()[-1])
    except Exception:
        return {"error": p.stderr[-400:] or p.stdout[-400:]}


def holiday_state_unit_check() -> dict:
    """lib/holiday-picks.ts holidayDayState — today / now / soon / none across dates."""
    js = r"""
const ts = require('module').createRequire('/workspace/wheresunny/package.json')('typescript');
const fs = require('fs'), Module = require('module'), path = require('path');
function load(file) {
  const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const m = new Module(file); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  const orig = Module._load;
  Module._load = function (req) {
    if (req.startsWith('./') || req.startsWith('../')) {
      const p = path.resolve(path.dirname(file), req);
      for (const c of [p + '.ts', p + '.tsx', p]) if (fs.existsSync(c)) return load(c);
    }
    return orig.apply(this, arguments);
  };
  try { m._compile(out, file); } finally { Module._load = orig; }
  return m.exports;
}
const hp = load('/workspace/wheresunny/lib/holiday-picks.ts');
const f = hp.holidayDayState;
console.log(JSON.stringify({
  today: f('2026-12-25', '2026-12-27', '2026-12-25'),
  nowDay2: f('2027-02-06', '2027-02-14', '2027-02-07'),
  nowLastDay: f('2027-02-06', '2027-02-14', '2027-02-14'),
  ended: f('2027-02-06', '2027-02-14', '2027-02-15'),
  soon1: f('2027-01-01', '2027-01-03', '2026-12-31'),
  soon7: f('2027-01-01', '2027-01-03', '2026-12-25'),
  day8: f('2027-01-01', '2027-01-03', '2026-12-24'),
  empty: f('', '', '2026-12-25'),
}));
"""
    f = TMP / "verify_holiday_daystate.cjs"
    f.write_text(js)
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    p = subprocess.run(["node", str(f)], cwd=str(ROOT), env=env, capture_output=True, text=True, timeout=60)
    try:
        return json.loads(p.stdout.strip().splitlines()[-1])
    except Exception:
        return {"error": p.stderr[-400:] or p.stdout[-400:]}


def main() -> int:
    results: list[tuple[str, bool, str]] = []
    report: dict = {}

    def check(name: str, ok: bool, detail: str = "") -> None:
        results.append((name, bool(ok), detail))
        print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))

    # ---- 0. unit: lib/trending.ts showCount rule -------------------------------------
    tu = trending_unit_check()
    report["trending_unit"] = tu
    rows = tu.get("rows", [])
    by = {r["slug"]: r for r in rows}
    check("trending: TRENDING_MIN_SHOWN 1 유지 (1회 조회 도시도 좌석 유지)", tu.get("MIN_SHOWN") == 1 and "da-nang" in by, f"MIN_SHOWN {tu.get('MIN_SHOWN')} rows {[r['slug'] for r in rows]}")
    check("trending: views<10 → showCount false (9·1회)", by.get("bali-seminyak", {}).get("showCount") is False and by.get("da-nang", {}).get("showCount") is False, json.dumps(rows, ensure_ascii=False))
    check("trending: views>=10 → showCount true (15·10회)", by.get("bangkok", {}).get("showCount") is True and by.get("paris", {}).get("showCount") is True, json.dumps(rows, ensure_ascii=False))
    check("trending: 숫자는 보존(views 유지)", by.get("bali-seminyak", {}).get("views") == 9, str(by.get("bali-seminyak")))

    # ---- 0b. unit: holidayDayState (today / now / soon / none) ---------------------- 
    hs = holiday_state_unit_check()
    report["holiday_state_unit"] = hs
    check("holidayDayState: start 당일 → today", hs.get("today") == "today", str(hs))
    check("holidayDayState: 기간 안(둘째 날·마지막 날) → now", hs.get("nowDay2") == "now" and hs.get("nowLastDay") == "now", str(hs))
    check("holidayDayState: 기간 끝난 뒤 → null", hs.get("ended") is None and hs.get("day8") is None and hs.get("empty") is None, str(hs))
    check("holidayDayState: 1~7일 전 → soon", hs.get("soon1") == "soon" and hs.get("soon7") == "soon", str(hs))

    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open(str(TMP / "ws-home-search-polish-server.log"), "w")
    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"],
        cwd=str(ROOT), env=env, stdout=log, stderr=subprocess.STDOUT,
    )
    if not wait_port(f"{BASE}/robots.txt"):
        print("server did not start", file=sys.stderr)
        server.terminate()
        return 1

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            def new_ctx(locale: str, cc: str):
                return browser.new_context(viewport={"width": 360, "height": 800}, device_scale_factor=2, locale=locale, extra_http_headers={"x-vercel-ip-country": cc})

            def open_page(ctx, url: str):
                page = ctx.new_page()
                errs: list[str] = []
                net: list[str] = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
                page.on("response", lambda r: net.append(f"{r.status} {r.url}") if r.status >= 400 else None)
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.route("**/_vercel/insights/script.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body=""))
                page.goto(BASE + url, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 500)); }")
                return page, errs, net

            def bad(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            # ============================================================ KO home (fold)
            ctx = new_ctx("ko-KR", "KR")
            page, errs, net = open_page(ctx, "/ko")
            g = page.evaluate(HOME_JS)
            report["ko_home"] = {"geom": g, "errs": errs, "net": net}
            ck = next((c for c in g["clusters"] if c["title"] == "크리스마스"), None)
            ny = next((c for c in g["clusters"] if c["title"] == "새해"), None)
            seol = next((c for c in g["clusters"] if c["title"] == "설 연휴"), None)
            check("ko home: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("ko home: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("ko home: 360px 가로 넘침 0", g["docW"] == g["W"] and g["overCount"] == 0, f"{g['docW']} vs {g['W']} / {json.dumps(g['over'][:3], ensure_ascii=False)}")
            check("A-3 ko: 히어로 2행 `가장 맑을 때 떠나요` (마침표 없음)", g["h1Lines"] == ["비 오는 주간 피해,", "가장 맑을 때 떠나요"], str(g["h1Lines"]))
            check("A-1 ko: 크리스마스 = `오늘 출발` (today, daysLeft 0)", ck is not None and ck["tag"] is not None and ck["tag"]["text"] == "오늘 출발" and ck["tag"]["daysLeft"] == "0" and ck["tag"]["kind"] == "today", json.dumps(ck["tag"] if ck else None, ensure_ascii=False))
            check("A-1 ko: 새해 = `임박` (soon, daysLeft 7, 기존 유지)", ny is not None and ny["tag"] is not None and ny["tag"]["text"] == "임박" and ny["tag"]["daysLeft"] == "7" and ny["tag"]["kind"] == "soon", json.dumps(ny["tag"] if ny else None, ensure_ascii=False))
            check("A-1 ko: 설 연휴 = 태그 없음(아직 임박 아님)", seol is not None and seol["tag"] is None, json.dumps(seol["tag"] if seol else None, ensure_ascii=False))
            seol_bottom = seol["bottom"] if seol else 9999
            check("A-3 ko: `설 연휴` 행(연차 3일 → 9일 포함) 하단 ≤ 800px 첫 화면 안", seol is not None and seol_bottom <= 800 and seol["lines"][-1]["bottom"] <= 800 and "9일" in seol["lines"][-1]["text"], f"bottom {seol_bottom} lastLine {seol['lines'][-1] if seol else None}")
            check("A-3 ko: 티커 표시된 상태에서도 측정(티커 높이 46)", g["ticker"] is not None and abs(g["ticker"]["h"] - 46) < 0.6, str(g["ticker"]))
            check("A-2 ko: 티커 1위(15회) `15명 확인` 표시", g["tickerRow"] is not None and "15명 확인" in g["tickerRow"], str(g["tickerRow"]))
            # wait for the slide to item 2 (9 views → no count) and capture the fold there:
            # the brief's fold shot carries `맑은 시기 보기`
            page.wait_for_timeout(3400)
            g2 = page.evaluate(HOME_JS)
            report["ko_home_slide2"] = g2["tickerRow"]
            check("A-2 ko: 10명 미만(9회) 티커 → `· 맑은 시기 보기` (숫자 숨김)", g2["tickerRow"] is not None and "맑은 시기 보기" in g2["tickerRow"] and "9명" not in g2["tickerRow"] and "명 확인" not in g2["tickerRow"], str(g2["tickerRow"]))
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(120)
            page.screenshot(path=str(OUT / "ko-home-360-fold.png"))
            print(f"shot ko-home-360-fold.png (설 연휴 bottom {seol_bottom}, ticker {g2['tickerRow']})")

            # ============================================================ KO search `프`
            page.evaluate("() => window.scrollTo(0, 0)")
            page.click('[data-capsule-input]')
            page.keyboard.type("프")
            page.wait_for_timeout(350)
            s = page.evaluate(SEARCH_JS, "ws-capsule-results")
            ov = page.evaluate(HOME_JS)
            report["ko_search_fr"] = s
            check("B-4 ko `프`: 결과 6개", s is not None and len(s["rows"]) == 6, str(len(s["rows"]) if s else None))
            check("B-4 ko `프`: 1위 = 파리(paris)", s is not None and len(s["rows"]) > 0 and s["rows"][0]["text"].startswith("파리 프랑스"), str(s["rows"][0]["text"] if s and s["rows"] else None))
            check("B-4 ko `프`: 2위 = 프라하 (프랑스 도시들보다 인지도 순)", s is not None and len(s["rows"]) > 1 and s["rows"][1]["text"].startswith("프라하"), str(s["rows"][1]["text"] if s and len(s["rows"]) > 1 else None))
            check("B-5: 상단 1줄 헤더 `도시 최적기`", s is not None and s["header"] == "도시 최적기", str(s["header"] if s else None))
            check("B-6: 행마다 반복되던 `최적기` 라벨 제거", s is not None and all(not r["hasBestLabel"] for r in s["rows"]), str([r["hasBestLabel"] for r in s["rows"]] if s else None))
            hits0 = s["rows"][0]["hits"] if s and s["rows"] else []
            hits1 = s["rows"][1]["hits"] if s and len(s["rows"]) > 1 else []
            check("B-6: 1위 행 `프랑스`의 `프` 앰버(#B45309)·extrabold 하이라이트", any(h["t"] == "프" and h["color"] == "rgb(180, 83, 9)" and h["weight"] == "800" for h in hits0), json.dumps(hits0, ensure_ascii=False))
            check("B-6: 2위 행 도시명 `프라하`의 `프` 하이라이트", any(h["t"] == "프" and h["color"] == "rgb(180, 83, 9)" and h["weight"] == "800" for h in hits1), json.dumps(hits1, ensure_ascii=False))
            check("B-5: 드롭다운 그림자 0 16px 40px rgba(15,23,42,0.16)", s is not None and "rgba(15, 23, 42, 0.16) 0px 16px 40px" in s["boxShadow"], str(s["boxShadow"] if s else None))
            check("B-5: 배경 완전 불투명 흰색", s is not None and s["background"] == "rgb(255, 255, 255)", str(s["background"] if s else None))
            check("B-5: 6개 모두 스크롤 없이 표시·하단 경계 정리(패널 padding 4px)", s is not None and s["scrollH"] <= s["clientH"] + 1 and abs(s["bottomPad"] - 4) <= 1.0, f"scroll {s['scrollH'] if s else None}/{s['clientH'] if s else None} bottomPad {s['bottomPad'] if s else None}")
            check("B-5: 드롭다운이 360×800 뷰포트 안에 전체 표시", s is not None and s["inViewport"], str(s["box"] if s else None))
            check("B-5: 행 높이 52~60px (py 10.5)", s is not None and all(52 <= r["h"] <= 60 for r in s["rows"]), str([r["h"] for r in s["rows"]] if s else None))
            bh = s["behind"] if s else None
            check(
                "B-5: 드롭다운 하단이 뒤쪽 `새해 1/1` 줄을 완전히 덮고 `설 연휴` 제목 위 흰 여백에 떨어짐",
                bh is not None and bh["covered"] and bh["clean"],
                json.dumps(bh, ensure_ascii=False) + (f" boxBottom {s['box']['b']}" if s else ""),
            )
            check("ko search: 가로 넘침 0", ov["docW"] == ov["W"] and ov["overCount"] == 0, f"{ov['docW']} vs {ov['W']}")
            page.screenshot(path=str(OUT / "ko-search-fr-360.png"))
            print("shot ko-search-fr-360.png")
            # Enter picks the highlighted (Paris) row
            page.keyboard.press("Enter")
            page.wait_for_timeout(900)
            url_after = page.url
            check("B-4 ko `프` Enter → /ko/city/paris", "/ko/city/paris" in url_after, url_after)
            page.close()

            # ============================================================ KO overlay (header sheet, same ranker + highlight)
            page, errs, net = open_page(ctx, "/ko/city/honolulu")
            page.click('button[aria-label="도시 검색"]')
            page.wait_for_timeout(250)
            page.keyboard.type("프")
            page.wait_for_timeout(350)
            so = page.evaluate(SEARCH_JS, "ws-search-results")
            report["ko_overlay_fr"] = so
            check("B-4 overlay `프`: 1위 = 파리", so is not None and len(so["rows"]) > 0 and so["rows"][0]["text"].startswith("1 파리"), str(so["rows"][0]["text"] if so and so["rows"] else None))
            check("B-4 overlay `프`: 2위 = 프라하 (캡슐과 같은 순서)", so is not None and len(so["rows"]) > 1 and "프라하" in so["rows"][1]["text"], str(so["rows"][1]["text"] if so and len(so["rows"]) > 1 else None))
            check("B-6 overlay: 상단 헤더 `도시 최적기`", so is not None and so["header"] == "도시 최적기", str(so["header"] if so else None))
            check("B-6 overlay: 행별 `최적기` 라벨 제거", so is not None and all(not r["hasBestLabel"] for r in so["rows"]), str([r["hasBestLabel"] for r in so["rows"]] if so else None))
            check("B-6 overlay: 앰버 하이라이트(1·2위 행)", so is not None and len(so["rows"]) > 1 and any(h["t"] == "프" and h["color"] == "rgb(180, 83, 9)" and h["weight"] == "800" for h in so["rows"][0]["hits"]) and any(h["t"] == "프" and h["color"] == "rgb(180, 83, 9)" and h["weight"] == "800" for h in so["rows"][1]["hits"]), json.dumps([so["rows"][0]["hits"], so["rows"][1]["hits"]] if so else None, ensure_ascii=False))
            check("overlay: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            page.screenshot(path=str(OUT / "ko-search-fr-overlay-360.png"))
            print("shot ko-search-fr-overlay-360.png")
            page.close()

            # ============================================================ EN home (fold)
            ctx_en = new_ctx("en-US", "US")
            page, errs, net = open_page(ctx_en, "/")
            ge = page.evaluate(HOME_JS)
            report["en_home"] = {"geom": ge, "errs": errs, "net": net}
            ckx = next((c for c in ge["clusters"] if c["title"] and "Christmas" in c["title"]), None)
            check("en home: 콘솔/페이지 에러 0", len(bad(errs)) == 0, str(bad(errs)[:3]))
            check("en home: 4xx 응답 0", len(net) == 0, str(net[:4]))
            check("en home: 360px 가로 넘침 0", ge["docW"] == ge["W"] and ge["overCount"] == 0, f"{ge['docW']} vs {ge['W']} / {json.dumps(ge['over'][:3], ensure_ascii=False)}")
            check("A-3 en: 히어로 2행 `Travel when it’s clearest` (마침표 없음)", ge["h1Lines"] == ["Skip the rainy weeks.", "Travel when it’s clearest"], str(ge["h1Lines"]))
            check("A-1 en: Christmas = `Today` 태그", ckx is not None and ckx["tag"] is not None and ckx["tag"]["text"] == "Today" and ckx["tag"]["kind"] == "today" and ckx["tag"]["daysLeft"] == "0", json.dumps(ckx["tag"] if ckx else None, ensure_ascii=False))
            check("A-2 en: 티커 1위(15회) `15 checked`", ge["tickerRow"] is not None and "15 checked" in ge["tickerRow"], str(ge["tickerRow"]))
            page.evaluate("() => window.scrollTo(0, 0)")
            page.screenshot(path=str(OUT / "en-home-360-fold.png"))
            print("shot en-home-360-fold.png")
            page.wait_for_timeout(3400)
            ge2 = page.evaluate(HOME_JS)
            report["en_home_slide2"] = ge2["tickerRow"]
            check("A-2 en: 10명 미만(9회) → `· See best time`", ge2["tickerRow"] is not None and "See best time" in ge2["tickerRow"] and "9 checked" not in ge2["tickerRow"], str(ge2["tickerRow"]))
            page.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except Exception:
            server.kill()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} PASS")
    (OUT / "verify-report.json").write_text(json.dumps({"results": [{"name": n, "ok": ok, "detail": d} for n, ok, d in results], "report": report}, ensure_ascii=False, indent=1))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
