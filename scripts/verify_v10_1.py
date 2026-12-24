#!/usr/bin/env python3
"""Playwright verification + captures for WhereSunny v10.1 local design (2026-12-24).

v10.1 (on design/v10-unified-holiday-and-detail, base 9f06462):
  · city — the `언제 가면 좋을까요?` (52-week chart / monthly summary) block and the
    `{도시} 인기 날씨 비교` list are gone; what is left is ordered by the entry question:
      mode A (목적지+월):  summary → 주차 순위 → 선택한 주간 → (±우기 대안) → 1~2주 이동 → 12개월 순위
      mode B (목적지만):   summary → 12개월 순위 → 주차 순위 → 선택한 주간 → (±우기 대안) → 1~2주 이동
  · home — every `1위` preview line matches the first row of the holiday detail page it
    links to (same computeHolidayPicks: 239 cities, span mean, flight-share penalty).

Screenshots -> downloads/wheresunny-v10-1-preview/
Usage: python3 scripts/verify_v10_1.py [--port 3153]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-v10-1-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3153
BASE = f"http://127.0.0.1:{PORT}"

# v10 (9f06462) baselines measured by scripts/verify_v10.py on the same 360 viewport
V10_TOKYO_FEB_MOBILE_DOC_H = 2845
V10_TOKYO_ONLY_PC_DOC_H = 2837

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
    if (el.closest('[data-leave-tabs]') || el.closest('[data-month-chips]')) return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 20) });
    }
  });
  return { docW: doc.scrollWidth, W, docH: doc.scrollHeight, small: small.slice(0, 8), over: over.slice(0, 8) };
}
"""

ORDER = r"""
() => {
  const els = {
    summary: '[data-city-guide]',
    monthRank: '[data-month-rank-block]',
    weekRank: '[data-week-rank-block]',
    weekPanel: '[data-week-panel]',
    weekAlts: '[data-week-alts]',
    shift: '[data-shift-card]',
    deep: '[data-deep-summary]',
  };
  const out = {};
  for (const [k, sel] of Object.entries(els)) {
    const el = document.querySelector(sel);
    out[k] = el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null;
  }
  return out;
}
"""

CITY_PAGE = r"""
() => {
  const g = document.querySelector('[data-city-guide]');
  const months = Array.from(document.querySelectorAll('[data-month-rank-item]'));
  const weeks = Array.from(document.querySelectorAll('[data-week-rank-item]'));
  const wp = document.querySelector('[data-week-panel]');
  const body = document.body.innerText;
  return {
    exists: !!g,
    mode: g ? g.getAttribute('data-city-mode') : null,
    month: g ? g.getAttribute('data-guide-month') : null,
    best: g ? g.getAttribute('data-guide-best') : null,
    rank: g ? g.getAttribute('data-guide-rank') : null,
    summary: g && g.querySelector('[data-city-guide-summary]') ? g.querySelector('[data-city-guide-summary]').textContent.trim() : null,
    facts: g && g.querySelector('[data-city-guide-facts]') ? g.querySelector('[data-city-guide-facts]').textContent.replace(/\s+/g, ' ').trim() : null,
    rankline: g && g.querySelector('[data-city-guide-rankline]') ? g.querySelector('[data-city-guide-rankline]').textContent.replace(/\s+/g, ' ').trim() : null,
    monthCount: months.length,
    monthOrder: months.map((li) => li.getAttribute('data-month-rank-item') + ':' + li.getAttribute('data-rank')),
    selectedMonth: months.find((li) => li.querySelector('button[aria-pressed="true"]')) ? months.find((li) => li.querySelector('button[aria-pressed="true"]')).getAttribute('data-month-rank-item') : null,
    weekTitle: document.querySelector('[data-week-rank-title]') ? document.querySelector('[data-week-rank-title]').textContent.trim() : null,
    weekCount: weeks.length,
    weekOrder: weeks.map((li) => li.getAttribute('data-week-rank-item') + ':' + li.getAttribute('data-rank')),
    selectedWeek: weeks.find((li) => li.querySelector('button[aria-pressed="true"]')) ? weeks.find((li) => li.querySelector('button[aria-pressed="true"]')).getAttribute('data-week-rank-item') : null,
    weekRows: weeks.map((li) => li.innerText.replace(/\n+/g, ' | ').trim().slice(0, 70)),
    panelWeek: wp ? wp.getAttribute('data-week') : null,
    altCard: !!document.querySelector('[data-week-alts]'),
    altRows: document.querySelectorAll('[data-week-alts] a').length,
    removedWhen: body.includes('언제 가면 좋을까요?'),
    removedCompare: body.includes('인기 날씨 비교'),
    chartTabs: body.includes('52주 차트') || body.includes('월별 요약'),
    whenSection: !!document.querySelector('[data-section="when"]'),
    url: location.href,
  };
}
"""

HOME_LINES = r"""
() => {
  const sec = document.querySelector('[data-holiday-unified]');
  if (!sec) return { exists: false };
  const lines = Array.from(sec.querySelectorAll('[data-holiday-cluster] [data-holiday-line]')).map((li) => {
    const a = li.querySelector('a');
    const top = li.querySelector('[data-holiday-top]');
    const cluster = li.closest('[data-holiday-cluster]');
    return {
      cluster: cluster.getAttribute('data-holiday-cluster'),
      kind: li.getAttribute('data-holiday-line'),
      leave: li.getAttribute('data-leave-days'),
      days: li.getAttribute('data-days'),
      title: li.querySelector('[data-holiday-line-title]') ? li.querySelector('[data-holiday-line-title]').textContent.trim() : null,
      top: top ? top.getAttribute('data-holiday-top') : null,
      topText: top ? top.textContent.replace(/\s+/g, ' ').trim() : null,
      href: a ? a.getAttribute('href') : null,
      visible: li.getBoundingClientRect().height > 0,
    };
  });
  const more = sec.querySelector('[data-more="holiday"]');
  return {
    exists: true,
    clusterTotal: sec.querySelectorAll('[data-holiday-cluster]').length,
    lineTotal: lines.length,
    maxLines: Math.max(...Array.from(sec.querySelectorAll('[data-holiday-cluster]')).map((c) => c.querySelectorAll('[data-holiday-line]').length)),
    moreLabel: more ? more.textContent.trim() : null,
    lines,
  };
}
"""

HOLIDAY_FIRST = r"""
() => {
  const items = Array.from(document.querySelectorAll('[data-holiday-pick]'));
  const first = items[0];
  return {
    h1: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : null,
    active: document.querySelector('[data-holiday-detail-active]') ? document.querySelector('[data-holiday-detail-active]').textContent.trim() : null,
    picks: items.length,
    first: first ? first.getAttribute('data-holiday-pick') : null,
    firstRank: first ? first.getAttribute('data-rank') : null,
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


def ascending(order: dict, keys: list[str]) -> bool:
    vals = [order.get(k) for k in keys]
    return all(v is not None for v in vals) and all(vals[i] < vals[i + 1] for i in range(len(vals) - 1))


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-v10-1-server.log", "w")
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
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 500)); }")
                return page, errs, net

            def app_errs(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            def snap(page, name):
                page.evaluate("() => { let s = document.getElementById('__snap_static'); if (!s) { s = document.createElement('style'); s.id = '__snap_static'; s.textContent = 'header.sticky{position:relative !important;top:auto !important}'; document.head.appendChild(s); } }")
                page.wait_for_timeout(200)
                page.screenshot(path=str(OUT / name), full_page=True)
                page.evaluate("() => { const s = document.getElementById('__snap_static'); if (s) s.remove(); }")

            # ------------------------------------------------------------ 1. HOME PC 1280
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            hl = page.evaluate(HOME_LINES)
            report["home_pc"] = {"measure": m, "holiday": {k: hl[k] for k in ["exists", "clusterTotal", "lineTotal", "maxLines", "moreLabel"]}, "errs": app_errs(errs), "net": net[:5]}
            check("home pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("home pc: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("home pc: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("home pc: unified holiday card, at most 2 lines per cluster", hl["exists"] and hl["clusterTotal"] >= 10 and hl["maxLines"] <= 2, json.dumps({k: hl.get(k) for k in ["clusterTotal", "lineTotal", "maxLines"]}))
            snap(page, "ko-home-pc-1280.png")
            # expand the rest of the year so every line is collected
            if hl["moreLabel"] == "1년치 전체 보기":
                page.click('[data-more="holiday"]')
                page.wait_for_timeout(300)
            hl_all = page.evaluate(HOME_LINES)
            lines = hl_all["lines"]
            report["home_pc"]["lines"] = lines
            report["home_pc"]["all_visible"] = all(l["visible"] for l in lines)
            check("home pc: every holiday line carries a 1위 preview", len(lines) >= 10 and all(l["top"] for l in lines), json.dumps([{k: l[k] for k in ["cluster", "leave", "top"]} for l in lines], ensure_ascii=False)[:400])
            seollal9 = next((l for l in lines if l["cluster"] == "holiday-2027-02-06" and l["leave"] == "3"), None)
            report["home_pc"]["seollal_leave3"] = seollal9
            check(
                "home pc: 설 연휴 연차 3일(9일) 1위 = 치앙마이",
                bool(seollal9) and seollal9["top"] == "chiang-mai" and "치앙마이" in (seollal9["topText"] or ""),
                json.dumps(seollal9, ensure_ascii=False)[:300],
            )
            ctx.close()

            # ------------------------------------------- 1b. every home line == its detail page no.1
            ctx = new_ctx(1280, 900)
            mismatches = []
            detail_results = []
            for l in lines:
                href = l["href"]
                if not href:
                    mismatches.append({"line": l, "why": "no href"})
                    continue
                pg = ctx.new_page()
                d_errs: list[str] = []
                pg.on("pageerror", lambda e: d_errs.append(str(e)))
                pg.goto(BASE + href, wait_until="networkidle")
                pg.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 250)); }")
                d = pg.evaluate(HOLIDAY_FIRST)
                d["href"] = href
                d["home_top"] = l["top"]
                d["errs"] = d_errs
                detail_results.append(d)
                if d["first"] != l["top"] or d["errs"]:
                    mismatches.append({"line": {"cluster": l["cluster"], "leave": l["leave"], "title": l["title"], "home_top": l["top"]}, "detail": d})
                pg.close()
            report["home_vs_detail"] = {"checked": len(detail_results), "mismatches": mismatches, "results": detail_results}
            check(
                f"home ↔ detail 1위: all {len(lines)} holiday lines match the detail page's first row",
                len(detail_results) == len(lines) and not mismatches,
                json.dumps(mismatches[:4], ensure_ascii=False)[:600],
            )
            ctx.close()

            # ------------------------------------------------------------ 2. CITY MODE B — /ko/city/tokyo (PC 1280)
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko/city/tokyo")
            m = page.evaluate(MEASURE)
            cp = page.evaluate(CITY_PAGE)
            od = page.evaluate(ORDER)
            report["city_tokyo_only_pc"] = {"measure": m, "page": cp, "order": od, "errs": app_errs(errs), "net": net[:5]}
            check("city B pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city B pc: no horizontal overflow / text<12", m["docW"] == m["W"] and len(m["small"]) == 0, json.dumps({"w": m["docW"], "small": m["small"]}, ensure_ascii=False))
            check("city B pc: `언제 가면 좋을까요?` removed (no when section / chart tabs)", not cp["removedWhen"] and not cp["chartTabs"] and not cp["whenSection"], json.dumps({k: cp[k] for k in ["removedWhen", "chartTabs", "whenSection"]}))
            check("city B pc: `도쿄 인기 날씨 비교` removed", not cp["removedCompare"], str(cp["removedCompare"]))
            check("city B pc: mode=year, opens on #1 month (1월)", cp["mode"] == "year" and cp["month"] == cp["best"] == "1" and cp["selectedMonth"] == "1", json.dumps({k: cp.get(k) for k in ["mode", "month", "best", "selectedMonth"]}))
            check("city B pc: summary = best month sentence + facts + `가장 좋은 달 1위`", cp["summary"] == "도쿄는 1월이 가장 좋아요" and "비 " in (cp["facts"] or "") and "낮 " in (cp["facts"] or "") and cp["rankline"] == "가장 좋은 달 1위", json.dumps({"s": cp["summary"], "f": cp["facts"], "r": cp["rankline"]}, ensure_ascii=False))
            check("city B pc: 12-month ranking complete (rank 1..12)", cp["monthCount"] == 12 and [x.split(":")[1] for x in cp["monthOrder"]] == [str(i) for i in range(1, 13)], str(cp["monthOrder"]))
            check("city B pc: week ranking is 1월 (5 rows, selected = rank 1)", cp["weekTitle"] == "1월 주차 순위" and 4 <= cp["weekCount"] <= 5 and cp["selectedWeek"] == cp["weekOrder"][0].split(":")[0] and cp["panelWeek"] == cp["selectedWeek"], json.dumps({k: cp.get(k) for k in ["weekTitle", "weekCount", "selectedWeek", "panelWeek"]}, ensure_ascii=False))
            check("city B pc: order summary → 달 순위 → 주차 순위 → 주간 상세 → 1~2주 이동 → deep", ascending(od, ["summary", "monthRank", "weekRank", "weekPanel", "shift", "deep"]), json.dumps(od))
            check("city B pc: no same-week alt card on a clear week", not cp["altCard"], str(cp["altCard"]))
            report["city_tokyo_only_pc"]["docH_delta_vs_v10"] = m["docH"] - V10_TOKYO_ONLY_PC_DOC_H
            snap(page, "ko-city-tokyo-only-pc-1280.png")

            # interaction: click 2월 in the 12-month ranking → mode A for Feb at once
            page.click('[data-month-rank-item="2"] button')
            page.wait_for_timeout(450)
            cp_feb = page.evaluate(CITY_PAGE)
            od_feb = page.evaluate(ORDER)
            report["city_tokyo_month_click"] = {"page": cp_feb, "order": od_feb}
            check("city B pc: month click switches to mode A Feb (summary/week ranking/URL)", cp_feb["mode"] == "month" and cp_feb["month"] == "2" and cp_feb["selectedMonth"] == "2" and "2월" in (cp_feb["summary"] or "") and cp_feb["weekTitle"] == "2월 주차 순위" and "m=2" in cp_feb["url"], json.dumps({k: cp_feb.get(k) for k in ["month", "mode", "summary", "weekTitle", "url"]}, ensure_ascii=False))
            check("city B pc: after month click the mode A order holds (주차 순위 → 주간 상세 → … → 달 순위)", ascending(od_feb, ["summary", "weekRank", "weekPanel", "shift", "monthRank", "deep"]), json.dumps(od_feb))
            # interaction: click a week row → panel follows
            target_week = [x for x in cp_feb["weekOrder"] if x.endswith(":2")][0].split(":")[0]
            page.click(f'[data-week-rank-item="{target_week}"] button')
            page.wait_for_timeout(450)
            cp_w = page.evaluate(CITY_PAGE)
            report["city_tokyo_week_click"] = {k: cp_w[k] for k in ["panelWeek", "selectedWeek", "url"]}
            check("city B pc: week row click moves the week panel", cp_w["panelWeek"] == target_week and cp_w["selectedWeek"] == target_week, json.dumps(report["city_tokyo_week_click"], ensure_ascii=False))
            ctx.close()

            # ------------------------------------------------------------ 3. CITY MODE A — /ko/city/tokyo?m=2 (mobile 360)
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko/city/tokyo?m=2")
            m = page.evaluate(MEASURE)
            cp = page.evaluate(CITY_PAGE)
            od = page.evaluate(ORDER)
            report["city_tokyo_feb_mobile"] = {"measure": m, "page": cp, "order": od, "errs": app_errs(errs), "net": net[:5]}
            check("city A 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city A 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("city A 360: `언제 가면 좋을까요?` + `인기 날씨 비교` removed", not cp["removedWhen"] and not cp["removedCompare"] and not cp["chartTabs"] and not cp["whenSection"], json.dumps({k: cp[k] for k in ["removedWhen", "removedCompare", "chartTabs", "whenSection"]}))
            check("city A 360: mode=month, month=2 (from ?m=2)", cp["mode"] == "month" and cp["month"] == "2" and cp["selectedMonth"] == "2", json.dumps({k: cp.get(k) for k in ["mode", "month", "selectedMonth"]}))
            check("city A 360: summary `도쿄 2월, 여행하기 딱 좋아요` + facts + `12개월 중 3위`", cp["summary"] == "도쿄 2월, 여행하기 딱 좋아요" and "비 1.4일" in (cp["facts"] or "") and "낮 11°" in (cp["facts"] or "") and cp["rankline"] == "12개월 중 3위", json.dumps({"s": cp["summary"], "f": cp["facts"], "r": cp["rankline"]}, ensure_ascii=False))
            check("city A 360: 2월 주차 순위 (4–5 rows, no repeated `2월` prefix)", cp["weekTitle"] == "2월 주차 순위" and 4 <= cp["weekCount"] <= 5 and all("2월" not in r for r in cp["weekRows"]) and all("/" in r for r in cp["weekRows"]), json.dumps({"t": cp["weekTitle"], "n": cp["weekCount"], "r": cp["weekRows"][:2]}, ensure_ascii=False))
            check("city A 360: order summary → 주차 순위 → 주간 상세 → 1~2주 이동 → 12개월 순위 → deep", ascending(od, ["summary", "weekRank", "weekPanel", "shift", "monthRank", "deep"]), json.dumps(od))
            check("city A 360: month ranking still last above deep (12 rows)", cp["monthCount"] == 12 and (od["monthRank"] or 0) < (od["deep"] or 0), json.dumps({"monthCount": cp["monthCount"], "order": od}))
            delta = m["docH"] - V10_TOKYO_FEB_MOBILE_DOC_H
            report["city_tokyo_feb_mobile"]["docH_delta_vs_v10"] = delta
            report["city_tokyo_feb_mobile"]["docH_v10"] = V10_TOKYO_FEB_MOBILE_DOC_H
            check(f"city A 360: document height drops vs v10 (2845 → {m['docH']}, {delta:+d}px)", delta < 0, f"{m['docH']} vs {V10_TOKYO_FEB_MOBILE_DOC_H}")
            snap(page, "ko-city-tokyo-feb-mobile-360.png")
            # interaction: pick 5월 in the month ranking → summary/week rank follow
            page.click('[data-month-rank-item="5"] button')
            page.wait_for_timeout(450)
            cp_may = page.evaluate(CITY_PAGE)
            report["city_tokyo_feb_month_click"] = {k: cp_may[k] for k in ["month", "summary", "weekTitle", "url"]}
            check("city A 360: month row click switches to 5월 at once", cp_may["month"] == "5" and "5월" in (cp_may["summary"] or "") and cp_may["weekTitle"] == "5월 주차 순위" and "m=5" in cp_may["url"], json.dumps(report["city_tokyo_feb_month_click"], ensure_ascii=False))
            ctx.close()

            # ------------------------------------------------------------ 4. rainy week /ko/city/bali-seminyak/w/6 (mobile 360)
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko/city/bali-seminyak/w/6")
            m = page.evaluate(MEASURE)
            cp = page.evaluate(CITY_PAGE)
            od = page.evaluate(ORDER)
            report["city_bali_w6_mobile"] = {"measure": m, "page": cp, "order": od, "errs": app_errs(errs), "net": net[:5]}
            check("city bali /w/6 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city bali /w/6 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("city bali /w/6 360: removed cards = 0", not cp["removedWhen"] and not cp["removedCompare"] and not cp["whenSection"], json.dumps({k: cp[k] for k in ["removedWhen", "removedCompare", "whenSection"]}))
            check("city bali /w/6 360: week panel = 6, guide month = 2월, mode A", cp["panelWeek"] == "6" and cp["selectedWeek"] == "6" and cp["month"] == "2" and cp["mode"] == "month", json.dumps({k: cp.get(k) for k in ["panelWeek", "selectedWeek", "month", "mode"]}))
            check("city bali /w/6 360: rainy-week alternatives card kept (2 places) right under the week panel", cp["altCard"] and cp["altRows"] == 2, json.dumps({"alt": cp["altCard"], "rows": cp["altRows"]}))
            check("city bali /w/6 360: order 주차 순위 → 주간 상세 → 대안 도시 → 1~2주 이동 → 달 순위 → deep", ascending(od, ["summary", "weekRank", "weekPanel", "weekAlts", "shift", "monthRank", "deep"]), json.dumps(od))
            snap(page, "ko-city-bali-w6-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 5. existing SEO URLs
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
                    ok = ok and "언제 가면 좋을까요?" not in body and "인기 날씨 비교" not in body and "data-city-guide" in body
                check(f"seo url: {path} -> {expect}", ok, f"got {code}")

            # ------------------------------------------------------------ 6. /api/holiday-tops ↔ /api/holiday-detail (another departure: busan)
            try:
                with urllib.request.urlopen(BASE + "/api/holiday-tops?lang=ko&from=busan", timeout=20) as r:
                    tops_b = json.loads(r.read())
                bad = []
                for l in lines:
                    key = f'{l["cluster"]}|{l["leave"]}'
                    want = tops_b["tops"].get(key)
                    if not want:
                        continue
                    durl = BASE + f'/api/holiday-detail?key={l["cluster"]}&leave={l["leave"]}&from=busan&lang=ko'
                    with urllib.request.urlopen(durl, timeout=20) as r:
                        d = json.loads(r.read())
                    got = d["picks"][0]["slug"] if d.get("picks") else None
                    if got != want:
                        bad.append({"key": key, "tops": want, "detail": got})
                report["api_busan_tops"] = {"keys": len(tops_b.get("tops", {})), "mismatches": bad}
                check("api: /api/holiday-tops?from=busan matches /api/holiday-detail first row for every key", len(tops_b.get("tops", {})) >= 10 and not bad, json.dumps(bad[:4], ensure_ascii=False)[:400])
            except Exception as e:  # noqa
                check("api: /api/holiday-tops?from=busan matches /api/holiday-detail", False, str(e))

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
    print(f"\n==== v10.1 verification: {passed} PASS / {failed} FAIL ====")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
