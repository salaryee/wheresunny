#!/usr/bin/env python3
"""Playwright verification + captures for WhereSunny v10.2 local design (2026-12-24).

v10.2 (on design/v10-unified-holiday-and-detail, base 8e68529):
  · home holiday card — the `1위 {국기} {도시}` preview is gone on every line; each
    row is ONE line: `2/6(토)–9(화)` + `4일` / `2/6(토)–14(일) · 연차 3일` + amber `9일`
    / `5/1(토)–3(월) · 노동절` + `3일`; subtitle tells what the tap opens (20곳).
  · city detail — `(6주차)` grid number and the `선택한 주간` tag are gone; the
    selected week's heading is a value sentence from its own grade + diurnal swing
    (`2월 1주, 비는 적고 일교차만 챙기세요` · `2월 1주, 우산과 방수 신발 챙기세요`),
    the summary and three section titles are value-first.
  · home rolling ticker (필님 승인 추가) — 46 px bar, 13 px tag, 14 px row,
    `1 🇹🇭 방콕 · 15명 확인 ›` (no country in KO, short tail).

Screenshots -> downloads/wheresunny-v10-2-preview/
Usage: python3 scripts/verify_v10_2.py [--port 3154]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-v10-2-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3154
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

VISIBLE_TEXT = r"""
() => {
  // visible text only — closed <details> (the folded deep body) is skipped
  const parts = [];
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
    parts.push(t);
  }
  return parts.join(' | ');
}
"""

HOME_CHECK = r"""
() => {
  const sec = document.querySelector('[data-holiday-unified]');
  if (!sec) return { exists: false };
  const lines = Array.from(sec.querySelectorAll('[data-holiday-cluster] [data-holiday-line]')).map((li) => {
    const cluster = li.closest('[data-holiday-cluster]');
    const main = li.querySelector('[data-holiday-line-main]');
    const badge = li.querySelector('[data-holiday-line-days]');
    const a = li.querySelector('a');
    return {
      cluster: cluster.getAttribute('data-holiday-cluster'),
      clusterTitle: (cluster.querySelector('[data-holiday-cluster-title]') || {}).textContent || '',
      kind: li.getAttribute('data-holiday-line'),
      leave: li.getAttribute('data-leave-days'),
      days: li.getAttribute('data-days'),
      main: main ? main.textContent.trim() : null,
      mainClipped: main ? main.scrollWidth > main.clientWidth + 0.5 : null,
      badge: badge ? badge.textContent.trim() : null,
      badgeAmber: badge ? badge.getAttribute('data-amber') : null,
      badgeBg: badge ? getComputedStyle(badge).backgroundColor : null,
      badgeColor: badge ? getComputedStyle(badge).color : null,
      badgeFs: badge ? parseFloat(getComputedStyle(badge).fontSize) : null,
      topNodes: li.querySelectorAll('[data-holiday-top]').length,
      lineCount: li.querySelectorAll('span').length,
      rowH: Math.round(a.getBoundingClientRect().height),
      href: a ? a.getAttribute('href') : null,
      visible: li.getBoundingClientRect().height > 0,
    };
  });
  const sub = sec.querySelector('p');
  const more = sec.querySelector('[data-more="holiday"]');
  return {
    exists: true,
    sub: sub ? sub.textContent.trim() : null,
    clusterTotal: sec.querySelectorAll('[data-holiday-cluster]').length,
    lineTotal: lines.length,
    topNodes: sec.querySelectorAll('[data-holiday-top]').length,
    topRankText: sec.innerText.includes('1위'),
    moreLabel: more ? more.textContent.trim() : null,
    lines,
  };
}
"""

TICKER_CHECK = r"""
() => {
  const box = document.querySelector('[data-hero-ticker] > div');
  if (!box) return { exists: false };
  const tag = box.querySelector(':scope > span');
  const rows = Array.from(box.querySelectorAll('a'));
  const row = rows.find((a) => !a.getAttribute('aria-hidden')) || rows[0];
  const spans = row ? Array.from(row.querySelectorAll('span')) : [];
  const city = spans.find((s) => s.className.includes('truncate'));
  const tail = spans.find((s) => (s.textContent || '').includes('확인') || (s.textContent || '').includes('checked'));
  const fs = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) : null);
  return {
    exists: true,
    h: box.getBoundingClientRect().height,
    tagText: tag ? tag.textContent.trim() : null,
    tagFs: fs(tag),
    rowText: row ? row.innerText.replace(/\n+/g, ' ').trim() : null,
    rowFs: fs(spans.find((s) => s.textContent.includes('방콕') || s.textContent.includes('확인') || s.textContent.includes('checked'))),
    cityTruncated: city ? city.scrollWidth > city.clientWidth + 0.5 : null,
    tailText: tail ? tail.textContent.trim() : null,
    tailFs: fs(tail),
    rowClippedRight: row ? Math.round(row.getBoundingClientRect().right - box.getBoundingClientRect().right) : null,
    boxW: Math.round(box.getBoundingClientRect().width),
    rows: rows.length,
  };
}
"""

CITY_PAGE = r"""
() => {
  const g = document.querySelector('[data-city-guide]');
  const wp = document.querySelector('[data-week-panel]');
  const q = (sel) => { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  const body = document.body.innerText;
  // visible-only text (closed deep body excluded)
  const parts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = (n.textContent || '').trim();
    if (!t || !n.parentElement) continue;
    const el = n.parentElement;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('details:not([open])')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    parts.push(t);
  }
  const vis = parts.join(' ');
  return {
    exists: !!g,
    mode: g ? g.getAttribute('data-city-mode') : null,
    month: g ? g.getAttribute('data-guide-month') : null,
    summary: q('[data-city-guide-summary]'),
    facts: q('[data-city-guide-facts]'),
    rankline: q('[data-city-guide-rankline]'),
    weekRankTitle: q('[data-week-rank-title]'),
    weekPanelWeek: wp ? wp.getAttribute('data-week') : null,
    weekTitle: q('[data-week-title]'),
    weekNote: q('[data-week-note]'),
    weekDates: (() => { const h = document.querySelector('[data-week-title]'); const p = h ? h.nextElementSibling : null; return p ? p.textContent.replace(/\s+/g, ' ').trim() : null; })(),
    panelTagGone: !vis.includes('선택한 주간'),
    gridWeekNo: (vis.match(/\(\d+주차\)/g) || []),
    gridWeekNoAny: /6주차|1주차|주차\)/.test(vis),
    shiftTitle: q('[data-shift-card] h2'),
    monthRankTitle: q('[data-month-rank-block] h2'),
    monthRankSub: q('[data-month-rank-block] span'),
    monthRankCount: document.querySelectorAll('[data-month-rank-item]').length,
    weekRankCount: document.querySelectorAll('[data-week-rank-item]').length,
    altCard: !!document.querySelector('[data-week-alts]'),
    altRows: document.querySelectorAll('[data-week-alts] a').length,
    altTitle: q('[data-week-alts] h2'),
    datePlusDecade: ('2027년 2월 5일(금) ~ 2월 11일(목) · 10년 평균' === ((() => { const h = document.querySelector('[data-week-title]'); const p = h ? h.nextElementSibling : null; return p ? p.textContent.replace(/\s+/g, ' ').trim() : null; })())),
    bothDecadeAndNotDaily: Array.from(document.querySelectorAll('[data-week-panel] *')).some((e) => e.children.length === 0 && e.textContent.includes('10년 평균') && e.textContent.includes('일별 예보 아님')),
    url: location.href,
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


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-v10-2-server.log", "w")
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

            def new_ctx(width=1280, height=900, dsf=1, locale="ko-KR", cc="KR"):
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
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 350)); }")
                return page, errs, net

            def app_errs(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            def snap(page, name):
                page.evaluate("() => { let s = document.getElementById('__snap_static'); if (!s) { s = document.createElement('style'); s.id = '__snap_static'; s.textContent = 'header.sticky{position:relative !important;top:auto !important} *,*::before,*::after{animation-play-state:paused !important}'; document.head.appendChild(s); } }")
                page.wait_for_timeout(120)
                page.screenshot(path=str(OUT / name), full_page=True)
                page.evaluate("() => { const s = document.getElementById('__snap_static'); if (s) s.remove(); }")

            # ------------------------------------------------------------ 1. HOME PC 1280
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            hl = page.evaluate(HOME_CHECK)
            tk = page.evaluate(TICKER_CHECK)
            vt = page.evaluate(VISIBLE_TEXT)
            report["home_pc"] = {"measure": m, "holiday": {k: hl[k] for k in hl if k != "lines"}, "lines": hl.get("lines"), "ticker": tk, "errs": app_errs(errs), "net": net[:5]}
            check("home pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("home pc: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("home pc: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("home pc: `1위` text 0건 (holiday card + whole visible page)", hl.get("topRankText") is False and "1위" not in vt and hl.get("topNodes") == 0, json.dumps({"card": hl.get("topRankText"), "nodes": hl.get("topNodes")}, ensure_ascii=False))
            check("home pc: subtitle = 연휴를 누르면 비 걱정 없는 20곳을 보여줘요.", hl.get("sub") == "연휴를 누르면 비 걱정 없는 20곳을 보여줘요.", str(hl.get("sub")))
            snap(page, "ko-home-pc-1280.png")
            if hl.get("moreLabel") == "1년치 전체 보기":
                page.click('[data-more="holiday"]')
                page.wait_for_timeout(250)
                hl_all = page.evaluate(HOME_CHECK)
                report["home_pc"]["lines_expanded"] = hl_all["lines"]
                check("home pc: 1년치 전체 보기 expands every cluster", hl_all["clusterTotal"] > hl_all["lineTotal"] // 2 and all(l["visible"] for l in hl_all["lines"]), str(len(hl_all["lines"])))
            else:
                hl_all = hl
            lines = hl_all["lines"]
            by_key = {(l["cluster"], l["leave"]): l for l in lines}
            report["home_pc"]["lines"] = lines

            # row structure — one line, weekday range left, days right, no clipped text
            check("home pc: every line is one clipped-free row (main not truncated, single line text)", all(l["mainClipped"] is False for l in lines), json.dumps([l["main"] for l in lines if l["mainClipped"]], ensure_ascii=False)[:300])
            check("home pc: no `1위` preview node left on any line", all(l["topNodes"] == 0 for l in lines))
            seollal4 = by_key.get(("holiday-2027-02-06", "0"))
            seollal9 = by_key.get(("holiday-2027-02-06", "3"))
            check("home pc: 설 연휴 natural = `2/6(토)–9(화)` + `4일` (not amber)", bool(seollal4) and seollal4["main"] == "2/6(토)–9(화)" and seollal4["badge"] == "4일" and seollal4["badgeAmber"] == "0", json.dumps(seollal4, ensure_ascii=False)[:300])
            check("home pc: 설 연휴 bridge = `2/6(토)–14(일) · 연차 3일` + amber `9일`", bool(seollal9) and seollal9["main"] == "2/6(토)–14(일) · 연차 3일" and seollal9["badge"] == "9일" and seollal9["badgeAmber"] == "1" and seollal9["badgeBg"] not in ("rgba(0, 0, 0, 0)", "transparent"), json.dumps(seollal9, ensure_ascii=False)[:400])
            children = next((l for l in lines if "어린이날" in l["clusterTitle"] and l["leave"] == "0"), None)
            check("home pc: 어린이날 natural = `5/1(토)–3(월) · 노동절` + `3일`", bool(children) and children["main"] == "5/1(토)–3(월) · 노동절" and children["badge"] == "3일" and children["badgeAmber"] == "0", json.dumps(children, ensure_ascii=False)[:300])
            check("home pc: every line has a day badge (N일) and a holiday detail href", all(l["badge"] and re.fullmatch(r"\d+일", l["badge"] or "") and l["href"] and "/holiday/" in l["href"] for l in lines), json.dumps([(l["main"], l["badge"], l["href"]) for l in lines if not l["badge"]], ensure_ascii=False)[:300])
            check("home pc: 5+ day rows amber, shorter rows plain", all((l["badgeAmber"] == "1") == (int(l["days"]) >= 5) for l in lines), json.dumps([(l["days"], l["badgeAmber"]) for l in lines if (l["badgeAmber"] == "1") != (int(l["days"]) >= 5)], ensure_ascii=False))
            # ticker — PC
            check("home pc ticker: 46px bar, 13px tag, 14px row", abs(tk["h"] - 46) < 0.6 and abs(tk["tagFs"] - 13) < 0.2 and abs((tk["rowFs"] or 0) - 14) < 0.2, json.dumps(tk, ensure_ascii=False)[:300])
            check("home pc ticker: `인기` + `1 방콕 · 15명 확인` (country omitted)", tk.get("tagText") == "인기" and "방콕" in (tk.get("rowText") or "") and "태국" not in (tk.get("rowText") or "") and "15명 확인" in (tk.get("rowText") or "") and "최근" not in (tk.get("rowText") or ""), json.dumps(tk, ensure_ascii=False)[:300])

            # interaction: clicking a holiday line opens its detail page on ?leave=
            link_href = seollal9["href"] if seollal9 else None
            if link_href:
                page.click('[data-holiday-cluster="holiday-2027-02-06"] [data-leave-days="3"] a')
                try:
                    page.wait_for_url("**/ko/holiday/**", timeout=8000)
                except Exception:
                    pass
                page.wait_for_load_state("networkidle")
                report["home_pc"]["clicked_url"] = page.url
                check("home pc: holiday line click opens /ko/holiday/... ?leave=3", "/ko/holiday/holiday-2027-02-06" in page.url and "leave=3" in page.url, page.url)
            ctx.close()

            # ------------------------------------------------------------ 2. HOME MOBILE 360
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            hl = page.evaluate(HOME_CHECK)
            tk = page.evaluate(TICKER_CHECK)
            report["home_mobile"] = {"measure": m, "holiday": {k: hl[k] for k in hl if k != "lines"}, "lines": hl.get("lines"), "ticker": tk, "errs": app_errs(errs), "net": net[:5]}
            check("home mobile: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("home mobile 360: no horizontal overflow", m["docW"] == m["W"] and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "over": m["over"]}, ensure_ascii=False)[:400])
            check("home mobile 360: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            vis_m = [l for l in hl.get("lines", []) if l["visible"]]
            check("home mobile 360: every visible line is one clipped-free row (no wrap/no ellipsis)", len(vis_m) >= 5 and all(l["mainClipped"] is False for l in vis_m), json.dumps([l["main"] for l in vis_m if l["mainClipped"]], ensure_ascii=False)[:300])
            check("home mobile 360: ticker row fits 360 whole (no ellipsis, no right spill)", tk.get("exists") and tk.get("cityTruncated") is False and (tk.get("rowClippedRight") or 0) <= 1, json.dumps(tk, ensure_ascii=False)[:400])
            check("home mobile 360 ticker: 46px bar, 13px tag, 14px row, `1 방콕 · 15명 확인`", abs(tk["h"] - 46) < 0.6 and abs(tk["tagFs"] - 13) < 0.2 and abs((tk["rowFs"] or 0) - 14) < 0.2 and "방콕 · 15명 확인" in (tk.get("rowText") or ""), json.dumps(tk, ensure_ascii=False)[:400])
            snap(page, "ko-home-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 3. TICKER EN (360) — `15 checked` at 14px, no overflow
            ctx = new_ctx(360, 780, 2, locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/")
            m = page.evaluate(MEASURE)
            tk = page.evaluate(TICKER_CHECK)
            report["home_en_mobile"] = {"measure": m, "ticker": tk, "errs": app_errs(errs)}
            check("home EN 360: no app errors / no overflow / text<12", not app_errs(errs) and m["docW"] == m["W"] and len(m["small"]) == 0, json.dumps({"docW": m["docW"], "small": m["small"]}, ensure_ascii=False)[:300])
            check("home EN 360 ticker: `Hot`, `15 checked`, 14px, fits without ellipsis", tk.get("tagText") == "Hot" and "15 checked" in (tk.get("rowText") or "") and abs((tk.get("rowFs") or 0) - 14) < 0.2 and tk.get("cityTruncated") is False and (tk.get("rowClippedRight") or 0) <= 1, json.dumps(tk, ensure_ascii=False)[:400])
            ctx.close()

            # ------------------------------------------------------------ 4. CITY MODE A — tokyo Feb (mobile 360)
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko/city/tokyo?m=2")
            m = page.evaluate(MEASURE)
            cp = page.evaluate(CITY_PAGE)
            report["city_tokyo_feb_mobile"] = {"measure": m, "page": cp, "errs": app_errs(errs), "net": net[:5]}
            check("city tokyo 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city tokyo 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("city tokyo 360: `(6주차)` / grid week no = 0, `선택한 주간` gone", len(cp["gridWeekNo"]) == 0 and not cp["gridWeekNoAny"] and cp["panelTagGone"], json.dumps({"no": cp["gridWeekNo"], "gone": cp["panelTagGone"]}, ensure_ascii=False))
            check("city tokyo 360: week heading = `2월 1주, 비는 적고 일교차만 챙기세요`", cp["weekTitle"] == "2월 1주, 비는 적고 일교차만 챙기세요", str(cp["weekTitle"]))
            check("city tokyo 360: date line = `2027년 2월 5일(금) ~ 2월 11일(목) · 10년 평균`", cp["weekDates"] == "2027년 2월 5일(금) ~ 2월 11일(목) · 10년 평균", str(cp["weekDates"]))
            check("city tokyo 360: top note = `일별 예보 아님` and no duplicated `10년 평균 · 일별 예보 아님`", cp["weekNote"] == "일별 예보 아님" and cp["bothDecadeAndNotDaily"] is False, json.dumps({"note": cp["weekNote"], "both": cp["bothDecadeAndNotDaily"]}, ensure_ascii=False))
            check("city tokyo 360: summary = `도쿄 2월, 비 걱정 없이 다녀오기 좋아요`", cp["summary"] == "도쿄 2월, 비 걱정 없이 다녀오기 좋아요", str(cp["summary"]))
            check("city tokyo 360: section titles — `2월엔 이 주가 가장 맑아요` / `날짜를 조금 옮기면 더 맑을까요?` / `언제 가면 가장 맑을까요?`", cp["weekRankTitle"] == "2월엔 이 주가 가장 맑아요" and cp["shiftTitle"] == "날짜를 조금 옮기면 더 맑을까요?" and cp["monthRankTitle"] == "언제 가면 가장 맑을까요?" and cp["monthRankSub"] == "1~12월 · 눌러서 전환", json.dumps({k: cp[k] for k in ["weekRankTitle", "shiftTitle", "monthRankTitle", "monthRankSub"]}, ensure_ascii=False))
            check("city tokyo 360: month ranking 12 rows / week ranking 4–5 rows / panel week 6", cp["monthRankCount"] == 12 and 4 <= cp["weekRankCount"] <= 5 and cp["weekPanelWeek"] == "6", json.dumps({k: cp[k] for k in ["monthRankCount", "weekRankCount", "weekPanelWeek"]}))
            snap(page, "ko-city-tokyo-feb-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 5. rainy week /ko/city/bali-seminyak/w/6 (mobile 360)
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko/city/bali-seminyak/w/6")
            m = page.evaluate(MEASURE)
            cp = page.evaluate(CITY_PAGE)
            report["city_bali_w6_mobile"] = {"measure": m, "page": cp, "errs": app_errs(errs), "net": net[:5]}
            check("city bali 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city bali 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("city bali 360: `(6주차)` / grid week no = 0, `선택한 주간` gone", len(cp["gridWeekNo"]) == 0 and not cp["gridWeekNoAny"] and cp["panelTagGone"], json.dumps({"no": cp["gridWeekNo"], "gone": cp["panelTagGone"]}, ensure_ascii=False))
            check("city bali 360: week heading = `2월 1주, 우산과 방수 신발 챙기세요`", cp["weekTitle"] == "2월 1주, 우산과 방수 신발 챙기세요", str(cp["weekTitle"]))
            check("city bali 360: summary wet copy (`비가 잦아 다른 곳을 추천해요` if Feb is wet)", "발리" in (cp["summary"] or "") and ("비가 잦아 다른 곳을 추천해요" in (cp["summary"] or "") or "무난하게" in (cp["summary"] or "")), str(cp["summary"]))
            check("city bali 360: wet-week alternatives card kept (2 places)", cp["altCard"] and cp["altRows"] == 2, json.dumps({"alt": cp["altCard"], "rows": cp["altRows"], "title": cp["altTitle"]}, ensure_ascii=False))
            check("city bali 360: section titles value-first", cp["weekRankTitle"] == "2월엔 이 주가 가장 맑아요" and cp["shiftTitle"] == "날짜를 조금 옮기면 더 맑을까요?" and cp["monthRankTitle"] == "언제 가면 가장 맑을까요?", json.dumps({k: cp[k] for k in ["weekRankTitle", "shiftTitle", "monthRankTitle"]}, ensure_ascii=False))
            snap(page, "ko-city-bali-w6-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 6. CITY MODE B — /ko/city/tokyo (summary + heading)
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko/city/tokyo")
            cp = page.evaluate(CITY_PAGE)
            report["city_tokyo_mode_b"] = {"page": cp, "errs": app_errs(errs)}
            check("city tokyo mode B: summary = `도쿄는 1월에 가야 가장 맑아요`", cp["summary"] == "도쿄는 1월에 가야 가장 맑아요", str(cp["summary"]))
            check("city tokyo mode B: week heading is a value sentence, no `(1주차)`", (cp["weekTitle"] or "").startswith("1월 1주, ") and not cp["gridWeekNoAny"], str(cp["weekTitle"]))
            check("city tokyo mode B: week rank title = `1월엔 이 주가 가장 맑아요`", cp["weekRankTitle"] == "1월엔 이 주가 가장 맑아요", str(cp["weekRankTitle"]))
            ctx.close()

            # ------------------------------------------------------------ 7. existing SEO URLs
            for path, expect in [
                ("/sitemap.xml", 200),
                ("/ads.txt", 200),
                ("/ko/city/tokyo", 200),
                ("/ko/city/tokyo/w/6", 200),
                ("/ko/city/tokyo/m/2", 200),
                ("/city/tokyo", 200),
                ("/city/tokyo/w/6", 200),
                ("/city/tokyo/m/2", 200),
                ("/ko/city/bali-seminyak/w/6", 200),
                ("/ko/holiday/holiday-2027-02-06?leave=3", 200),
            ]:
                try:
                    with urllib.request.urlopen(BASE + path, timeout=20) as r:
                        code = r.status
                        body = r.read(400000).decode("utf-8", "ignore")
                except Exception as e:  # noqa
                    code = getattr(e, "code", 0)
                    body = ""
                ok = code == expect
                if path == "/sitemap.xml":
                    ok = ok and "/ko/city/tokyo" in body
                if path in ("/ko/city/tokyo", "/ko/city/tokyo/w/6", "/ko/city/tokyo/m/2"):
                    ok = ok and "data-week-title" in body and "(6주차)" not in body and "(1주차)" not in body and "선택한 주간" not in body
                if path == "/ko/city/tokyo/m/2":
                    ok = ok and "비는 적고 일교차만 챙기세요" in body and "2월엔 이 주가 가장 맑아요" in body and "날짜를 조금 옮기면 더 맑을까요?" in body and "언제 가면 가장 맑을까요?" in body
                if path == "/ko/city/tokyo":
                    ok = ok and "도쿄는 1월에 가야 가장 맑아요" in body
                check(f"seo url: {path} -> {expect}", ok, f"got {code}")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except Exception:
            server.kill()

    passed = sum(1 for _, ok, _ in checks if ok)
    failed = len(checks) - passed
    report["summary"] = {"passed": passed, "failed": failed, "checks": [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]}
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(f"\n==== v10.2 verification: {passed} PASS / {failed} FAIL ====")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
