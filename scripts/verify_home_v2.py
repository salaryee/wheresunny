#!/usr/bin/env python3
"""Local 360×800 verification for the home redesign (2026-12-21 v2; 2차 tokens 2026-12-22).

Starts `next start` itself and checks, on /ko and / at 360×800:
  1. first-screen and full-page screenshots -> downloads/wheresunny-home-v2-tokens/
  2. first-screen geometry: what is inside 360×800 (holiday card fully inside?)
  3. horizontal overflow: document/container scrollWidth > clientWidth (the region tab bar
     is an intentional horizontal scroller and is reported apart)
  4. the seven GA4 events fired into window.dataLayer by real clicks
  5. EN font bytes (Inter only, ~47 KB), /ko under a US IP stays °C, search input 16px,
     sitemap 200 URLs, canonical, robots.txt
  6. 2차 design tokens: chip tap heights >= 40 px, tabular-nums on every holiday-card number,
     no internal week code (w6 · W19 …) in the card, one number line per row
  7. KR / US / GB origin samples: the reader's own holiday chips and 3 places per chip,
     with the printed text and the link each row opens

Usage: python3 scripts/verify_home_v2.py [--port 3100]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-home-v2-tokens")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3100
BASE = f"http://127.0.0.1:{PORT}"

MEASURE = r"""
() => {
  const W = window.innerWidth, H = window.innerHeight;
  const absBox = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      top: +(r.top + window.scrollY).toFixed(1), bottom: +(r.bottom + window.scrollY).toFixed(1),
      left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120),
    };
  };
  const q = (s) => document.querySelector(s);
  const qa = (s) => Array.from(document.querySelectorAll(s));
  const holiday = q('section[aria-labelledby="holiday-picks"]');
  const timing = qa('section').find((s) => s.querySelector('h2') && /타이밍|Timing/i.test(s.querySelector('h2').innerText));
  const reverse = qa('section').find((s) => s.querySelector('h2') && /휴가 날짜|Already have dates/.test(s.querySelector('h2').innerText));
  const guides = q('#guides-strip') ? q('#guides-strip').closest('section') : null;
  const trust = qa('section').find((s) => s.querySelector('p.mx-auto.max-w-\\[760px\\]'));
  const input = q('input[role="combobox"]');
  const inputStyle = input ? getComputedStyle(input) : null;

  const doc = document.documentElement;
  const scrollWidthOver = [];
  const bleed = [];
  const offscreen = [];
  const scrollers = [];
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      const ox = cs.overflowX;
      if (ox === 'auto' || ox === 'scroll') {
        scrollers.push({ cls: String(el.className).slice(0, 80), sw: el.scrollWidth, cw: el.clientWidth, text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60) });
      } else if (cs.overflowX === 'visible' && cs.textOverflow !== 'ellipsis') {
        // a negative-margin full-bleed child (the sticky tab bar) stretches its parent's scrollWidth
        // on purpose; anything else would be a real layout overflow
        const childBleed = Array.from(el.querySelectorAll('*')).some((c) => {
          const cr = c.getBoundingClientRect();
          return cr.width > 0 && (cr.right > r.right + 1.5 || cr.left < r.left - 1.5);
        });
        const rec = { tag: el.tagName, cls: String(el.className).slice(0, 90), sw: el.scrollWidth, cw: el.clientWidth, text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50) };
        (childBleed ? bleed : scrollWidthOver).push(rec);
      }
    }
    if (cs.position !== 'fixed' && (r.right > W + 0.6 || r.left < -0.6)) {
      const clipped = el.closest('.no-scrollbar, [class*="overflow-x-auto"], [class*="overflow-hidden"]');
      if (!clipped) offscreen.push({ tag: el.tagName, cls: String(el.className).slice(0, 90), left: +r.left.toFixed(1), right: +r.right.toFixed(1), text: (el.innerText || '').trim().slice(0, 50) });
    }
  });

  return {
    viewport: { W, H },
    doc: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight },
    search: input ? { fontSize: inputStyle.fontSize, height: +input.getBoundingClientRect().height.toFixed(1) } : null,
    boxes: {
      header: absBox(q('header')),
      h1: absBox(q('h1')),
      heroSub: absBox(q('h1 + p')),
      search: absBox(q('input[role="combobox"]')?.closest('div')),
      chips: absBox(q('input[role="combobox"]')?.closest('div')?.nextElementSibling?.nextElementSibling),
      ticker: absBox(q('[aria-label="최근 가장 많이 찾은 여행지"], [aria-label="Most-viewed destinations recently"]')),
      holiday: absBox(holiday),
      holidayTitle: absBox(q('#holiday-picks')),
      holidayChipButtons: holiday ? Array.from(holiday.querySelectorAll('button')).map(absBox) : [],
      holidayDetail: holiday ? absBox(holiday.querySelector('p')) : null,
      holidayRows: holiday ? Array.from(holiday.querySelectorAll('ul a')).map(absBox) : [],
      timing: absBox(timing),
      timingH2: timing ? absBox(timing.querySelector('h2')) : null,
      timingLegend: timing ? absBox(timing.querySelector('h2').parentElement.nextElementSibling) : null,
      tabBar: timing ? absBox(timing.querySelector('.sticky')) : null,
      firstTimingCard: timing ? absBox(timing.querySelector('.grid a')) : null,
      reverse: absBox(reverse),
      reverseH2: reverse ? absBox(reverse.querySelector('h2')) : null,
      monthGrid: reverse ? absBox(reverse.querySelector('.grid')) : null,
      guides: absBox(guides),
      trust: absBox(trust),
      footer: absBox(q('footer')),
    },
    inFirstScreen: (() => {
      const out = [];
      const pick = (name) => {
        const el = q(name);
        if (!el) return;
        const r = el.getBoundingClientRect();
        out.push({ name, top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H });
      };
      [['header', 'header'], ['h1', 'h1'], ['holidayTitle', '#holiday-picks'], ['timingH2', 'section h2']].forEach(() => {});
      const h1 = q('h1'); if (h1) { const r = h1.getBoundingClientRect(); out.push({ name: 'h1', top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H }); }
      if (holiday) { const r = holiday.getBoundingClientRect(); out.push({ name: 'holidayCard', top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H }); }
      if (timing) { const h2 = timing.querySelector('h2'); if (h2) { const r = h2.getBoundingClientRect(); out.push({ name: 'timingH2', top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H }); } }
      out.push({ name: 'scrollY', top: Math.round(window.scrollY), bottom: Math.round(window.scrollY), inside: window.scrollY === 0 });
      return out;
    })(),
    holidayHref: holiday ? (holiday.querySelector('ul a')?.getAttribute('href') ?? null) : null,
    holidayChipsText: holiday ? Array.from(holiday.querySelectorAll('button')).map((b) => b.innerText.trim().replace(/\s+/g, ' ')) : null,
    holidayChipTrunc: holiday ? Array.from(holiday.querySelectorAll('button span')).map((s) => ({ t: s.innerText, sw: s.scrollWidth, cw: s.clientWidth })) : null,
    holidayDetailText: holiday ? (holiday.querySelector('p')?.innerText ?? null) : null,
    holidayDetailTrunc: holiday ? (() => { const p = holiday.querySelector('p'); return p ? { sw: p.scrollWidth, cw: p.clientWidth } : null; })() : null,
    holidayRowsText: holiday ? Array.from(holiday.querySelectorAll('ul a')).map((a) => a.innerText.trim().replace(/\s+/g, ' ')) : null,
    holidayRowsGeom: holiday ? Array.from(holiday.querySelectorAll('ul a')).map((a) => ({ h: +a.getBoundingClientRect().height.toFixed(1), sw: a.scrollWidth, cw: a.clientWidth })) : null,
    // one conclusion line (city) + one number line per row: line2 height > 20 px means it wrapped
    holidayRowsShape: holiday ? Array.from(holiday.querySelectorAll('ul a')).map((a) => {
      const lines = Array.from(a.querySelectorAll(':scope > span'));
      const nl = lines[1] || null;
      return {
        line1: lines[0] ? lines[0].innerText.trim().replace(/\s+/g, ' ').slice(0, 40) : null,
        line2: nl ? nl.innerText.trim().replace(/\s+/g, ' ').slice(0, 90) : null,
        line2h: nl ? +nl.getBoundingClientRect().height.toFixed(1) : null,
        rowH: +a.getBoundingClientRect().height.toFixed(1),
      };
    }) : null,
    tokens: (() => {
      const heightOf = (e) => (e ? +e.getBoundingClientRect().height.toFixed(1) : null);
      const afterH = (e) => { if (!e) return null; const cs = getComputedStyle(e, '::after'); const h = parseFloat(cs.height); return cs.content !== 'none' && !Number.isNaN(h) ? h : null; };
      const tuples = (list) => Array.from(list).map((e) => ({ text: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 32), h: heightOf(e), after: afterH(e) }));
      const searchEl = q('input[role="combobox"]');
      const quickRow = searchEl ? searchEl.closest('div').nextElementSibling.nextElementSibling : null;
      const tSec = qa('section').find((s) => s.querySelector('h2') && /타이밍|Timing/i.test(s.querySelector('h2').innerText));
      const rSec = qa('section').find((s) => s.querySelector('h2') && /휴가 날짜|Already have dates/.test(s.querySelector('h2').innerText));
      const tkr = q('[aria-label="최근 가장 많이 찾은 여행지"], [aria-label="Most-viewed destinations recently"]');
      const numeric = [];
      if (holiday) holiday.querySelectorAll('*').forEach((e) => {
        if (e.children.length === 0 && /\d/.test(e.textContent || '')) numeric.push({ text: e.textContent.trim().slice(0, 28), fv: getComputedStyle(e).fontVariantNumeric });
      });
      const codeHits = holiday ? ((holiday.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\d{1,2}(?![0-9])/g) || []) : null;
      return {
        holidayChips: holiday ? tuples(holiday.querySelectorAll('button')) : [],
        quickChips: quickRow ? tuples(quickRow.querySelectorAll('button')) : [],
        regionTabs: tSec ? tuples(tSec.querySelectorAll('.sticky button')) : [],
        monthChips: rSec ? tuples(rSec.querySelectorAll('.grid button')) : [],
        unitToggle: tuples(qa('[aria-label="Temperature unit"] button')),
        langToggle: tuples(qa('[aria-label="언어"] a, [aria-label="Language"] a')),
        headerOrigin: tuples(qa('header button[aria-label]')),
        tickerLink: tkr ? tuples(tkr.querySelectorAll('a')).slice(0, 1) : [],
        numeric,
        numericNotTabular: numeric.filter((n) => n.fv !== 'tabular-nums'),
        weekCodeHits: codeHits,
      };
    })(), 
    legendNoteTrunc: (() => { const s = Array.from(document.querySelectorAll('span')).find((e) => e.className.includes('truncate') && /칸 하나가 한 달|1 bar = 1 month/.test(e.textContent || '')); return s ? { cw: s.clientWidth, sw: s.scrollWidth, text: s.textContent } : null; })(),
    tofu: (() => {
      // characters that often render as a box: arrows, dingbats, emoji-presentation symbols
      const re = /[\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u{1F000}-\u{1FAFF}]/u;
      const hits = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (p && ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(p.tagName)) continue;
        const t = n.textContent || '';
        if (re.test(t)) hits.push(t.trim().slice(0, 40));
      }
      return hits.slice(0, 12);
    })(),
    unitPressed: (() => { const b = document.querySelector('[aria-label="Temperature unit"] button[aria-pressed="true"]'); return b ? b.innerText.trim() : null; })(),
    overflow: { docScrollWidth: doc.scrollWidth, bodyScrollWidth: document.body.scrollWidth, scrollWidthOver: scrollWidthOver.slice(0, 12), bleed: bleed.slice(0, 6), offscreen: offscreen.slice(0, 12), scrollers: scrollers.slice(0, 6) },
  };
}
"""

GA_EVENTS_JS = r"""
() => (window.dataLayer || [])
  .map((a) => (Array.isArray(a) ? a : Array.from(a)))
  .filter((a) => a && a[0] === 'event')
  .map((a) => ({ name: a[1], params: a[2] || {} }))
"""

ARM_PREVENT = """() => {
  window.__preventOnce = (e) => { e.preventDefault(); };
  document.addEventListener('click', window.__preventOnce, { capture: true, once: true });
}"""


def wait_port(url: str, tries: int = 80) -> bool:
    for _ in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def fetch(url: str) -> tuple[int, str, dict]:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 ws-verify"})
    with urllib.request.urlopen(req, timeout=15) as r:
        body = r.read().decode("utf-8", "replace")
        return r.status, body, dict(r.headers)


TICKER_MOCK = json.dumps({
    "ok": True,
    "items": [
        {"rank": 1, "slug": "bangkok", "views": 15, "showCount": True},
        {"rank": 2, "slug": "bali-seminyak", "views": 9, "showCount": True},
        {"rank": 3, "slug": "da-nang", "views": 6, "showCount": True},
    ],
})


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/tmp/ws-verify-server.log", "w")
    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"],
        cwd=str(ROOT), env=env, stdout=log, stderr=subprocess.STDOUT,
    )
    if not wait_port(f"{BASE}/robots.txt"):
        print("server did not start", file=sys.stderr)
        server.terminate()
        return 1

    report: dict = {"layout": {}, "ga": {}, "us_ip_ko": {}, "static": {}}
    try:
        # ---------------------------------------------------------- static checks
        st, sitemap, _ = fetch(f"{BASE}/sitemap.xml")
        locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
        st2, robots, _ = fetch(f"{BASE}/robots.txt")
        st3, en_html, _ = fetch(f"{BASE}/")
        st4, ko_html, _ = fetch(f"{BASE}/ko")
        canon_en = re.search(r'<link rel="canonical" href="([^"]+)"', en_html)
        canon_ko = re.search(r'<link rel="canonical" href="([^"]+)"', ko_html)
        report["static"] = {
            "sitemap_status": st,
            "sitemap_urls": len(locs),
            "sitemap_has_home_en": "https://wheresunny.app/" in locs or "https://wheresunny.app" in locs,
            "robots_status": st2,
            "robots_has_sitemap": "Sitemap: https://wheresunny.app/sitemap.xml" in robots,
            "robots_text": robots.strip().replace("\n", " | "),
            "canonical_en": canon_en.group(1) if canon_en else None,
            "canonical_ko": canon_ko.group(1) if canon_ko else None,
            "en_html_bytes": len(en_html.encode()),
            "ko_html_bytes": len(ko_html.encode()),
        }

        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            # ------------------------------------------------ layout pass (360×800)
            for lang, path, name in (("ko", "/ko", "ko"), ("en", "/", "en")):
                ctx = browser.new_context(viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="ko-KR" if lang == "ko" else "en-US")
                page = ctx.new_page()
                # locally there is no Neon database, so the live views ticker is empty and the
                # page would sit 42 px higher than the production first screen; this mock draws
                # the row exactly as the live home does
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                fonts, console, failed = [], [], []
                page.on("request", lambda r: fonts.append(r.url) if r.resource_type == "font" else None)
                page.on("console", lambda m: console.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("response", lambda r: failed.append(f"{r.status} {r.url[:90]}") if r.status >= 400 else None)
                page.goto(BASE + path, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 500)); }")
                try:
                    page.wait_for_selector('[aria-label="최근 가장 많이 찾은 여행지"], [aria-label="Most-viewed destinations recently"]', timeout=5000)
                except Exception:
                    pass
                m = page.evaluate(MEASURE)
                m["fonts"] = sorted(set(fonts))
                m["consoleErrors"] = console[:8]
                m["failedRequests"] = failed[:8]
                page.screenshot(path=str(OUT / f"{name}-first-360.png"))
                page.screenshot(path=str(OUT / f"{name}-full-360.png"), full_page=True)
                report["layout"][name] = m
                ctx.close()

            # ------------------------------------------------ GA4: seven events on /ko
            ctx = browser.new_context(viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="ko-KR")
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(BASE + "/ko", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 600)); }")
            ga: dict = {}

            def events():
                return page.evaluate(GA_EVENTS_JS)

            def names():
                return [e["name"] for e in events()]

            ga["dataLayer_ready"] = page.evaluate("typeof window.gtag === 'function' && Array.isArray(window.dataLayer)")

            # 1. holiday_chip_click (second chip) — the rows must change without a request
            before_rows = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a')).map(a => a.innerText.replace(/\\s+/g,' '))")
            page.locator('section[aria-labelledby="holiday-picks"] button').nth(1).click()
            page.wait_for_timeout(200)
            after_rows = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a')).map(a => a.innerText.replace(/\\s+/g,' '))")
            ev = [e for e in events() if e["name"] == "holiday_chip_click"]
            href_now = page.evaluate("document.querySelector('section[aria-labelledby=\"holiday-picks\"] ul a')?.getAttribute('href')")
            ga["holiday_chip_click"] = {
                "fired": len(ev) > 0, "last": ev[-1] if ev else None,
                "rows_before": before_rows[:1], "rows_after": after_rows[:1], "rows_changed": before_rows != after_rows,
                "href_after_chip": href_now,
            }

            # 2. holiday_city_click (first row link, navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] ul a').first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "holiday_city_click"]
            ga["holiday_city_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            # 3. origin_change via the header origin sheet
            page.locator('header button[aria-label="출발지 선택"]').click()
            page.wait_for_selector('[role="dialog"]', timeout=5000)
            page.wait_for_selector('[role="dialog"] button', timeout=5000)
            page.locator('[role="dialog"] button', has_text="부산").first.click()
            page.wait_for_timeout(600)
            try:
                page.wait_for_function("document.body.innerText.includes('부산보다')", timeout=4000)
            except Exception:
                pass
            ev = [e for e in events() if e["name"] == "origin_change"]
            header_text = page.evaluate("document.querySelector('header')?.innerText.replace(/\\s+/g,' ')")
            rows_busan = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a')).map(a => a.innerText.replace(/\\s+/g,' '))")
            ga["origin_change"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "header": header_text, "rows": rows_busan}

            # 4. timing_card_click (first timing card, navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('a', has_text="추천 주간").first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "timing_card_click"]
            ga["timing_card_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            # 5. region_tab_click (동남아)
            page.get_by_role("button", name="동남아", exact=True).click()
            page.wait_for_timeout(150)
            ev = [e for e in events() if e["name"] == "region_tab_click"]
            ga["region_tab_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None}

            # 6. month_chip_click (9월)
            page.get_by_role("button", name="9월", exact=True).click()
            page.wait_for_timeout(150)
            ev = [e for e in events() if e["name"] == "month_chip_click"]
            ga["month_chip_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None}

            # 7. guide_click (first guide card in the moved strip, navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="guides-strip"] ul a').first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "guide_click"]
            ga["guide_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            ga["all_events"] = names()
            report["ga"] = ga
            ctx.close()

            # ------------------------------------------------ US IP on /ko stays °C
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="en-US",
                extra_http_headers={"x-vercel-ip-country": "US", "x-vercel-ip-city": "Los%20Angeles"},
            )
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(BASE + "/ko", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 600)); }")
            try:
                page.wait_for_function("document.querySelector('header').innerText.includes('로스앤젤레스')", timeout=5000)
                page.wait_for_function("document.body.innerText.includes('로스앤젤레스보다')", timeout=5000)
            except Exception:
                pass
            us = page.evaluate(MEASURE)
            geo = page.evaluate("fetch('/api/geo', {cache:'no-store'}).then(r => r.json())")
            report["us_ip_ko"] = {
                "geo": geo,
                "unitPressed": us["unitPressed"],
                "header": us["boxes"]["header"]["text"] if us["boxes"]["header"] else None,
                "chips": us["holidayChipsText"],
                "rows": us["holidayRowsText"],
                "search": us["search"],
            }
            ctx.close()

            # ------------------------------------------------ EN with a GB IP: holiday chips + lazy table
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="en-GB",
                extra_http_headers={"x-vercel-ip-country": "GB", "x-vercel-ip-city": "London"},
            )
            page = ctx.new_page()
            gb_req = []
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.on("request", lambda r: gb_req.append(r.url.replace(BASE, "")) if any(x in r.url for x in ("/api/holiday-picks", "/api/series/", "/data/holidays/")) else None)
            page.goto(BASE + "/", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
            try:
                page.wait_for_function("document.body.innerText.includes('from London') || document.querySelector('header').innerText.includes('London')", timeout=6000)
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                page.wait_for_function("/Good Friday|Early May/.test(document.querySelector('section[aria-labelledby=\"holiday-picks\"]').innerText)", timeout=6000)
            except Exception as e:
                pass
            page.wait_for_timeout(400)
            gb = page.evaluate(MEASURE)
            gb_pre = list(gb_req)
            # the third chip names a week the page did not ship (w13) -> the full table is fetched once
            page.get_by_role("button", name="Good Friday", exact=True).click()
            try:
                page.wait_for_function("/Good Friday/.test(document.querySelector('section[aria-labelledby=\"holiday-picks\"] p')?.innerText || '')", timeout=5000)
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=5000)
            except Exception:
                pass
            page.wait_for_timeout(300)
            gb2 = page.evaluate(MEASURE)
            report["en_gb"] = {
                "header": gb["boxes"]["header"]["text"] if gb["boxes"]["header"] else None,
                "chips": gb["holidayChipsText"],
                "detail": gb["holidayDetailText"],
                "rows": gb["holidayRowsText"],
                "href": gb["holidayHref"],
                "requests": gb_req,
                "holidayH": gb["boxes"]["holiday"]["h"] if gb["boxes"]["holiday"] else None,
                "overflow": gb["overflow"],
                "after_good_friday": {
                    "detail": gb2["holidayDetailText"],
                    "rows": gb2["holidayRowsText"],
                    "href": gb2["holidayHref"],
                    "holidayH": gb2["boxes"]["holiday"]["h"] if gb2["boxes"]["holiday"] else None,
                    "requests_added": [r for r in gb_req if r not in gb_pre],
                },
            }
            page.screenshot(path=str(OUT / "en-gb-first-360.png"))
            ctx.close()

            # ------------------------------------------------ EN with a TH IP: no holiday file -> season-week fallback
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="en-US",
                extra_http_headers={"x-vercel-ip-country": "TH", "x-vercel-ip-city": "Bangkok"},
            )
            page = ctx.new_page()
            th_req = []
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.on("request", lambda r: th_req.append(r.url.replace(BASE, "")) if any(x in r.url for x in ("/api/holiday-picks", "/api/series/", "/data/holidays/")) else None)
            page.goto(BASE + "/", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
            try:
                # no holiday file for TH: the season chips say when in the season, never an internal week code
                page.wait_for_function("/Early Feb/.test(document.querySelector('section[aria-labelledby=\"holiday-picks\"]')?.innerText || '')", timeout=6000)
                page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
            except Exception:
                pass
            page.wait_for_timeout(300)
            th = page.evaluate(MEASURE)
            report["en_th"] = {
                "header": th["boxes"]["header"]["text"] if th["boxes"]["header"] else None,
                "chips": th["holidayChipsText"],
                "detail": th["holidayDetailText"],
                "rows": th["holidayRowsText"],
                "href": th["holidayHref"],
                "weekCodeHits": th["tokens"]["weekCodeHits"],
                "requests": th_req,
            }
            page.screenshot(path=str(OUT / "en-th-first-360.png"))
            ctx.close()

            # ------------------------------------------------ origin samples: KR · US · GB
            # The reader's holiday chips follow the departure country (IP country + ?from=):
            # /ko?from=seoul under a KR IP, /?from=new-york under a US IP, /?from=london under a GB IP.
            # For each country all three chips are tapped and every row's printed text and href recorded.
            samples = {}
            for key, path, ip_cc, ip_city, from_slug, loc, shot in (
                ("kr", "/ko", "KR", "Seoul", "seoul", "ko-KR", "sample-kr-first-360.png"),
                ("us", "/", "US", "New%20York", "new-york", "en-US", "sample-us-first-360.png"),
                ("gb", "/", "GB", "London", "london", "en-GB", "sample-gb-first-360.png"),
            ):
                ctx = browser.new_context(
                    viewport={"width": 360, "height": 800}, device_scale_factor=2, locale=loc,
                    extra_http_headers={"x-vercel-ip-country": ip_cc, "x-vercel-ip-city": ip_city},
                )
                page = ctx.new_page()
                sample_req = []
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.on("request", lambda r: sample_req.append(r.url.replace(BASE, "")) if any(x in r.url for x in ("/api/holiday-picks", "/api/series/", "/data/holidays/", "/api/geo")) else None)
                page.goto(f"{BASE}{path}?from={from_slug}", wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 900)); }")
                try:
                    page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                except Exception:
                    pass
                geo = page.evaluate("fetch('/api/geo', {cache:'no-store'}).then(r => r.json())")
                page.screenshot(path=str(OUT / shot))
                chips = page.locator('section[aria-labelledby="holiday-picks"] button')
                n = chips.count()
                items = []
                for i in range(n):
                    chips.nth(i).click()
                    try:
                        page.wait_for_function("document.querySelector('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                    except Exception:
                        pass
                    page.wait_for_timeout(450)
                    snap = page.evaluate("() => { const h = document.querySelector('section[aria-labelledby=\"holiday-picks\"]'); const on = h.querySelector('button[aria-pressed=\"true\"]'); return { chip: on ? on.innerText.replace(/\\s+/g, ' ').trim() : null, detail: (h.querySelector('p')?.innerText ?? '').trim(), rows: Array.from(h.querySelectorAll('ul a')).map(a => ({ text: a.innerText.replace(/\\s+/g, ' ').trim(), href: a.getAttribute('href') })), holidayBottom: +((h.getBoundingClientRect().bottom + scrollY).toFixed(1)), weekCodeHits: ((h.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\\d{1,2}(?![0-9])/g) || []) }; }")
                    items.append(snap)
                header = page.evaluate("document.querySelector('header')?.innerText.replace(/\\s+/g, ' ').trim()")
                samples[key] = {
                    "path": path, "from": from_slug, "ip": f"{ip_cc}/{ip_city}",
                    "geo": geo, "header": header, "requests": sample_req, "chips": items,
                }
                ctx.close()
            report["origin_samples"] = samples

            # ------------------------------------------------ desktop sanity (1280×900)
            for lang, path, name in (("ko", "/ko", "ko"), ("en", "/", "en")):
                ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1, locale="ko-KR" if lang == "ko" else "en-US")
                page = ctx.new_page()
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.goto(BASE + path, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
                d = page.evaluate(MEASURE)
                report.setdefault("desktop", {})[name] = {
                    "docScrollWidth": d["doc"]["scrollWidth"], "clientWidth": d["doc"]["clientWidth"],
                    "holiday": d["boxes"]["holiday"], "scrollWidthOver": d["overflow"]["scrollWidthOver"], "offscreen": d["overflow"]["offscreen"],
                }
                page.screenshot(path=str(OUT / f"{name}-desktop-1280.png"))
                ctx.close()

            # ------------------------------------------------ EN cold-load font bytes
            ctx = browser.new_context(viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="en-US")
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            font_resp = []

            def on_resp(r):
                if r.request.resource_type == "font":
                    try:
                        font_resp.append({"url": r.url, "bytes": len(r.body())})
                    except Exception:
                        font_resp.append({"url": r.url, "bytes": None})

            page.on("response", on_resp)
            page.goto(BASE + "/", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 500)); }")
            report["en_fonts"] = {"requests": font_resp, "total_bytes": sum(f["bytes"] or 0 for f in font_resp)}
            ctx.close()

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))

    # ---------------------------------------------------------------- console summary
    for k, m in report["layout"].items():
        b = m["boxes"]
        print("=====", k)
        for key in ("header", "h1", "heroSub", "search", "chips", "ticker", "holiday", "holidayTitle", "timing", "timingH2", "timingLegend", "tabBar", "firstTimingCard", "reverse", "guides", "trust", "footer"):
            v = b.get(key)
            if v:
                print(f"  {key:15s} top={v['top']:7.1f} bottom={v['bottom']:7.1f} h={v['h']:6.1f} w={v['w']:6.1f}  {v['text'][:52]}")
        print("  chips:", m["holidayChipsText"], "| trunc:", [c for c in m["holidayChipTrunc"] if c["sw"] > c["cw"] + 1])
        print("  detail:", m["holidayDetailText"], "| trunc:", m["holidayDetailTrunc"])
        print("  rows:", m["holidayRowsText"])
        print("  rowsGeom:", m["holidayRowsGeom"])
        print("  href:", m["holidayHref"])
        print("  search:", m["search"], "| unit:", m["unitPressed"])
        print("  legendNote:", m["legendNoteTrunc"])
        tk = m["tokens"]
        print("  touch: holiday", [(c["text"], c["h"]) for c in tk["holidayChips"]], "| quick", sorted(set(c["h"] for c in tk["quickChips"])), "| tabs", sorted(set(c["h"] for c in tk["regionTabs"])), "| month", sorted(set(c["h"] for c in tk["monthChips"])))
        print("  touch: unit", [(c["text"], c["h"]) for c in tk["unitToggle"]], "| lang", [(c["text"], c["h"], c["after"]) for c in tk["langToggle"]], "| origin", [(c["text"], c["h"]) for c in tk["headerOrigin"]], "| ticker", [(c["text"][:14], c["h"]) for c in tk["tickerLink"]])
        print("  tnum: numeric", len(tk["numeric"]), "not-tabular", tk["numericNotTabular"], "| weekCodeHits", tk["weekCodeHits"])
        print("  rowsShape:", json.dumps(m["holidayRowsShape"], ensure_ascii=False))
        print("  inFirstScreen:", m["inFirstScreen"])
        print("  tofu/hand glyphs left:", m["tofu"])
        print("  fonts:", m["fonts"])
        print("  doc:", m["doc"])
        print("  overflow:", json.dumps(m["overflow"], ensure_ascii=False)[:1400])
        print("  consoleErrors:", m["consoleErrors"], "|", m.get("failedRequests"))
    print("===== ga")
    for k, v in report["ga"].items():
        if k == "all_events":
            print("  all:", v)
        else:
            print(" ", k, json.dumps(v, ensure_ascii=False)[:300])
    print("===== us_ip_ko", json.dumps(report["us_ip_ko"], ensure_ascii=False)[:700])
    print("===== en_gb", json.dumps(report.get("en_gb", {}), ensure_ascii=False)[:1200])
    print("===== en_th", json.dumps(report.get("en_th", {}), ensure_ascii=False)[:700])
    print("===== origin_samples")
    for k, v in report.get("origin_samples", {}).items():
        print(" ", k, v["header"], "| geo", v["geo"].get("country"), v["geo"].get("slug"), "| req", v["requests"][:4])
        for it in v["chips"]:
            print("   [", it["chip"], "]", it["detail"], "| bottom", it["holidayBottom"], "| codes", it["weekCodeHits"])
            for r in it["rows"]:
                print("      -", r["text"], "=>", r["href"])
    print("===== en_fonts", report["en_fonts"])
    print("===== static", json.dumps(report["static"], ensure_ascii=False))
    print("saved", OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
