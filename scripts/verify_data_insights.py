#!/usr/bin/env python3
"""Playwright verification + 360×800 (DSF 2) captures for the WhereSunny '실질 판단 근거' notes.

design/data-insights (base main cf0c3c1) — lib/city-insights.ts + components/InsightNote.tsx,
wired into CityGuide.tsx (below the 12-month minibar) and CompareClient.tsx (below the
52-week overlay chart, above the share card):

  · /ko/city/bangkok            → 2 lines (dry-but-hot Mar–Apr · Sep vs Dec rain gap)
  · /city/bangkok               → 2 lines EN (37°C (99°F) · over 20×)
  · /ko/compare/guam-vs-marseille/w10 → 2 lines (trade-off · best seasons differ)
  · /compare/guam-vs-marseille/w10    → 2 lines EN; US reader (°F) → high 82° vs 57°

Also: SSR first-byte HTML carries the sentences (urllib, no JS), no console error,
no horizontal overflow at 360, no text under 12px in the note, particle sanity,
and the four captures → downloads/wheresunny-data-insights-preview/

Usage: python3 scripts/verify_data_insights.py [--port 3171]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-data-insights-preview")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3171
BASE = f"http://127.0.0.1:{PORT}"

TICKER_MOCK = json.dumps(
    {"ok": True, "items": [{"rank": 1, "slug": "bangkok", "views": 15, "showCount": True}]}
)

KO_BANGKOK = [
    "3~4월은 비가 주 0.8~1.3일로 적지만, 낮 기온이 37°C 안팎이라 12~1월보다 날씨 점수가 낮아요.",
    "9월(주 4.3일)과 12월(주 0.2일)은 비 오는 날이 약 20배 이상 차이 나요.",
]
EN_BANGKOK = [
    "Mar–Apr stays fairly dry (0.8–1.3 rainy days/wk), but highs around 37°C (99°F) keep the weather score below Dec–Jan.",
    "Sep (4.3 rainy days/wk) sees over 20× more rain days than Dec (0.2/wk).",
]
KO_GUAM_MRS = [
    "비 걱정을 줄이려면 마르세유(주 1.3일 vs 2.2일), 따뜻한 휴양 기온을 원하면 괌(낮 28° vs 14°)이 맞아요.",
    "두 도시의 최적기가 다르므로(괌 2월 4주 ~ 3월 3주 / 마르세유 9월 4주 ~ 10월 3주), 일정이 유동적이라면 날짜에 맞춰 도시를 고르는 편이 유리해요.",
]
EN_GUAM_MRS = [
    "Marseille gets less rain (1.3 vs 2.2 days/wk), while Guam · Tumon is far warmer (high 82° vs 57°).",
    "Their best seasons differ (Guam · Tumon: Feb W4 – Mar W3 · Marseille: Sep W4 – Oct W3), so pick the city around your travel dates if flexible.",
]

MEASURE = r"""
() => {
  const W = window.innerWidth, doc = document.documentElement;
  const over = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') return;
    if (el.closest('[data-hero-ticker]')) return;
    if (r.right > W + 0.6 || r.left < -0.6) {
      over.push({ tag: el.tagName, cls: String(el.className).slice(0, 46), l: +r.left.toFixed(1), rr: +(r.right - W).toFixed(1), t: (el.textContent || '').trim().slice(0, 24) });
    }
  });
  return { docW: doc.scrollWidth, W, docH: doc.scrollHeight, y: Math.round(window.scrollY), over: over.slice(0, 6) };
}
"""

NOTE = r"""
(scope) => {
  const notes = Array.from(document.querySelectorAll(`[data-insight-note="${scope}"]`));
  return notes.map((n) => {
    const r = n.getBoundingClientRect();
    const cs = getComputedStyle(n);
    const lines = Array.from(n.querySelectorAll('[data-insight-line]')).map((p) => {
      const pc = getComputedStyle(p);
      const pr = p.getBoundingClientRect();
      return {
        text: p.textContent,
        fs: parseFloat(pc.fontSize), color: pc.color, lh: pc.lineHeight, wb: pc.wordBreak, fw: pc.fontWeight,
        w: +pr.width.toFixed(1), h: +pr.height.toFixed(1),
        clipped: p.scrollWidth > p.clientWidth + 0.5,
      };
    });
    const src = n.querySelector('[data-insight-source]');
    const sc = src ? getComputedStyle(src) : null;
    return {
      scope: n.getAttribute('data-insight-note'),
      top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1),
      w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      bg: cs.backgroundColor, borderLeft: cs.borderLeftWidth + ' ' + cs.borderLeftColor, radius: cs.borderTopLeftRadius,
      overflow: n.scrollWidth > n.clientWidth + 0.5,
      lines,
      source: src ? { text: src.textContent, fs: parseFloat(sc.fontSize), color: sc.color } : null,
    };
  });
}
"""

CITY_PLACE = r"""
() => {
  const n = document.querySelector('[data-insight-note="city"]');
  if (!n) return { exists: false };
  const mb = document.querySelector('[data-rain-minibar]');
  const ol = document.querySelector('ol[data-month-rank]');
  const block = n.closest('[data-month-rank-block]');
  return {
    exists: true,
    inMonthRankBlock: !!block,
    prevIsMinibar: !!mb && n.previousElementSibling === mb,
    nextIsList: !!ol && n.nextElementSibling === ol,
    gapPrev: mb ? +(n.getBoundingClientRect().top - mb.getBoundingClientRect().bottom).toFixed(1) : null,
    noteTopDoc: +(n.getBoundingClientRect().top + window.scrollY).toFixed(1),
    monthBlockTopDoc: block ? +(block.getBoundingClientRect().top + window.scrollY).toFixed(1) : null,
  };
}
"""

COMPARE_PLACE = r"""
() => {
  const n = document.querySelector('[data-insight-note="compare"]');
  if (!n) return { exists: false };
  const share = document.querySelector('[data-cmp-share]');
  const svg = document.querySelector('svg[role="img"]');
  const chartSec = svg ? svg.closest('section') : null;
  const nr = n.getBoundingClientRect(), sr = share ? share.getBoundingClientRect() : null, cr = chartSec ? chartSec.getBoundingClientRect() : null;
  return {
    exists: true,
    afterChart: !!cr && nr.top >= cr.bottom - 1,
    beforeShare: !!sr && nr.bottom <= sr.top + 1,
    gapAfterChart: cr ? +(nr.top - cr.bottom).toFixed(1) : null,
    gapBeforeShare: sr ? +(sr.top - nr.bottom).toFixed(1) : null,
    noteTopDoc: +(nr.top + window.scrollY).toFixed(1),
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


def fetch_html(path: str) -> str:
    with urllib.request.urlopen(BASE + path, timeout=20) as r:
        return r.read().decode("utf-8", "replace")


# a Korean particle after a month label must follow 월 (ㄹ 받침): 은 · 이 · 과 · 로
BAD_KO = re.compile(r"\d{1,2}(?:~\d{1,2})?월(는|가|와|으로)|월\(주 [\d.]+일\)(는|가|와)|\)(는|가) 맞아요")


def ko_particle_sane(lines: list[str]) -> bool:
    return all(not BAD_KO.search(s) for s in lines)


def note_basic_checks(prefix: str, note: dict, expect_lines: list[str] | None) -> None:
    lines = note.get("lines", [])
    texts = [l["text"] for l in lines]
    check(f"{prefix}: insight note rendered with 1–2 lines", 1 <= len(lines) <= 2, json.dumps(texts, ensure_ascii=False)[:300])
    if expect_lines is not None:
        check(f"{prefix}: line text matches the expected sentence(s) verbatim", texts == expect_lines, json.dumps(texts, ensure_ascii=False)[:400])
    check(f"{prefix}: body 13px / #334155 / keep-all / medium weight, not clipped", all(l["fs"] == 13 and l["color"] == "rgb(51, 65, 85)" and l["wb"] == "keep-all" and l["fw"] == "500" and l["clipped"] is False for l in lines), json.dumps(lines, ensure_ascii=False)[:300])
    src = note.get("source") or {}
    check(f"{prefix}: source caption 12px #94A3B8", src.get("fs") == 12 and src.get("color") == "rgb(148, 163, 184)", json.dumps(src, ensure_ascii=False))
    check(f"{prefix}: note box inside the 360 column, no inner overflow", note["left"] >= 15.5 and note["right"] <= 344.5 and note["overflow"] is False, json.dumps({k: note[k] for k in ("left", "right", "w", "overflow")}))
    check(f"{prefix}: note uses the soft-gray box with a 3px left bar", note["bg"] == "rgb(248, 250, 252)" and note["borderLeft"].startswith("3px"), json.dumps({k: note[k] for k in ("bg", "borderLeft")}))
    check(f"{prefix}: KO particles sane · no NASA POWER", ko_particle_sane(texts) and all("NASA" not in s for s in texts), json.dumps(texts, ensure_ascii=False)[:200])


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-data-insights-server.log", "w")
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
        # ------------------------------------------------------------ SSR first byte (no JS)
        ssr = {}
        ssr_paths = [
            "/ko/city/bangkok",
            "/city/bangkok",
            "/ko/compare/guam-vs-marseille/w10",
            "/compare/guam-vs-marseille/w10",
            "/ko/city/seoul",
            "/ko/city/honolulu",
            "/ko/city/paris",
        ]
        for p in ssr_paths:
            ssr[p] = fetch_html(p)
        report["ssr"] = {p: {"bytes": len(h), "hasNote": 'data-insight-note="city"' in h or 'data-insight-note="compare"' in h} for p, h in ssr.items()}

        check("SSR /ko/city/bangkok HTML carries both KO sentences", all(s in ssr["/ko/city/bangkok"] for s in KO_BANGKOK))
        check("SSR /city/bangkok HTML carries both EN sentences", all(s in ssr["/city/bangkok"] for s in EN_BANGKOK))
        check("SSR /ko/compare/guam-vs-marseille/w10 HTML carries both KO compare sentences", all(s in ssr["/ko/compare/guam-vs-marseille/w10"] for s in KO_GUAM_MRS))
        en_compare_ssr = ssr["/compare/guam-vs-marseille/w10"]
        check(
            "SSR /compare/guam-vs-marseille/w10 HTML carries both EN compare sentences (SSR default °C)",
            "Marseille gets less rain (1.3 vs 2.2 days/wk), while Guam · Tumon is far warmer (high 28° vs 14°)." in en_compare_ssr
            and "Their best seasons differ (Guam · Tumon: Feb W4 – Mar W3 · Marseille: Sep W4 – Oct W3)" in en_compare_ssr,
        )
        check("SSR source caption KO (10년 평균 데이터 기준) / EN (10-year historical averages)", "10년 평균 데이터 기준" in ssr["/ko/city/bangkok"] and "10-year historical averages" in ssr["/city/bangkok"])
        check("SSR /ko/city/seoul carries its own insight note", 'data-insight-note="city"' in ssr["/ko/city/seoul"] and "1~2월은 비가 주 0.8일로 적지만, 낮 기온이 3°C 안팎이라 6월보다 날씨 점수가 낮아요." in ssr["/ko/city/seoul"])
        check("SSR /ko/city/honolulu and /ko/city/paris print NO insight note", "data-insight-note" not in ssr["/ko/city/honolulu"] and "data-insight-note" not in ssr["/ko/city/paris"])
        # the whole page has pre-existing copy that names NASA (city deep body / meta);
        # only the note itself must never attribute the numbers to a source name
        note_parts: list[str] = []
        for h in ssr.values():
            note_parts.extend(re.findall(r'<section[^>]*data-insight-note=.*?</section>', h, flags=re.S))
        note_html = "".join(note_parts)
        check("insight-note markup in every SSR page never says NASA / WMO / NOAA", ("NASA" not in note_html) and ("WMO" not in note_html) and ("NOAA" not in note_html) and len(note_html) > 0, str(len(note_html)))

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
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 450)); }")
                return page, errs, net

            def app_errs(errs: list[str]) -> list[str]:
                return [e for e in errs if "Failed to load resource" not in e]

            def bad_net(net: list[str]) -> list[str]:
                # /_vercel/insights/script.js is injected only on Vercel; it 404s on a local `next start`
                # `?_rsc=` prefetches of `?w=` links hit the middleware rewrite proxy, which fetches
                # `http://localhost:<port>/…/w/<n>`; this sandbox has no /etc/hosts, so `localhost`
                # does not resolve (pre-existing: a plain GET /ko/city/guam?w=10 500s the same way).
                return [
                    n
                    for n in net
                    if "/_vercel/insights/" not in n and not ("_rsc=" in n and "?w=" in n)
                ]

            def env_noise(net: list[str]) -> list[str]:
                return [n for n in net if "_rsc=" in n and "?w=" in n]

            def snap_view(page, name: str, sel: str, top_frac: float = 0.52) -> None:
                page.evaluate(
                    """([sel, frac]) => {
                        const el = document.querySelector(sel);
                        const r = el.getBoundingClientRect();
                        const y = window.scrollY + r.top - Math.round(window.innerHeight * frac);
                        window.scrollTo(0, Math.max(0, y));
                    }""",
                    [sel, top_frac],
                )
                page.wait_for_timeout(250)
                page.screenshot(path=str(OUT / name))
                report.setdefault("captures", {})[name] = str(OUT / name)

            def snap_chart_top(page, name: str, offset: int = 64) -> None:
                """compare page: the chart heading just under the 56px sticky header, so the
                whole 52-week chart + the note + the share card sit in one 360×800 frame"""
                page.evaluate(
                    """(off) => {
                        const svg = document.querySelector('svg[role="img"]');
                        const sec = svg ? svg.closest('section') : null;
                        if (!sec) return;
                        const y = window.scrollY + sec.getBoundingClientRect().top - off;
                        window.scrollTo(0, Math.max(0, y));
                    }""",
                    offset,
                )
                page.wait_for_timeout(250)
                page.screenshot(path=str(OUT / name))
                report.setdefault("captures", {})[name] = str(OUT / name)

            # ------------------------------------------------------------ 1. KO city — Bangkok
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/city/bangkok")
            m = page.evaluate(MEASURE)
            notes = page.evaluate(NOTE, "city")
            place = page.evaluate(CITY_PLACE)
            report["ko_bangkok"] = {"measure": m, "notes": notes, "place": place, "errs": app_errs(errs), "net": bad_net(net)[:5], "env_noise": env_noise(net)[:5]}
            check("ko bangkok: no console/page errors, no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("ko bangkok 360: no horizontal overflow", m["docW"] == m["W"] and not m["over"], json.dumps({"docW": m["docW"], "over": m["over"]}, ensure_ascii=False)[:300])
            check("ko bangkok: one insight note, right below the minibar and right above the month list", len(notes) == 1 and place.get("inMonthRankBlock") and place.get("prevIsMinibar") and place.get("nextIsList"), json.dumps(place))
            note_basic_checks("ko bangkok", notes[0], KO_BANGKOK)
            check("ko bangkok: box sits 10px under the minibar", place.get("gapPrev") == 10, str(place.get("gapPrev")))
            snap_view(page, "ko-bangkok-insights.png", '[data-insight-note="city"]', 0.5)
            ctx.close()

            # ------------------------------------------------------------ 2. EN city — Bangkok (US reader)
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/city/bangkok")
            m = page.evaluate(MEASURE)
            notes = page.evaluate(NOTE, "city")
            place = page.evaluate(CITY_PLACE)
            report["en_bangkok"] = {"measure": m, "notes": notes, "place": place, "errs": app_errs(errs), "net": bad_net(net)[:5], "env_noise": env_noise(net)[:5]}
            check("en bangkok: no console/page errors, no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("en bangkok 360: no horizontal overflow", m["docW"] == m["W"] and not m["over"], json.dumps({"docW": m["docW"], "over": m["over"]}, ensure_ascii=False)[:300])
            check("en bangkok: one insight note below the minibar, above the month list", len(notes) == 1 and place.get("prevIsMinibar") and place.get("nextIsList"), json.dumps(place))
            note_basic_checks("en bangkok", notes[0], EN_BANGKOK)
            check("en bangkok: EN source caption '10-year historical averages'", (notes[0].get("source") or {}).get("text") == "10-year historical averages")
            snap_view(page, "en-bangkok-insights.png", '[data-insight-note="city"]', 0.5)
            ctx.close()

            # ------------------------------------------------------------ 3. KO compare — Guam vs Marseille w10
            ctx = new_ctx()
            page, errs, net = open_page(ctx, "/ko/compare/guam-vs-marseille/w10")
            m = page.evaluate(MEASURE)
            notes = page.evaluate(NOTE, "compare")
            place = page.evaluate(COMPARE_PLACE)
            report["ko_compare"] = {"measure": m, "notes": notes, "place": place, "errs": app_errs(errs), "net": bad_net(net)[:5], "env_noise": env_noise(net)[:5]}
            check("ko compare: no console/page errors, no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("ko compare 360: no horizontal overflow", m["docW"] == m["W"] and not m["over"], json.dumps({"docW": m["docW"], "over": m["over"]}, ensure_ascii=False)[:300])
            check("ko compare: one insight note, below the 52-week chart and above the share card", len(notes) == 1 and place.get("afterChart") and place.get("beforeShare"), json.dumps(place))
            note_basic_checks("ko compare", notes[0], KO_GUAM_MRS)
            check("ko compare: box sits 12px under the chart section", place.get("gapAfterChart") == 12, str(place.get("gapAfterChart")))
            snap_chart_top(page, "ko-guam-marseille-w10-insights.png")
            ctx.close()

            # ------------------------------------------------------------ 4. EN compare — Guam vs Marseille w10 (US reader → °F)
            ctx = new_ctx(locale="en-US", cc="US")
            page, errs, net = open_page(ctx, "/compare/guam-vs-marseille/w10")
            # the unit switch (°F) arrives from /api/geo after mount
            page.wait_for_function("() => { const el = document.querySelector('[data-insight-note=\"compare\"]'); return el && el.textContent.includes('°F') || (el && el.textContent.includes('82°')); }", timeout=8000)
            page.wait_for_timeout(200)
            m = page.evaluate(MEASURE)
            notes = page.evaluate(NOTE, "compare")
            place = page.evaluate(COMPARE_PLACE)
            report["en_compare"] = {"measure": m, "notes": notes, "place": place, "errs": app_errs(errs), "net": bad_net(net)[:5], "env_noise": env_noise(net)[:5]}
            check("en compare: no console/page errors, no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:3], "net": bad_net(net)[:3]}, ensure_ascii=False))
            check("en compare 360: no horizontal overflow", m["docW"] == m["W"] and not m["over"], json.dumps({"docW": m["docW"], "over": m["over"]}, ensure_ascii=False)[:300])
            check("en compare: one insight note, below the chart and above the share card", len(notes) == 1 and place.get("afterChart") and place.get("beforeShare"), json.dumps(place))
            note_basic_checks("en compare", notes[0], EN_GUAM_MRS)
            check("en compare (US °F): trade-off line uses °F (high 82° vs 57°)", "high 82° vs 57°" in notes[0]["lines"][0]["text"], notes[0]["lines"][0]["text"])
            snap_chart_top(page, "en-guam-marseille-w10-insights.png")
            ctx.close()

            # ------------------------------------------------------------ 5. regression — other cities / an empty compare
            reg_paths = [
                ("/ko/city/seoul", "city", True),
                ("/ko/city/honolulu", "city", False),
                ("/ko/city/paris", "city", False),
                ("/ko/city/tokyo", "city", True),
                ("/ko/city/dubai", "city", True),
                ("/ko/city/cairo", "city", True),
                ("/city/seoul", "city", True),
                ("/city/honolulu", "city", False),
                ("/city/paris", "city", False),
                ("/ko/compare/seoul-vs-bangkok/w10", "compare", None),
                ("/compare/seoul-vs-bangkok/w10", "compare", None),
                ("/ko/compare/paris-vs-honolulu/w20", "compare", None),
            ]
            reg = {}
            for url, scope, expect in reg_paths:
                ctx = new_ctx(locale="ko-KR" if url.startswith("/ko/") else "en-US", cc="KR" if url.startswith("/ko/") else "US")
                page, errs, net = open_page(ctx, url)
                m = page.evaluate(MEASURE)
                notes = page.evaluate(NOTE, scope)
                reg[url] = {"measure": m, "notes": notes, "errs": app_errs(errs), "net": bad_net(net)[:3], "env_noise": env_noise(net)[:3]}
                tag = url
                check(f"regression {tag}: no console/page errors, no failed request", not app_errs(errs) and not bad_net(net), json.dumps({"errs": app_errs(errs)[:2], "net": bad_net(net)[:2]}, ensure_ascii=False))
                check(f"regression {tag} 360: no horizontal overflow", m["docW"] == m["W"] and not m["over"], json.dumps(m["over"], ensure_ascii=False)[:300])
                if expect is True:
                    check(f"regression {tag}: insight note present (1–2 lines, sane particles, not clipped)", len(notes) == 1 and 1 <= len(notes[0]["lines"]) <= 2 and all(not l["clipped"] for l in notes[0]["lines"]) and ko_particle_sane([l["text"] for l in notes[0]["lines"]]), json.dumps([l["text"] for l in notes[0]["lines"]], ensure_ascii=False)[:300] if notes else "none")
                elif expect is False:
                    check(f"regression {tag}: no insight note rendered", len(notes) == 0, json.dumps(notes, ensure_ascii=False)[:200])
                else:
                    ok_note = len(notes) <= 1 and (len(notes) == 0 or (1 <= len(notes[0]["lines"]) <= 2 and all(not l["clipped"] for l in notes[0]["lines"]) and ko_particle_sane([l["text"] for l in notes[0]["lines"]])))
                    check(f"regression {tag}: note (if any) is 1–2 lines, sane particles, not clipped", ok_note, json.dumps(notes, ensure_ascii=False)[:300])
                ctx.close()
            report["regression"] = reg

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
