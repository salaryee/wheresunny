#!/usr/bin/env python3
"""Playwright verification + captures for WhereSunny v10 local design (2026-12-24).

  home  — ONE unified holiday card (clusters with at most 2 lines: natural + longest
          bridge), `1년치 전체 보기` toggle, every line links to /ko/holiday/{key}.
  city  — mode B (/ko/city/tokyo) opens on the #1 month, 12-month ranking, that
          month's week ranking; mode A (/ko/city/tokyo?m=2) opens Feb; month tab and
          week-rank interactions; /ko/city/bali-seminyak/w/6 still renders + alt card.
  holiday — /ko/holiday/{seollal}?leave=3: origin change (country -> city refetch),
          leave option tabs, up to 20 picks, flight-share sub-line; mobile May break.

Screenshots -> downloads/wheresunny-v10-preview/
Usage: python3 scripts/verify_v10.py [--port 3152]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-v10-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3152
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
    if (el.closest('[data-leave-tabs]') || el.closest('[data-month-chips]')) return; // horizontal scroll row on purpose
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 20) });
    }
  });
  return { docW: doc.scrollWidth, W, docH: doc.scrollHeight, small: small.slice(0, 8), over: over.slice(0, 8) };
}
"""

HOME_HOLIDAY = r"""
() => {
  const sec = document.querySelector('[data-holiday-unified]');
  if (!sec) return { exists: false };
  const clusters = Array.from(sec.querySelectorAll('[data-holiday-cluster]'));
  const visible = clusters.filter((li) => li.getBoundingClientRect().height > 0 && getComputedStyle(li).display !== 'none');
  const lines = Array.from(sec.querySelectorAll('[data-holiday-cluster] [data-holiday-line]'));
  const links = Array.from(sec.querySelectorAll('[data-holiday-cluster] a'));
  const more = sec.querySelector('[data-more="holiday"]');
  const pto = document.querySelector('[data-section="pto"]');
  return {
    exists: true,
    ptoExists: !!pto,
    sectionCount: document.querySelectorAll('[data-section="holiday"]').length,
    title: sec.querySelector('h2') ? sec.querySelector('h2').textContent.trim() : null,
    clusterTotal: clusters.length,
    visibleClusters: visible.length,
    lineTotal: lines.length,
    maxLines: Math.max(...clusters.map((c) => c.querySelectorAll('[data-holiday-line]').length)),
    hrefs: links.slice(0, 8).map((a) => a.getAttribute('href')),
    everyHolidayHref: links.every((a) => /\/holiday\/holiday-\d{4}-\d{2}-\d{2}\?leave=\d/.test(a.getAttribute('href') || '')),
    moreLabel: more ? more.textContent.trim() : null,
    sample: clusters.slice(0, 4).map((li) => ({
      key: li.getAttribute('data-holiday-cluster'),
      lines: li.getAttribute('data-lines'),
      title: li.querySelector('[data-holiday-cluster-title]') ? li.querySelector('[data-holiday-cluster-title]').textContent.trim() : null,
      rows: Array.from(li.querySelectorAll('[data-holiday-line]')).map((l) => l.innerText.replace(/\n+/g, ' | ').trim().slice(0, 90)),
    })),
    overflow: document.documentElement.scrollWidth === window.innerWidth,
  };
}
"""

CITY_GUIDE = r"""
() => {
  const g = document.querySelector('[data-city-guide]');
  const months = Array.from(document.querySelectorAll('[data-month-rank-item]'));
  const weeks = Array.from(document.querySelectorAll('[data-week-rank-item]'));
  const wp = document.querySelector('[data-week-panel]');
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
    weekRanges: weeks.map((li) => li.innerText.replace(/\n+/g, ' | ').trim().slice(0, 70)),
    panelWeek: wp ? wp.getAttribute('data-week') : null,
    altCard: !!document.querySelector('[data-week-alts]'),
    url: location.href,
  };
}
"""

HOLIDAY_JS = r"""
() => {
  const items = Array.from(document.querySelectorAll('[data-holiday-pick]'));
  const tabs = Array.from(document.querySelectorAll('[data-leave-tab]'));
  const sheet = document.querySelector('[role="dialog"]');
  return {
    h1: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : null,
    active: document.querySelector('[data-holiday-detail-active]') ? document.querySelector('[data-holiday-detail-active]').textContent.trim() : null,
    headline: document.querySelector('[data-holiday-detail-headline]') ? document.querySelector('[data-holiday-detail-headline]').textContent.trim() : null,
    origin: document.querySelector('[data-origin-name]') ? document.querySelector('[data-origin-name]').textContent.trim() : null,
    tabs: tabs.map((t) => ({ leave: t.getAttribute('data-leave-tab'), label: t.textContent.trim(), on: t.getAttribute('aria-pressed') })),
    picks: items.length,
    distinct: new Set(items.map((li) => li.getAttribute('data-holiday-pick'))).size,
    pickCountText: document.querySelector('[data-holiday-pick-count]') ? document.querySelector('[data-holiday-pick-count]').textContent.trim() : null,
    first: items.slice(0, 3).map((li) => ({
      slug: li.getAttribute('data-holiday-pick'),
      rank: li.getAttribute('data-rank'),
      score: li.getAttribute('data-score'),
      hours: li.getAttribute('data-hours'),
      share: li.getAttribute('data-share'),
      qualified: li.getAttribute('data-qualified'),
      text: li.innerText.replace(/\n+/g, ' | ').trim().slice(0, 130),
      href: li.querySelector('a') ? li.querySelector('a').getAttribute('href') : null,
    })),
    last: items.length ? items[items.length - 1].innerText.replace(/\n+/g, ' | ').trim().slice(0, 110) : null,
    everyRowHasShare: items.length > 0 && items.every((li) => /왕복 비중 \d+%/.test(li.innerText)),
    dialog: sheet ? sheet.getAttribute('aria-label') : null,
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
    log = open("/workspace/tmp/ws-verify-v10-server.log", "w")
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
                # a Chromium full-page shot can drop a `position: sticky` header once the
                # document is taller than the viewport; pin it into normal flow (keeping
                # its z-index) for the capture only — the page is never changed for users
                page.evaluate("() => { let s = document.getElementById('__snap_static'); if (!s) { s = document.createElement('style'); s.id = '__snap_static'; s.textContent = 'header.sticky{position:relative !important;top:auto !important}'; document.head.appendChild(s); } }")
                page.wait_for_timeout(200)
                page.screenshot(path=str(OUT / name), full_page=True)
                page.evaluate("() => { const s = document.getElementById('__snap_static'); if (s) s.remove(); }")

            # ------------------------------------------------------------ 1. HOME PC 1280
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            hh = page.evaluate(HOME_HOLIDAY)
            report["home_pc"] = {"measure": m, "holiday": hh, "errs": app_errs(errs), "net": net[:5]}
            check("home pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("home pc: no horizontal overflow", m["docW"] == m["W"], f'{m["docW"]} vs {m["W"]}')
            check("home pc: text < 12px = 0", len(m["small"]) == 0, json.dumps(m["small"], ensure_ascii=False))
            check("home pc: ONE unified holiday section (pto section gone)", hh["exists"] and not hh["ptoExists"] and hh["sectionCount"] == 1, json.dumps({k: hh.get(k) for k in ["exists", "ptoExists", "sectionCount"]}))
            check("home pc: clusters in time order, at most 2 lines each", hh["clusterTotal"] >= 10 and hh["maxLines"] <= 2 and hh["lineTotal"] >= hh["clusterTotal"], json.dumps({k: hh.get(k) for k in ["clusterTotal", "lineTotal", "maxLines"]}))
            check("home pc: first 5–6 clusters visible by default", hh["visibleClusters"] in (5, 6) and hh["visibleClusters"] < hh["clusterTotal"], json.dumps({k: hh.get(k) for k in ["visibleClusters", "clusterTotal"]}))
            check("home pc: every line links to /ko/holiday/{key}?leave=N", hh["everyHolidayHref"], str(hh["hrefs"][:4]))
            check("home pc: `1년치 전체 보기` toggle present", hh["moreLabel"] == "1년치 전체 보기", str(hh["moreLabel"]))
            snap(page, "ko-home-pc-1280.png")
            # toggle expands all
            page.click('[data-more="holiday"]')
            page.wait_for_timeout(300)
            hh2 = page.evaluate(HOME_HOLIDAY)
            report["home_pc"]["after_toggle"] = {k: hh2[k] for k in ["visibleClusters", "clusterTotal", "moreLabel"]}
            check("home pc: toggle opens the rest of the year", hh2["visibleClusters"] == hh2["clusterTotal"] and hh2["moreLabel"] == "접기", json.dumps({k: hh2[k] for k in ["visibleClusters", "clusterTotal", "moreLabel"]}, ensure_ascii=False))
            page.click('[data-more="holiday"]')
            page.wait_for_timeout(200)

            # which seollal / may links does the home expose?
            links = page.evaluate("() => Array.from(document.querySelectorAll('[data-holiday-cluster] a')).map(a => ({key: a.getAttribute('data-holiday-link'), href: a.getAttribute('href'), leave: a.closest('[data-holiday-line]').getAttribute('data-leave-days')}))")
            report["home_pc"]["links"] = links
            seollal = next((l for l in links if "2027-02-06" in (l["key"] or "") and l["leave"] == "3"), None) or next((l for l in links if "2027-02-06" in (l["key"] or "")), None)
            may = next((l for l in links if "2027-05-03" in (l["key"] or "") and l["leave"] != "0"), None) or next((l for l in links if "2027-05-03" in (l["key"] or "")), None)
            check("home pc: seollal cluster link found", seollal is not None, str(links[:4]))
            check("home pc: may cluster link found", may is not None, str([l["key"] for l in links]))
            ctx.close()

            # ------------------------------------------------------------ 2. HOME MOBILE 360
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko")
            m = page.evaluate(MEASURE)
            hh = page.evaluate(HOME_HOLIDAY)
            report["home_mobile"] = {"measure": m, "holiday": hh, "errs": app_errs(errs), "net": net[:5]}
            check("home 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("home 360: no horizontal overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"m": m, "over": m["over"]}, ensure_ascii=False)[:400])
            check("home 360: unified card, 5 clusters visible on phone", hh["exists"] and hh["visibleClusters"] == 5 and hh["maxLines"] <= 2, json.dumps({k: hh.get(k) for k in ["visibleClusters", "clusterTotal", "maxLines"]}))
            snap(page, "ko-home-mobile-360.png")
            page.click('[data-more="holiday"]')
            page.wait_for_timeout(250)
            page.click('[data-more="holiday"]')
            page.wait_for_timeout(200)
            # search flow: capsule + month chip -> city guide mode A
            page.click('[data-month-chip="2"]')
            page.wait_for_timeout(200)
            page.click('[data-capsule-input]')
            page.type('[data-capsule-input]', "도쿄", delay=30)
            page.wait_for_timeout(250)
            page.click('[data-capsule-result="tokyo"]')
            page.wait_for_url("**/ko/city/tokyo?m=2**", timeout=15000)
            page.wait_for_timeout(800)
            cg = page.evaluate(CITY_GUIDE)
            report["flow_city_month"] = {"url": page.url, "guide": cg}
            check("flow: month 2 + 도쿄 → /ko/city/tokyo?m=2 mode A Feb", "m=2" in page.url and cg["mode"] == "month" and cg["month"] == "2" and cg["summary"] and "2월" in cg["summary"], json.dumps({"url": page.url, "mode": cg["mode"], "month": cg["month"], "summary": cg["summary"]}, ensure_ascii=False))
            page.close()
            ctx.close()

            # ------------------------------------------------------------ 3. CITY MODE B — /ko/city/tokyo (PC)
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko/city/tokyo")
            m = page.evaluate(MEASURE)
            cg = page.evaluate(CITY_GUIDE)
            report["city_tokyo_only_pc"] = {"measure": m, "guide": cg, "errs": app_errs(errs), "net": net[:5]}
            check("city B pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city B pc: no horizontal overflow / text<12", m["docW"] == m["W"] and len(m["small"]) == 0, json.dumps({"w": m["docW"], "small": m["small"]}, ensure_ascii=False))
            check("city B pc: mode=year, opens on #1 month", cg["mode"] == "year" and cg["month"] == cg["best"] == "1" and cg["selectedMonth"] == cg["month"], json.dumps({k: cg.get(k) for k in ["mode", "month", "best", "selectedMonth"]}))
            check("city B pc: summary names the best month", cg["summary"] and " 가장 좋아요" in cg["summary"], str(cg["summary"]))
            check("city B pc: 12-month ranking complete (1..12)", cg["monthCount"] == 12 and [x.split(":")[1] for x in cg["monthOrder"]] == [str(i) for i in range(1, 13)], str(cg["monthOrder"]))
            check("city B pc: week ranking is the best month's weeks (4–5 rows)", cg["weekTitle"] and cg["weekTitle"].endswith("주차 순위") and 4 <= cg["weekCount"] <= 5 and cg["weekOrder"][0].endswith(":1"), json.dumps({k: cg.get(k) for k in ["weekTitle", "weekCount", "weekOrder"]}, ensure_ascii=False))
            check("city B pc: selected week is the month's clearest week", cg["selectedWeek"] == cg["weekOrder"][0].split(":")[0] and cg["panelWeek"] == cg["selectedWeek"], json.dumps({"sel": cg["selectedWeek"], "panel": cg["panelWeek"]}))
            snap(page, "ko-city-tokyo-only-pc-1280.png")

            # interaction: click Feb in the 12-month ranking -> switches instantly
            page.click('[data-month-rank-item="2"] button')
            page.wait_for_timeout(400)
            cg_feb = page.evaluate(CITY_GUIDE)
            report["city_tokyo_month_click"] = cg_feb
            check("city B pc: month tab click switches month/week/URL", cg_feb["month"] == "2" and cg_feb["mode"] == "month" and cg_feb["selectedMonth"] == "2" and "2월" in (cg_feb["summary"] or "") and cg_feb["weekTitle"].startswith("2월") and "m=2" in cg_feb["url"], json.dumps({k: cg_feb.get(k) for k in ["month", "mode", "summary", "weekTitle", "url"]}, ensure_ascii=False))
            check("city B pc: week ranking refreshed to Feb's weeks", cg_feb["weekCount"] != cg["weekCount"] or cg_feb["weekOrder"] != cg["weekOrder"], f'{cg["weekOrder"]} -> {cg_feb["weekOrder"]}')
            # interaction: click a week row -> the week panel follows
            target_week = [x for x in cg_feb["weekOrder"] if x.split(":")[1] == "2"][0].split(":")[0]
            page.click(f'[data-week-rank-item="{target_week}"] button')
            page.wait_for_timeout(400)
            cg_w = page.evaluate(CITY_GUIDE)
            report["city_tokyo_week_click"] = {k: cg_w[k] for k in ["panelWeek", "selectedWeek", "url"]}
            check("city B pc: week row click moves the week panel", cg_w["panelWeek"] == target_week and cg_w["selectedWeek"] == target_week, json.dumps(cg_w, ensure_ascii=False)[:300])
            ctx.close()

            # ------------------------------------------------------------ 4. CITY MODE A — /ko/city/tokyo?m=2 (mobile 360)
            ctx = new_ctx(360, 780, 2)
            page, errs, net = open_page(ctx, "/ko/city/tokyo?m=2")
            m = page.evaluate(MEASURE)
            cg = page.evaluate(CITY_GUIDE)
            report["city_tokyo_feb_mobile"] = {"measure": m, "guide": cg, "errs": app_errs(errs), "net": net[:5]}
            check("city A 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city A 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("city A 360: mode=month, month=2 (from ?m=2)", cg["mode"] == "month" and cg["month"] == "2" and cg["selectedMonth"] == "2", json.dumps({k: cg.get(k) for k in ["mode", "month", "selectedMonth"]}))
            check("city A 360: summary + facts `비 X일 · 낮 XX° · 등급`", bool(cg["summary"]) and "2월" in cg["summary"] and bool(cg["facts"]) and "비 " in cg["facts"] and "낮 " in cg["facts"], json.dumps({"s": cg["summary"], "f": cg["facts"]}, ensure_ascii=False))
            check("city A 360: annual rank line (`12개월 중 N위`)", "12개월 중" in (cg["rankline"] or "") and "위" in (cg["rankline"] or ""), str(cg["rankline"]))
            check("city A 360: 2월 주차 순위 + date ranges shown", cg["weekTitle"] == "2월 주차 순위" and 4 <= cg["weekCount"] <= 5 and all("/" in x for x in cg["weekRanges"]), json.dumps({"t": cg["weekTitle"], "n": cg["weekCount"], "r": cg["weekRanges"][:2]}, ensure_ascii=False))
            snap(page, "ko-city-tokyo-feb-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 5. existing week URL /ko/city/bali-seminyak/w/6
            ctx = new_ctx(1280, 900)
            page, errs, net = open_page(ctx, "/ko/city/bali-seminyak/w/6")
            m = page.evaluate(MEASURE)
            cg = page.evaluate(CITY_GUIDE)
            report["city_bali_w6"] = {"measure": m, "guide": cg, "errs": app_errs(errs), "net": net[:5]}
            check("city /w/6: 200 OK, no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("city /w/6: week panel = 6, guide month = Feb", cg["panelWeek"] == "6" and cg["selectedWeek"] == "6" and cg["month"] == "2" and cg["mode"] == "month", json.dumps({k: cg.get(k) for k in ["panelWeek", "selectedWeek", "month", "mode"]}))
            check("city /w/6: rainy-week alternatives card kept", cg["altCard"], "alt card missing")
            ctx.close()

            # ------------------------------------------------------------ 6. HOLIDAY DETAIL — seollal (PC 1280)
            ctx = new_ctx(1280, 900)
            hol_url = seollal["href"] if seollal else "/ko/holiday/holiday-2027-02-06?leave=3"
            page, errs, net = open_page(ctx, hol_url)
            m = page.evaluate(MEASURE)
            hj = page.evaluate(HOLIDAY_JS)
            report["holiday_seollal_pc"] = {"measure": m, "detail": hj, "errs": app_errs(errs), "net": net[:5], "url": hol_url}
            check("holiday pc: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("holiday pc: no horizontal overflow / text<12", m["docW"] == m["W"] and len(m["small"]) == 0, json.dumps({"w": m["docW"], "small": m["small"]}, ensure_ascii=False))
            check("holiday pc: seollal title + Seoul default origin", hj["h1"] == "설 연휴" and hj["origin"] and hj["origin"].startswith("서울"), json.dumps({"h1": hj["h1"], "origin": hj["origin"]}, ensure_ascii=False))
            check("holiday pc: leave tabs (0..3) with active leave=3", len(hj["tabs"]) >= 2 and any(t["leave"] == "3" and t["on"] == "true" for t in hj["tabs"]) and all("(" in t["label"] for t in hj["tabs"]), json.dumps(hj["tabs"], ensure_ascii=False))
            check("holiday pc: up to 20 places returned (11–20; beyond old 10 cap)", 11 <= hj["picks"] <= 20 and hj["distinct"] == hj["picks"], json.dumps({"picks": hj["picks"], "distinct": hj["distinct"]}))
            check("holiday pc: every row shows `비행 X시간 · 왕복 비중 XX% · XX°` + `비 X일`", hj["everyRowHasShare"] and all("비 " in f["text"] for f in hj["first"]), json.dumps(hj["first"][:2], ensure_ascii=False))
            check("holiday pc: rows link to city week with from", all(f["href"] and "/ko/city/" in f["href"] and "w=" in f["href"] for f in hj["first"]), json.dumps([f["href"] for f in hj["first"]], ensure_ascii=False))
            snap(page, "ko-holiday-seollal-pc-1280.png")

            # interaction: leave tab 0
            before = hj["picks"]
            tab0 = next((t for t in hj["tabs"] if t["leave"] == "0"), None)
            if tab0:
                with page.expect_response(lambda r: "/api/holiday-detail" in r.url, timeout=20000):
                    page.click('[data-leave-tab="0"]')
                page.wait_for_timeout(400)
                hj0 = page.evaluate(HOLIDAY_JS)
                report["holiday_seollal_leave0"] = hj0
                check("holiday pc: leave tab 0 recalculates picks", any(t["leave"] == "0" and t["on"] == "true" for t in hj0["tabs"]) and hj0["picks"] > 0 and hj0["active"] != hj["active"], json.dumps({"active": hj0["active"], "picks": hj0["picks"]}, ensure_ascii=False))

            # interaction: origin change (US -> New York)
            page.click('[data-origin-trigger]')
            page.wait_for_selector('[data-origin-country]', timeout=5000)
            page.select_option('[data-origin-country]', "US")
            page.wait_for_selector('[data-origin-city="new-york"]', timeout=5000)
            with page.expect_response(lambda r: "/api/holiday-detail" in r.url and "from=new-york" in r.url, timeout=20000):
                page.click('[data-origin-city="new-york"]')
            page.wait_for_timeout(500)
            hjny = page.evaluate(HOLIDAY_JS)
            report["holiday_seollal_newyork"] = hjny
            check("holiday pc: origin change refetches from New York", hjny["origin"] and hjny["origin"].startswith("뉴욕") and "from=new-york" in hjny["url"] and hjny["picks"] > 0, json.dumps({"origin": hjny["origin"], "url": hjny["url"], "picks": hjny["picks"]}, ensure_ascii=False))
            check("holiday pc: New York picks differ from Seoul's", [f["slug"] for f in hjny["first"]] != [f["slug"] for f in hj["first"]], json.dumps({"seoul": [f["slug"] for f in hj["first"]], "ny": [f["slug"] for f in hjny["first"]]}))

            # criteria sheet
            page.click('[data-holiday-criteria]')
            page.wait_for_timeout(250)
            sheet = page.evaluate("() => { const d = document.querySelector('[role=\"dialog\"]'); return d ? d.innerText.replace(/\\n+/g,' | ').slice(0,160) : null; }")
            report["holiday_criteria"] = sheet
            check("holiday pc: criteria sheet opens with 3 axes", bool(sheet) and "날씨 60%" in sheet and "인기 25%" in sheet and "이동 15%" in sheet, str(sheet))
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            ctx.close()

            # ------------------------------------------------------------ 7. HOLIDAY DETAIL — May (mobile 360)
            ctx = new_ctx(360, 780, 2)
            may_url = may["href"] if may else "/ko/holiday/holiday-2027-05-03?leave=1"
            page, errs, net = open_page(ctx, may_url)
            m = page.evaluate(MEASURE)
            hj = page.evaluate(HOLIDAY_JS)
            report["holiday_may_mobile"] = {"measure": m, "detail": hj, "errs": app_errs(errs), "net": net[:5], "url": may_url}
            check("holiday 360: no app errors", not app_errs(errs), str(app_errs(errs)[:3]))
            check("holiday 360: no overflow / text<12 / over", m["docW"] == m["W"] and len(m["small"]) == 0 and len(m["over"]) == 0, json.dumps({"docW": m["docW"], "W": m["W"], "small": m["small"], "over": m["over"]}, ensure_ascii=False)[:500])
            check("holiday 360: May break, leave tabs + picks rendered", hj["h1"] and "연휴" in hj["h1"] and len(hj["tabs"]) >= 2 and hj["picks"] > 0, json.dumps({"h1": hj["h1"], "tabs": [t["label"] for t in hj["tabs"]], "picks": hj["picks"]}, ensure_ascii=False))
            check("holiday 360: every row has flight share sub-line", hj["everyRowHasShare"], str(hj["first"][:1]))
            snap(page, "ko-holiday-may-mobile-360.png")
            ctx.close()

            # ------------------------------------------------------------ 8. existing SEO URLs
            for path, expect in [
                ("/sitemap.xml", 200),
                ("/ads.txt", 200),
                ("/ko/city/tokyo/w/6", 200),
                ("/city/tokyo", 200),
                ("/ko/city/tokyo/m/2", 200),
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
                check(f"seo url: {path} -> {expect}", ok, f"got {code}")

            # ------------------------------------------------------------ 9. recommendation logic (API)
            try:
                with urllib.request.urlopen(BASE + "/api/holiday-detail?key=holiday-2026-12-25&leave=0&lang=ko&from=seoul", timeout=20) as r:
                    d3 = json.loads(r.read())
                max_rt = max(p["roundtripHours"] for p in d3["picks"])
                check("logic: 3-day break drops round trips >= 18h", d3.get("ok") and len(d3["picks"]) > 0 and max_rt < 18, json.dumps({"picks": len(d3["picks"]), "max_roundtrip": max_rt}))
                check("logic: 3-day picks carry flight-share penalty fields", all(p["sharePct"] >= 0 and p["score"] <= p["baseScore"] for p in d3["picks"]), str(d3["picks"][0]))
            except Exception as e:  # noqa
                check("logic: 3-day break API", False, str(e))
            try:
                with urllib.request.urlopen(BASE + "/api/holiday-detail?key=holiday-2027-02-06&leave=3&lang=ko&from=seoul", timeout=20) as r:
                    d9 = json.loads(r.read())
                w0 = d9["picks"][0]["weeks"] if d9.get("picks") else []
                check("logic: 9-day bridge averages the 2 spanned weeks (w6+w7)", w0 == [6, 7] and len(d9["picks"]) == 20, json.dumps({"weeks": w0, "picks": len(d9.get("picks", []))}))
            except Exception as e:  # noqa
                check("logic: 9-day bridge API", False, str(e))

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
    print(f"\n==== v10 verification: {passed} PASS / {failed} FAIL ====")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
