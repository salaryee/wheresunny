#!/usr/bin/env python3
"""Local 360×800 verification for the home v3 (2026-12-22):
   Content A — 연휴·징검다리 기준 업그레이드 (holiday card)
   Content B — 휴가 기간별 가장 맑은 곳 (monthly board)

Starts `next start` itself and checks, on /ko and / at 360×800:
  1. screenshots -> downloads/wheresunny-home-v3-vacation/
       ko-first-360.png · ko-seollal-4d-360.png · ko-seollal-9d-360.png ·
       en-first-360.png · ko-vacation-360.png · en-vacation-360.png
  2. first-screen geometry: HolidayCard bottom <= 800 in both languages
  3. horizontal overflow: document scrollWidth === 360, no non-scroller overflow
  4. the holiday card (A): calendar-computed chips + `N일 연휴` / `M/D 연차 시 N일` detail,
     3 rows (short break → 3 near · 5+ day break → 2 near + 1 far), no internal week code
  5. the vacation board (B): duration chips + 12 months → 3 cards instantly, tier region
     rules (KO/EN from the departure region), month page link (/ko/month/N · /best-time/…)
  6. GA4 events: vacation_duration_click · vacation_city_click · vacation_month_open
     plus the existing holiday_chip_click / holiday_city_click / month_chip_click
  7. design tokens: touch >= 40 px, tabular-nums on every number, no tofu glyphs
  8. KR / US / GB origin samples: holiday chips + all 12 months × 3 duration tiers
  9. EN cold-load font bytes (~47.5 KB), sitemap/robots/canonical, month pages 200

Usage: python3 scripts/verify_home_v3_vacation.py [--port 3131]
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
OUT = pathlib.Path("/workspace/downloads/wheresunny-home-v3-vacation")
OUT.mkdir(parents=True, exist_ok=True)
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3131
BASE = f"http://127.0.0.1:{PORT}"

REGIONS = [
    "europe", "east-asia", "southeast-asia", "north-america", "oceania",
    "latin-america", "middle-east", "africa", "caribbean", "south-asia",
]
ALLOWED = {
    "kr": {
        "short": ["east-asia", "southeast-asia"],
        "mid": ["east-asia", "southeast-asia", "oceania", "middle-east"],
        "long": REGIONS,
    },
    "us": {
        "short": ["north-america"],
        "mid": ["north-america", "caribbean", "latin-america"],
        "long": REGIONS,
    },
    "gb": {
        "short": ["europe"],
        "mid": ["europe"],
        "long": REGIONS,
    },
}

MEASURE = r"""
() => {
  const W = window.innerWidth, H = window.innerHeight;
  const q = (s) => document.querySelector(s);
  const qa = (s) => Array.from(document.querySelectorAll(s));
  const absBox = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      top: +(r.top + window.scrollY).toFixed(1), bottom: +(r.bottom + window.scrollY).toFixed(1),
      left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 140),
    };
  };
  const holiday = q('section[aria-labelledby="holiday-picks"]');
  const vacation = q('section[aria-labelledby="vacation-title"]');
  const timing = qa('section').find((s) => s.querySelector('h2') && /타이밍|Timing/i.test(s.querySelector('h2').innerText));
  const doc = document.documentElement;

  const scrollWidthOver = [], bleed = [], offscreen = [], scrollers = [];
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      const ox = cs.overflowX;
      if (ox === 'auto' || ox === 'scroll') {
        scrollers.push({ cls: String(el.className).slice(0, 70), sw: el.scrollWidth, cw: el.clientWidth, text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50) });
      } else if (ox === 'visible' && cs.textOverflow !== 'ellipsis') {
        const childBleed = Array.from(el.querySelectorAll('*')).some((c) => {
          const cr = c.getBoundingClientRect();
          return cr.width > 0 && (cr.right > r.right + 1.5 || cr.left < r.left - 1.5);
        });
        const rec = { tag: el.tagName, cls: String(el.className).slice(0, 90), sw: el.scrollWidth, cw: el.clientWidth, text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60) };
        (childBleed ? bleed : scrollWidthOver).push(rec);
      }
    }
    if (cs.position !== 'fixed' && (r.right > W + 0.6 || r.left < -0.6)) {
      const clipped = el.closest('.no-scrollbar, [class*="overflow-x-auto"], [class*="overflow-hidden"]');
      if (!clipped) offscreen.push({ tag: el.tagName, cls: String(el.className).slice(0, 80), left: +r.left.toFixed(1), right: +r.right.toFixed(1), text: (el.innerText || '').trim().slice(0, 40) });
    }
  });

  const numeric = [];
  const scanNumeric = (root) => {
    if (!root) return;
    root.querySelectorAll('*').forEach((e) => {
      if (e.children.length === 0 && /\d/.test(e.textContent || '')) numeric.push({ text: e.textContent.trim().slice(0, 26), fv: getComputedStyle(e).fontVariantNumeric });
    });
  };
  scanNumeric(holiday); scanNumeric(vacation);
  const h = holiday;
  const v = vacation;
  const detailP = h ? h.querySelector('p') : null;
  const optGroup = h ? h.querySelector('div[role="group"][aria-label*="연차"], div[role="group"][aria-label*="leave"]') : null;
  const detailGeom = detailP ? (() => {
    const r = detailP.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(detailP).lineHeight) || 0;
    return { text: detailP.innerText.trim(), sw: detailP.scrollWidth, cw: detailP.clientWidth, h: +r.height.toFixed(1), lh: +lh.toFixed(1), lines: lh ? Math.round(r.height / lh) : null };
  })() : null;

  return {
    viewport: { W, H },
    doc: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, scrollHeight: doc.scrollHeight },
    boxes: {
      header: absBox(q('header')), h1: absBox(q('h1')), search: absBox(q('input[role="combobox"]')),
      ticker: absBox(q('[aria-label="최근 가장 많이 찾은 여행지"], [aria-label="Most-viewed destinations recently"]')),
      holiday: absBox(holiday), holidayDetail: absBox(detailP), optionsGroup: absBox(optGroup),
      timingH2: timing ? absBox(timing.querySelector('h2')) : null,
      vacation: absBox(v), vacationTitle: v ? absBox(v.querySelector('h2')) : null,
      durationGroup: v ? absBox(v.querySelector('[role="group"]')) : null,
      monthGrid: v ? absBox(v.querySelectorAll('[role="group"]')[1]) : null,
      vacationHead: v ? absBox(v.querySelector('h3')) : null,
      vacationCards: v ? absBox(v.querySelector('ol')) : null,
      vacationOpen: v ? absBox(v.querySelector('a[href*="/month/"], a[href*="/best-time/"]')) : null,
    },
    inFirstScreen: (() => {
      const out = [];
      if (holiday) { const r = holiday.getBoundingClientRect(); out.push({ name: 'holidayCard', top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H }); }
      if (timing) { const h2 = timing.querySelector('h2'); if (h2) { const r = h2.getBoundingClientRect(); out.push({ name: 'timingH2', top: Math.round(r.top), bottom: Math.round(r.bottom), inside: r.bottom <= H }); } }
      return out;
    })(),
    holiday: h ? {
      chips: Array.from(h.querySelectorAll('button:not([data-option])')).map((b) => ({ label: b.innerText.trim().replace(/\s+/g, ' '), title: b.getAttribute('title'), h: +b.getBoundingClientRect().height.toFixed(1), sw: b.scrollWidth, cw: b.clientWidth })),
      options: optGroup ? Array.from(optGroup.querySelectorAll('button')).map((b) => {
        const r = b.getBoundingClientRect();
        const af = getComputedStyle(b, '::after');
        const at = parseFloat(af.top) || 0, ab = parseFloat(af.bottom) || 0;
        return {
          text: b.innerText.trim().replace(/\s+/g, ' '), pressed: b.getAttribute('aria-pressed'),
          h: +r.height.toFixed(1), w: +r.width.toFixed(1), hitH: +(r.height - at - ab).toFixed(1),
          leaveDays: b.getAttribute('data-leave-days'), days: b.getAttribute('data-days'), title: b.getAttribute('title'),
        };
      }) : null,
      detail: detailGeom,
      rows: Array.from(h.querySelectorAll('ul li')).map((li) => {
        const a = li.querySelector('a');
        return { slug: li.getAttribute('data-slug'), segment: li.getAttribute('data-segment'), text: a ? a.innerText.replace(/\s+/g, ' ').trim() : '', href: a ? a.getAttribute('href') : null, h: +li.getBoundingClientRect().height.toFixed(1) };
      }),
      weekCodeHits: ((h.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\d{1,2}(?![0-9])/g) || []),
    } : null,
    vacation: v ? {
      title: v.querySelector('h2') ? v.querySelector('h2').innerText.trim() : null,
      sub: v.querySelector('h2 + p') ? v.querySelector('h2 + p').innerText.trim() : null,
      tierButtons: Array.from(v.querySelectorAll('[data-duration]')).map((b) => ({ id: b.getAttribute('data-duration'), label: b.innerText.trim(), h: +b.getBoundingClientRect().height.toFixed(1), pressed: b.getAttribute('aria-pressed') })),
      tierHint: (() => { const groups = v.querySelectorAll('[role="group"]'); const p = groups[0] ? groups[0].nextElementSibling : null; return p ? p.innerText.trim() : null; })(),
      monthButtons: Array.from(v.querySelectorAll('[data-month]')).map((b) => ({ m: b.getAttribute('data-month'), label: b.innerText.trim(), h: +b.getBoundingClientRect().height.toFixed(1), pressed: b.getAttribute('aria-pressed') })),
      head: v.querySelector('h3') ? v.querySelector('h3').innerText.trim() : null,
      hint: v.querySelector('h3 + p') ? v.querySelector('h3 + p').innerText.trim() : null,
      cards: Array.from(v.querySelectorAll('ol li')).map((li) => {
        const a = li.querySelector('a');
        return { slug: li.getAttribute('data-slug'), week: li.getAttribute('data-week'), region: li.getAttribute('data-region'), text: (li.innerText || '').replace(/\s+/g, ' ').trim(), href: a ? a.getAttribute('href') : null, h: +li.getBoundingClientRect().height.toFixed(1) };
      }),
      openHref: (() => { const a = v.querySelector('a[href*="/month/"], a[href*="/best-time/"]'); return a ? a.getAttribute('href') : null; })(),
      openText: (() => { const a = v.querySelector('a[href*="/month/"], a[href*="/best-time/"]'); return a ? a.innerText.trim() : null; })(),
      openH: (() => { const a = v.querySelector('a[href*="/month/"], a[href*="/best-time/"]'); return a ? +a.getBoundingClientRect().height.toFixed(1) : null; })(),
    } : null,
    tokens: { numericCount: numeric.length, numericNotTabular: numeric.filter((n) => n.fv !== 'tabular-nums') },
    tofu: (() => {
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

TICKER_MOCK = json.dumps({
    "ok": True,
    "items": [
        {"rank": 1, "slug": "bangkok", "views": 15, "showCount": True},
        {"rank": 2, "slug": "bali-seminyak", "views": 9, "showCount": True},
        {"rank": 3, "slug": "da-nang", "views": 6, "showCount": True},
    ],
})


def wait_port(url: str, tries: int = 80) -> bool:
    for _ in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def fetch(url: str) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 ws-verify"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status, r.read().decode("utf-8", "replace")


VAC_READ_JS = r"""
() => {
  const v = document.querySelector('section[aria-labelledby="vacation-title"]');
  if (!v) return null;
  return {
    head: v.querySelector('h3') ? v.querySelector('h3').innerText.trim() : null,
    pressedTier: (Array.from(v.querySelectorAll('[data-duration]')).find((b) => b.getAttribute('aria-pressed') === 'true') || {}).getAttribute
      ? Array.from(v.querySelectorAll('[data-duration]')).find((b) => b.getAttribute('aria-pressed') === 'true').getAttribute('data-duration') : null,
    pressedMonth: (Array.from(v.querySelectorAll('[data-month]')).find((b) => b.getAttribute('aria-pressed') === 'true') || {}).getAttribute
      ? Array.from(v.querySelectorAll('[data-month]')).find((b) => b.getAttribute('aria-pressed') === 'true').getAttribute('data-month') : null,
    openHref: (() => { const a = v.querySelector('a[href*="/month/"], a[href*="/best-time/"]'); return a ? a.getAttribute('href') : null; })(),
    cards: Array.from(v.querySelectorAll('ol li')).map((li) => ({
      slug: li.getAttribute('data-slug'), week: li.getAttribute('data-week'), region: li.getAttribute('data-region'),
      text: (li.innerText || '').replace(/\s+/g, ' ').trim(),
      href: li.querySelector('a') ? li.querySelector('a').getAttribute('href') : null,
    })),
  };
}
"""

HOLIDAY_READ_JS = r"""
() => {
  const h = document.querySelector('section[aria-labelledby="holiday-picks"]');
  if (!h) return null;
  const on = h.querySelector('div[role="group"] button[aria-pressed="true"]');
  return {
    chip: on ? on.innerText.replace(/\s+/g, ' ').trim() : null,
    detail: (h.querySelector('p') ? h.querySelector('p').innerText : '').trim(),
    options: Array.from(h.querySelectorAll('div[role="group"] button[data-option]')).map((b) => ({
      text: b.innerText.trim().replace(/\s+/g, ' '), leaveDays: b.getAttribute('data-leave-days'), days: b.getAttribute('data-days'),
      pressed: b.getAttribute('aria-pressed'), title: b.getAttribute('title'),
    })),
    rows: Array.from(h.querySelectorAll('ul li')).map((li) => ({
      slug: li.getAttribute('data-slug'), segment: li.getAttribute('data-segment'),
      text: (li.innerText || '').replace(/\s+/g, ' ').trim(),
      href: li.querySelector('a') ? li.querySelector('a').getAttribute('href') : null,
    })),
    holidayBottom: +((h.getBoundingClientRect().bottom + scrollY).toFixed(1)),
    weekCodeHits: ((h.innerText || '').match(/(?:^|[^A-Za-z0-9])[wW]\d{1,2}(?![0-9])/g) || []),
  };
}
"""


def main() -> int:
    env = dict(os.environ)
    env["PATH"] = f"{NODE_BIN}:{env.get('PATH', '')}"
    log = open("/workspace/tmp/ws-verify-v3-server.log", "w")
    src = (ROOT / "scripts/verify_ui.py").read_text()
    CMEASURE = re.search(r'MEASURE = r"""(.*?)"""', src, re.S).group(1)
    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"],
        cwd=str(ROOT), env=env, stdout=log, stderr=subprocess.STDOUT,
    )
    if not wait_port(f"{BASE}/robots.txt"):
        print("server did not start", file=sys.stderr)
        server.terminate()
        return 1

    report: dict = {"layout": {}, "ga": {}, "vacation_samples": {}, "holiday_samples": {}}
    try:
        st, sitemap = fetch(f"{BASE}/sitemap.xml")
        locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
        st2, robots = fetch(f"{BASE}/robots.txt")
        st3, en_html = fetch(f"{BASE}/")
        st4, ko_html = fetch(f"{BASE}/ko")
        canon_en = re.search(r'<link rel="canonical" href="([^"]+)"', en_html)
        canon_ko = re.search(r'<link rel="canonical" href="([^"]+)"', ko_html)
        m_ko, _ = fetch(f"{BASE}/ko/month/1")
        m_en, _ = fetch(f"{BASE}/best-time/january")
        report["static"] = {
            "sitemap_status": st, "sitemap_urls": len(locs),
            "robots_status": st2, "robots_has_sitemap": "Sitemap: https://wheresunny.app/sitemap.xml" in robots,
            "canonical_en": canon_en.group(1) if canon_en else None,
            "canonical_ko": canon_ko.group(1) if canon_ko else None,
            "en_html_bytes": len(en_html.encode()), "ko_html_bytes": len(ko_html.encode()),
            "month_page_ko_status": m_ko, "month_page_en_status": m_en,
        }

        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])

            # ------------------------------------------------ layout pass (360×800)
            for lang, path, name, cc, city, loc in (
                ("ko", "/ko", "ko", "KR", "Seoul", "ko-KR"),
                ("en", "/", "en", "US", "New%20York", "en-US"),
            ):
                ctx = browser.new_context(
                    viewport={"width": 360, "height": 800}, device_scale_factor=2, locale=loc,
                    extra_http_headers={"x-vercel-ip-country": cc, "x-vercel-ip-city": city},
                )
                page = ctx.new_page()
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                fonts, console, failed = [], [], []
                page.on("request", lambda r: fonts.append(r.url) if r.resource_type == "font" else None)
                page.on("console", lambda m: console.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("response", lambda r: failed.append(f"{r.status} {r.url[:90]}") if r.status >= 400 else None)
                page.goto(BASE + path, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 700)); }")
                try:
                    page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                except Exception:
                    pass
                page.wait_for_timeout(400)
                m = page.evaluate(MEASURE)
                m["fonts"] = sorted(set(fonts))
                m["consoleErrors"] = console[:8]
                m["failedRequests"] = failed[:8]
                page.screenshot(path=str(OUT / f"{name}-first-360.png"))
                page.screenshot(path=str(OUT / f"{name}-full-360.png"), full_page=True)
                # the whole vacation section at the top of the 360×800 viewport
                page.evaluate("() => { const s = document.querySelector('section[aria-labelledby=\"vacation-title\"]'); if (s) window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 64); }")
                page.wait_for_timeout(250)
                page.screenshot(path=str(OUT / f"{name}-vacation-360.png"))
                sec = page.locator('section[aria-labelledby="vacation-title"]')
                if sec.count():
                    sec.first.screenshot(path=str(OUT / f"{name}-vacation-section-360.png"))
                report["layout"][name] = m
                ctx.close()

            # ------------------------------------------------ GA4 events on /ko
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="ko-KR",
                extra_http_headers={"x-vercel-ip-country": "KR", "x-vercel-ip-city": "Seoul"},
            )
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(BASE + "/ko?from=seoul", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 700)); }")
            ga: dict = {}

            def events():
                return page.evaluate(GA_EVENTS_JS)

            ga["dataLayer_ready"] = page.evaluate("typeof window.gtag === 'function' && Array.isArray(window.dataLayer)")

            # 1. holiday_chip_click (second chip)
            before = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a')).map(a => a.innerText.replace(/\\s+/g,' '))")
            page.locator('section[aria-labelledby="holiday-picks"] button:not([data-option])').nth(1).click()
            page.wait_for_timeout(250)
            after = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a')).map(a => a.innerText.replace(/\\s+/g,' '))")
            ev = [e for e in events() if e["name"] == "holiday_chip_click"]
            ga["holiday_chip_click"] = {
                "fired": len(ev) > 0, "last": ev[-1] if ev else None,
                "rows_before": before[:1], "rows_after": after[:1], "rows_changed": before != after,
                "detail_after": page.locator('section[aria-labelledby="holiday-picks"] p').inner_text(),
            }

            # 2. holiday_city_click (first row link, navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="holiday-picks"] ul a').first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "holiday_city_click"]
            ga["holiday_city_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            # 3. vacation_duration_click (5~6일)
            vac_rows_before = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"vacation-title\"] ol li')).map(li => li.innerText.replace(/\\s+/g,' '))")
            page.locator('[data-duration="mid"]').click()
            page.wait_for_timeout(250)
            vac_rows_after = page.evaluate("Array.from(document.querySelectorAll('section[aria-labelledby=\"vacation-title\"] ol li')).map(li => li.innerText.replace(/\\s+/g,' '))")
            ev = [e for e in events() if e["name"] == "vacation_duration_click"]
            ga["vacation_duration_click"] = {
                "fired": len(ev) > 0, "last": ev[-1] if ev else None,
                "rows_before": vac_rows_before[:1], "rows_after": vac_rows_after[:1], "rows_changed": vac_rows_before != vac_rows_after,
                "head_after": page.locator('section[aria-labelledby="vacation-title"] h3').inner_text(),
            }

            # 4. vacation_city_click (first card, navigation prevented)
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="vacation-title"] ol a').first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "vacation_city_click"]
            ga["vacation_city_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            # 5. month_chip_click (8월) + vacation_month_open via the month page link
            page.locator('[data-month="8"]').click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "month_chip_click"]
            ga["month_chip_click"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None}
            page.evaluate(ARM_PREVENT)
            page.locator('section[aria-labelledby="vacation-title"] a[href*="/month/"]').first.click()
            page.wait_for_timeout(200)
            ev = [e for e in events() if e["name"] == "vacation_month_open"]
            ga["vacation_month_open"] = {"fired": len(ev) > 0, "last": ev[-1] if ev else None, "url_after": page.url}

            ga["all_events"] = [e["name"] for e in events()]
            report["ga"] = ga
            ctx.close()

            # ------------------------------------------------ 설 연휴 leave options (연차 0일 4일 ↔ 연차 3일 9일)
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="ko-KR",
                extra_http_headers={"x-vercel-ip-country": "KR", "x-vercel-ip-city": "Seoul"},
            )
            page = ctx.new_page()
            page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
            page.goto(BASE + "/ko?from=seoul", wait_until="networkidle")
            page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 700)); }")
            page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul li').length === 3", timeout=8000)

            def holiday_state():
                m = page.evaluate(MEASURE)
                c = page.evaluate(CMEASURE)
                t = m["boxes"].get("timingH2")
                return {
                    "docScrollWidth": m["doc"]["scrollWidth"],
                    "holiday": {"top": m["boxes"]["holiday"]["top"], "bottom": m["boxes"]["holiday"]["bottom"], "h": m["boxes"]["holiday"]["h"]},
                    "optionsGroup": m["boxes"].get("optionsGroup"),
                    "timingH2": {"top": t["top"], "bottom": t["bottom"]} if t else None,
                    "inFirstScreen": m["inFirstScreen"],
                    "chips": [(x["label"], x["h"]) for x in m["holiday"]["chips"]],
                    "options": m["holiday"]["options"],
                    "rows": m["holiday"]["rows"],
                    "weekCodeHits": m["holiday"]["weekCodeHits"],
                    "numericNotTabular": m["tokens"]["numericNotTabular"],
                    "overflow": m["overflow"]["scrollWidthOver"] + m["overflow"]["offscreen"],
                    "lowContrast": c["lowContrast"][:10],
                    "docOverflow": c["docOverflow"],
                }

            chip_group = page.locator('section[aria-labelledby="holiday-picks"] div[role="group"]').first
            chip_group.get_by_role("button", name="설 연휴").click()
            page.wait_for_selector('section[aria-labelledby="holiday-picks"] button[data-option]', timeout=6000)
            page.wait_for_timeout(400)
            seollal_4 = holiday_state()
            page.screenshot(path=str(OUT / "ko-seollal-4d-360.png"))

            page.locator('section[aria-labelledby="holiday-picks"] button[data-leave-days="3"]').click()
            page.wait_for_timeout(400)
            seollal_9 = holiday_state()
            page.screenshot(path=str(OUT / "ko-seollal-9d-360.png"))
            ev = [e for e in page.evaluate(GA_EVENTS_JS) if e["name"] == "holiday_option_click"]
            report["seollal"] = {
                "4d": seollal_4, "9d": seollal_9,
                "option_event": ev[-1] if ev else None,
                "option_event_count": len(ev),
            }
            ctx.close()

            # ------------------------------------------------ origin samples: KR · US · GB
            for key, path, cc, city, from_slug, loc, ip in (
                ("kr", "/ko", "KR", "Seoul", "seoul", "ko-KR", "KR/Seoul"),
                ("us", "/", "US", "New%20York", "new-york", "en-US", "US/New York"),
                ("gb", "/", "GB", "London", "london", "en-GB", "GB/London"),
            ):
                ctx = browser.new_context(
                    viewport={"width": 360, "height": 800}, device_scale_factor=2, locale=loc,
                    extra_http_headers={"x-vercel-ip-country": cc, "x-vercel-ip-city": city},
                )
                page = ctx.new_page()
                reqs = []
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.on("request", lambda r: reqs.append(r.url.replace(BASE, "")) if any(x in r.url for x in ("/api/holiday-picks", "/api/series/", "/data/holidays/", "/api/geo")) else None)
                page.goto(f"{BASE}{path}?from={from_slug}", wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 900)); }")
                try:
                    page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                except Exception:
                    pass
                page.wait_for_timeout(400)
                page.screenshot(path=str(OUT / f"sample-{key}-first-360.png"))
                # holiday chips: all three, text + rows + href
                chips = page.locator('section[aria-labelledby="holiday-picks"] button:not([data-option])')
                h_items = []
                for i in range(chips.count()):
                    chips.nth(i).click()
                    try:
                        page.wait_for_function("document.querySelectorAll('section[aria-labelledby=\"holiday-picks\"] ul a').length === 3", timeout=6000)
                    except Exception:
                        pass
                    page.wait_for_timeout(400)
                    h_items.append(page.evaluate(HOLIDAY_READ_JS))
                header = page.evaluate("document.querySelector('header')?.innerText.replace(/\\\\s+/g, ' ').trim()")
                geo = page.evaluate("fetch('/api/geo', {cache:'no-store'}).then(r => r.json())")
                report["holiday_samples"][key] = {"path": path, "from": from_slug, "ip": ip, "geo": geo, "header": header, "requests": reqs[:8], "chips": h_items}

                # vacation board: 3 tiers × 12 months
                vac = {"tiers": {}, "violations": [], "origin_hits": [], "rows": 0}
                for tier in ("short", "mid", "long"):
                    page.locator(f'[data-duration="{tier}"]').click()
                    page.wait_for_timeout(120)
                    for m in range(1, 13):
                        page.locator(f'[data-month="{m}"]').click()
                        page.wait_for_timeout(90)
                        snap = page.evaluate(VAC_READ_JS)
                        allowed = set(ALLOWED[key][tier])
                        for c in snap["cards"]:
                            vac["rows"] += 1
                            if c["region"] not in allowed:
                                vac["violations"].append({"tier": tier, "month": m, "slug": c["slug"], "region": c["region"]})
                            if c["slug"] == from_slug:
                                vac["origin_hits"].append({"tier": tier, "month": m, "slug": c["slug"]})
                        vac["tiers"].setdefault(tier, {})[str(m)] = snap
                report["vacation_samples"][key] = vac
                ctx.close()

            # ------------------------------------------------ desktop sanity (1280×900)
            for lang, path, name, loc in (("ko", "/ko", "ko", "ko-KR"), ("en", "/", "en", "en-US")):
                ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1, locale=loc)
                page = ctx.new_page()
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.goto(BASE + path, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
                d = page.evaluate(MEASURE)
                report.setdefault("desktop", {})[name] = {
                    "docScrollWidth": d["doc"]["scrollWidth"], "clientWidth": d["doc"]["clientWidth"],
                    "holiday": d["boxes"]["holiday"], "vacation": d["boxes"]["vacation"],
                    "scrollWidthOver": d["overflow"]["scrollWidthOver"], "offscreen": d["overflow"]["offscreen"],
                }
                page.screenshot(path=str(OUT / f"{name}-desktop-1280.png"), full_page=True)
                ctx.close()

            # ------------------------------------------------ EN cold-load font bytes
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800}, device_scale_factor=2, locale="en-US",
                extra_http_headers={"x-vercel-ip-country": "US", "x-vercel-ip-city": "New%20York"},
            )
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

            # ------------------------------------------------ contrast / tiny text (verify_ui MEASURE)
            src = (ROOT / "scripts/verify_ui.py").read_text()
            cm = re.search(r'MEASURE = r"""(.*?)"""', src, re.S)
            CMEASURE = cm.group(1)
            contrast = {}
            for lang, path, loc, cc, city in (
                ("ko", "/ko", "ko-KR", "KR", "Seoul"),
                ("en", "/", "en-US", "US", "New%20York"),
            ):
                ctx = browser.new_context(
                    viewport={"width": 360, "height": 800}, device_scale_factor=2, locale=loc,
                    extra_http_headers={"x-vercel-ip-country": cc, "x-vercel-ip-city": city},
                )
                page = ctx.new_page()
                page.route("**/api/trending", lambda route: route.fulfill(status=200, content_type="application/json", body=TICKER_MOCK))
                page.goto(BASE + path, wait_until="networkidle")
                page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 600)); }")
                c1 = page.evaluate(CMEASURE)
                # dynamic state: 7일+ and a different month
                page.locator('[data-duration="long"]').click()
                page.locator('[data-month="7"]').click()
                page.wait_for_timeout(300)
                c2 = page.evaluate(CMEASURE)
                contrast[path] = {
                    "default": {"docOverflow": c1["docOverflow"], "overflow": c1["overflow"][:8], "lowContrast": c1["lowContrast"][:12], "smallText": len(c1["smallText"])},
                    "long_jul": {"docOverflow": c2["docOverflow"], "overflow": c2["overflow"][:8], "lowContrast": c2["lowContrast"][:12]},
                }
                ctx.close()
            (OUT / "contrast.json").write_text(json.dumps(contrast, ensure_ascii=False, indent=1))
            report["contrast"] = contrast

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
        print("  doc:", m["doc"], "| scrollW==360:", m["doc"]["scrollWidth"] == 360)
        for key in ("header", "h1", "search", "ticker", "holiday", "holidayDetail", "timingH2", "vacation", "vacationTitle", "durationGroup", "monthGrid", "vacationHead", "vacationCards", "vacationOpen"):
            v = b.get(key)
            if v:
                print(f"  {key:14s} top={v['top']:7.1f} bottom={v['bottom']:7.1f} h={v['h']:6.1f} w={v['w']:6.1f}  {v['text'][:60]}")
        print("  inFirstScreen:", m["inFirstScreen"])
        hh = m["holiday"]
        print("  [A] chips:", [(c["label"], c["h"], c["title"]) for c in hh["chips"]])
        print("  [A] detail:", hh["detail"])
        print("  [A] rows:")
        for r in hh["rows"]:
            print("       -", r["text"], "=>", r["href"])
        print("  [A] weekCodeHits:", hh["weekCodeHits"])
        vv = m["vacation"]
        print("  [B] title:", vv["title"], "| sub:", vv["sub"])
        print("  [B] tiers:", [(t["id"], t["label"], t["h"], t["pressed"]) for t in vv["tierButtons"]], "| hint:", vv["tierHint"])
        print("  [B] months:", len(vv["monthButtons"]), "heights:", sorted(set(x["h"] for x in vv["monthButtons"])), "pressed:", [x["m"] for x in vv["monthButtons"] if x["pressed"] == "true"])
        print("  [B] head:", vv["head"], "| hint:", vv["hint"])
        for c in vv["cards"]:
            print("       -", c["slug"], c["region"], "w", c["week"], "|", c["text"], "=>", c["href"], "| h", c["h"])
        print("  [B] open:", vv["openText"], "=>", vv["openHref"], "| h", vv["openH"])
        tk = m["tokens"]
        print("  tokens: numeric", tk["numericCount"], "not-tabular", tk["numericNotTabular"][:6], "| tofu", m["tofu"])
        ov = m["overflow"]
        print("  overflow: docW", ov["docScrollWidth"], "bodyW", ov["bodyScrollWidth"], "| over", ov["scrollWidthOver"], "| bleed", len(ov["bleed"]), "| offscreen", ov["offscreen"], "| scrollers", [(s["sw"], s["cw"]) for s in ov["scrollers"]])
        print("  fonts:", m["fonts"], "| consoleErrors:", m["consoleErrors"][:3], "| failed:", m.get("failedRequests", [])[:3])
    print("===== ga")
    for k, v in report["ga"].items():
        print(" ", k, json.dumps(v, ensure_ascii=False)[:340])
    print("===== seollal (설 연휴 leave options)")
    for tag in ("4d", "9d"):
        s = report["seollal"][tag]
        print(f"  -- {tag}: holiday bottom={s['holiday']['bottom']} (top {s['holiday']['top']}, h {s['holiday']['h']}) | timingH2={s['timingH2']} | scrollW={s['docScrollWidth']} | lowContrast={len(s['lowContrast'])} | notTabular={s['numericNotTabular']} | weekCodes={s['weekCodeHits']} | overflow={s['overflow']}")
        print("     options:", json.dumps(s["options"], ensure_ascii=False))
        for r in s["rows"]:
            print(f"       - [{r['segment']}] {r['slug']} | {r['text']} => {r['href']}")
    print("  option_event:", json.dumps(report["seollal"]["option_event"], ensure_ascii=False), "count", report["seollal"]["option_event_count"])
    for key, hs in report["holiday_samples"].items():
        print(f"===== holiday_samples {key} ({hs['header']}) geo={hs['geo'].get('country')}/{hs['geo'].get('slug')}")
        for it in hs["chips"]:
            print("  [", it["chip"], "]", it["detail"], "| bottom", it["holidayBottom"], "| codes", it["weekCodeHits"])
            for r in it["rows"]:
                print("      -", r["text"], "=>", r["href"])
    for key, vs in report["vacation_samples"].items():
        print(f"===== vacation_samples {key}: rows={vs['rows']} violations={vs['violations'][:10]} ({len(vs['violations'])}) origin_hits={vs['origin_hits'][:5]}")
        for tier in ("short", "mid", "long"):
            for m in ("1", "7", "12"):
                s = vs["tiers"][tier][m]
                print(f"  {key} {tier:5s} m{m:>2} | {s['head']} | open {s['openHref']} |", " / ".join(f"{c['slug']}[{c['region']}]" for c in s["cards"]))
    print("===== en_fonts", report["en_fonts"])
    print("===== static", json.dumps(report["static"], ensure_ascii=False))
    print("===== contrast:", {k: {"default_low": len(v["default"]["lowContrast"]), "long_jul_low": len(v["long_jul"]["lowContrast"]), "default_overflow": v["default"]["docOverflow"]} for k, v in report["contrast"].items()})
    for k, v in report["contrast"].items():
        for st in ("default", "long_jul"):
            for item in v[st]["lowContrast"][:10]:
                print("   low", k, st, json.dumps(item, ensure_ascii=False))
    print("saved", OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
