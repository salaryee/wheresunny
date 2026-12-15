"""Verify the home ticker: the server text stays, a fresher row fades in, nothing shifts.

Usage:
    python3 scripts/verify_ticker.py                          # http://127.0.0.1:3100
    python3 scripts/verify_ticker.py https://wheresunny.app   # the live deployment

Checks, on both `/` (English) and `/ko`:
  1. plain HTML, JavaScript off, already carries the ticker sentence — a crawler or an
     AdSense reviewer reads the row without running the client.
  2. response headers follow the new config (`s-maxage=300`, `stale-while-revalidate=300`).
  3. in Chromium at 390 px, frame by frame through the load: the ticker box exists, keeps
     its 32 px height and always holds a row (no blank strip, no shift of its own).
  4. a fresher /api/trending answer (intercepted, +40 views per city) replaces the row
     through the 180 ms opacity fade — a `.ticker-swap-in` row exists for that window —
     the count on screen becomes the new one, and the section below does not move while
     the handover happens.
  5. an answer that words the row exactly as the server render did changes nothing: no
     fade, no re-render, the row stays as the server drew it.

Every layout shift the page records is written to the report with its source node, so a
whole-page reflow that is not the ticker's (the web font swapping in and re-wrapping the
hero headline, for instance) is visible as such instead of hiding inside one CLS number.

Reports land in downloads/wheresunny-ticker/ (JSON + screenshots).
"""

import json
import pathlib
import re
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
BASE = (ARGS[0] if ARGS else "http://127.0.0.1:3100").rstrip("/")
OUT = pathlib.Path("/workspace/downloads/wheresunny-ticker")
OUT.mkdir(parents=True, exist_ok=True)

PAGES = [("/", "checked recently"), ("/ko", "확인했어요")]

report = {"base": BASE, "checks": [], "notes": [], "shifts": {}, "ok": True}


def add(page, name, ok, detail):
    report["checks"].append({"page": page, "check": name, "ok": bool(ok), "detail": detail})
    if not ok:
        report["ok"] = False
    print(("  OK   " if ok else "  FAIL ") + f"{page} {name} — {detail}")


def note(page, name, detail):
    report["notes"].append({"page": page, "note": name, "detail": detail})
    print(f"  NOTE {page} {name} — {detail}")


def plain_html(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (verify)"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read().decode("utf-8", "replace"), {k.lower(): v for k, v in r.headers.items()}


# the server's own trending list, as the flight payload embeds it
RENDERED_RE = re.compile(r'trending\\":(\[\{.*?\}\]),\\"initialFrom')

INIT_JS = """
(() => {
  window.__cls = 0;
  window.__fades = 0;
  window.__shifts = [];
  window.__trace = [];
  window.__swapY = null; window.__swapY2 = null; window.__swapAnim = null;
  const tickerBox = () => [...document.querySelectorAll('[role="group"]')]
    .find((el) => /여행지|destinations/.test(el.getAttribute('aria-label') || ''));
  const topOf = (el) => { const r = el && el.getBoundingClientRect(); return r ? Math.round(r.top * 10) / 10 : null; };
  const h2top = () => topOf(document.querySelector('h2'));
  const inTicker = (n) => {
    if (!n || n.nodeType !== 1) return false;
    if (n.tagName === 'A' && /\\/city\\//.test(n.getAttribute('href') || '')) return true;
    return false;
  };
  const start = () => {
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue;
          window.__cls += e.value;
          const srcs = (e.sources || []).map((s) => s.node);
          window.__shifts.push({
            v: Math.round(e.value * 1e4) / 1e4,
            t: Math.round(e.startTime),
            ticker: srcs.some(inTicker),
            src: srcs.map((n) => {
              if (!n) return '?';
              const cls = (typeof n.className === 'string' ? n.className : '').slice(0, 50);
              return (n.tagName || '?') + (cls ? '.' + cls.split(' ').slice(0, 3).join('.') : '');
            }),
          });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch (e) {}
    const fade = (n) => n && n.nodeType === 1 &&
      (n.matches && n.matches('.ticker-swap-in,.ticker-swap-out') ||
       n.querySelector && n.querySelector('.ticker-swap-in,.ticker-swap-out'));
    try {
      new MutationObserver((muts) => {
        for (const m of muts) {
          const hit = m.type === 'attributes' ? fade(m.target) : [...m.addedNodes].find(fade);
          if (!hit) continue;
          window.__fades++;
          if (window.__swapAnim == null) {
            const el = hit.nodeType === 1 && hit.matches('.ticker-swap-in,.ticker-swap-out') ? hit : hit.querySelector('.ticker-swap-in,.ticker-swap-out');
            const cs = el && getComputedStyle(el);
            window.__swapAnim = cs ? cs.animationName + ' ' + cs.animationDuration : null;
          }
          if (window.__swapY === null) {
            window.__swapY = h2top();
            window.__swapFonts = document.fonts.status;
            setTimeout(() => { window.__swapY2 = h2top(); }, 400);
          }
        }
      }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    // one sample per frame for 1.6 s: what the ticker box and the hero are doing
    const stop = performance.now() + 1600;
    const h1 = () => { const r = document.querySelector('h1')?.getBoundingClientRect(); return r ? Math.round(r.height * 10) / 10 : null; };
    const tick = () => {
      const b = tickerBox();
      const r = b && b.getBoundingClientRect();
      window.__trace.push({
        t: Math.round(performance.now()),
        f: document.fonts.status,
        box: !!b,
        rows: b ? b.querySelectorAll('a').length : 0,
        h: r ? Math.round(r.height * 10) / 10 : null,
        top: r ? Math.round(r.top * 10) / 10 : null,
        h1: h1(),
      });
      if (performance.now() < stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
"""

STATE_JS = """
() => {
  const box = [...document.querySelectorAll('[role="group"]')]
    .find((el) => /여행지|destinations/.test(el.getAttribute('aria-label') || ''));
  if (!box) return { box: false, fades: window.__fades, cls: window.__cls, shifts: window.__shifts };
  const rows = [...box.querySelectorAll('a')].map((a) => ({
    text: a.innerText.replace(/\\s+/g, ' ').trim(),
    swap: a.className.includes('ticker-swap'),
    anim: getComputedStyle(a).animationName + ' ' + getComputedStyle(a).animationDuration,
    opacity: Number(getComputedStyle(a).opacity),
  }));
  const h2 = document.querySelector('h2');
  return {
    box: true,
    height: Math.round(box.getBoundingClientRect().height),
    label: box.getAttribute('aria-label'),
    rows,
    fades: window.__fades,
    swapY: window.__swapY,
    swapY2: window.__swapY2,
    swapFonts: window.__swapFonts,
    swapAnim: window.__swapAnim,
    cls: Math.round(window.__cls * 10000) / 10000,
    shifts: window.__shifts,
    trace: window.__trace,
    h2top: Math.round(h2 ? h2.getBoundingClientRect().top : -1),
  };
}
"""


def live_text(st):
    """the row the reader ends up on — the incoming one when a fade is still running"""
    rows = st.get("rows") or []
    return rows[-1]["text"] if rows else ""


def judge_cls(page, stage, st):
    """the ticker's own stability, and what the page's remaining shifts came from"""
    trace = st.get("trace") or []
    heights = sorted({t["h"] for t in trace if t["box"]})
    blank = [t for t in trace if not t["box"] or t["rows"] == 0]
    add(page, f"{stage}: ticker box 32 px in every frame", heights == [32], f"heights seen: {heights} over {len(trace)} frames")
    add(page, f"{stage}: never a blank strip", len(blank) == 0, f"{len(blank)} frame(s) without a row")
    ticker_shifts = [s for s in st["shifts"] if s.get("ticker")]
    add(page, f"{stage}: no shift of the ticker row itself", len(ticker_shifts) == 0,
        f"{len(ticker_shifts)} ticker-attributed shift(s)" + (f": {ticker_shifts}" if ticker_shifts else ""))
    if st["cls"] >= 0.01:
        causes = [s for s in st["shifts"] if not s.get("ticker")]
        note(page, f"{stage}: page CLS {st['cls']} from outside the ticker",
             f"{causes[:3]}")


def run(pw, path, tail, rendered):
    name = path or "/"
    tag = path.replace("/", "_") or "_en"
    browser = pw.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    ctx.add_init_script(INIT_JS)
    p = ctx.new_page()
    console = []
    p.on("console", lambda m: console.append({"type": m.type, "text": m.text}) if m.type in ("error", "warning") else None)
    p.on("pageerror", lambda e: console.append({"type": "pageerror", "text": str(e)}))

    # ---- 3. the server's own render, with the API held back so the first frame is
    #          definitely the HTML's and not the answer's
    def slow(route):
        p.wait_for_timeout(1500)
        route.continue_()

    p.route("**/api/trending", slow)
    p.goto(BASE + path, wait_until="domcontentloaded")
    early = p.evaluate(STATE_JS)
    add(name, "server row on screen before the API answers",
        early.get("box") and len(early.get("rows", [])) >= 1,
        f"{len(early.get('rows', []))} row(s), h={early.get('height')}px, {early.get('rows', [{}])[0].get('text', '')[:80]!r}")
    add(name, "server row carries the count sentence",
        bool(early.get("rows")) and tail in early["rows"][0]["text"],
        early.get("rows", [{}])[0].get("text", ""))
    add(name, "box holds its 32 px height", early.get("height") == 32, f"h={early.get('height')}px")
    p.screenshot(path=str(OUT / f"early{tag}.png"))
    p.wait_for_timeout(1800)
    settled = p.evaluate(STATE_JS)
    judge_cls(name, "first load", settled)
    report["shifts"].setdefault(name, {})["first_load"] = settled["shifts"]
    p.unroute("**/api/trending")

    # ---- 4. a fresher answer: the fade, the new number, and a section that does not move
    # the answer is built from the list the server itself rendered, +40 views per city
    bumped = [dict(item, views=int(item.get("views") or 1) + 40 + i) for i, item in enumerate(rendered)]

    def fresher(route):
        # held back until the web font has swapped in: the page must be still, so any
        # movement in the next second belongs to the ticker and to nothing else
        p.wait_for_timeout(1300)
        route.fulfill(status=200, headers={"content-type": "application/json", "cache-control": "no-store"},
                      body=json.dumps({"ok": True, "items": bumped}))

    p.route("**/api/trending", fresher)
    p.reload(wait_until="domcontentloaded")
    first = p.evaluate(STATE_JS)
    p.wait_for_timeout(2900)  # the answer is held 1.3 s; let its fade finish before reading
    after = p.evaluate(STATE_JS)
    first_text = live_text(first)
    after_text = live_text(after)
    add(name, "fresher count replaces the server one", bool(after_text) and after_text != first_text,
        f"{first_text[:70]!r} -> {after_text[:70]!r}")
    add(name, "the handover is a 180 ms fade", after["fades"] >= 1, f"{after['fades']} swap row(s) seen")
    add(name, "swap row runs the opacity animation",
        bool(after.get("swapAnim")) and "ticker-swap" in str(after.get("swapAnim")) and "0.18s" in str(after.get("swapAnim")),
        f"at the swap: {after.get('swapAnim')}")
    add(name, "height unchanged through the swap", after["height"] == 32, f"h={after['height']}px")
    same_y = after["swapY"] == after["swapY2"]
    add(name, "the board below does not move while the row changes", same_y,
        f"h2 top at swap {after['swapY']} -> 400 ms later {after['swapY2']}")
    add(name, "fonts had settled before the swap", after.get("swapFonts") == "loaded",
        f"document.fonts.status at swap = {after.get('swapFonts')}")
    report["shifts"].setdefault(name, {})["fresher_reload"] = after["shifts"]
    judge_cls(name, "reload with a fresher answer", after)
    p.screenshot(path=str(OUT / f"after{tag}.png"))

    # ---- 5. the same answer the render already had: nothing happens
    p.unroute("**/api/trending")

    def same(route):
        route.fulfill(status=200, headers={"content-type": "application/json", "cache-control": "no-store"},
                      body=json.dumps({"ok": True, "items": rendered}))

    p.route("**/api/trending", same)
    p.reload(wait_until="domcontentloaded")
    a = p.evaluate(STATE_JS)
    p.wait_for_timeout(1200)
    b = p.evaluate(STATE_JS)
    add(name, "identical answer leaves the row alone",
        bool(a["rows"]) and live_text(a) == live_text(b) and b["fades"] == 0,
        f"{live_text(b)[:70]!r}, fades={b['fades']}")
    report["shifts"].setdefault(name, {})["same_reload"] = b["shifts"]
    p.screenshot(path=str(OUT / f"same{tag}.png"))

    errs = [c for c in console if c["type"] in ("error", "pageerror")]
    add(name, "no console error", len(errs) == 0, f"{len(errs)}" + (f": {errs[:3]}" if errs else ""))
    report.setdefault("rows_on_screen", {})[name] = b.get("rows")
    ctx.close()
    browser.close()


with sync_playwright() as pw:
    for path, tail in PAGES:
        html, headers = plain_html(path)
        add(path, "plain HTML carries the ticker", tail in html, f"{html.count(tail)} sentence(s), {len(html)} bytes")
        cc = headers.get("cache-control", "")
        add(path, "headers: s-maxage=300 · swr=300",
            "s-maxage=300" in cc and "stale-while-revalidate=300" in cc, cc)
        m = RENDERED_RE.search(html)
        if not m:
            add(path, "rendered trending list readable from the HTML", False, "payload pattern not found")
            continue
        rendered = json.loads(m.group(1).replace('\\"', '"'))
        add(path, "rendered trending list readable from the HTML",
            isinstance(rendered, list) and len(rendered) > 0, f"{len(rendered)} rows: {rendered[0]}")
        run(pw, path, tail, rendered)

(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
print("\n" + ("ALL PASS" if report["ok"] else "SOME CHECKS FAILED") + f" — {OUT / 'report.json'}")
sys.exit(0 if report["ok"] else 1)
