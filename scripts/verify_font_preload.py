"""Verify the font `<link rel="preload">`: the hero headline keeps one shape on a cold visit.

Usage:
    python3 scripts/verify_font_preload.py                             # https://wheresunny.app
    python3 scripts/verify_font_preload.py https://wheresunny.app --runs 3
    python3 scripts/verify_font_preload.py https://wheresunny.app --runs 3 --throttle

Checks, on both `/` (English) and `/ko`:
  1. the plain HTML `<head>` carries `<link rel="preload" as="font" type="font/woff2"
     crossorigin href="/fonts/...">` for the font that page paints its headline with.
  2. a cold visit in a fresh browser context (no cache, no warm connection) records the
     page CLS of the load, and every layout shift is written with the node that moved —
     a re-wrap of the `h1` after the web font swaps in shows up as such instead of
     hiding inside one number.
  3. the `h1` height sampled frame by frame from the first paint to settle: one distinct
     height means the fallback and the web font break the headline the same way.
  4. who started the font request: `initiatorType: link` means the preload scanner found it
     in the head; `css` means it waited for the stylesheet to be parsed.

`--throttle` repeats the cold visit on a 1.6 Mbps / 150 ms link (a phone on weak 4G),
where a 2 MB variable font cannot arrive before the first paint — that run says whether
the shift is gone for every reader or only for readers on a fast connection.

Reports land in downloads/wheresunny-font-cls/ (JSON + screenshots).
"""

import json
import pathlib
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
FLAGS = {a for a in sys.argv[1:] if a.startswith("--")}
BASE = (ARGS[0] if ARGS else "https://wheresunny.app").rstrip("/")
RUNS = 3
for f in FLAGS:
    if f.startswith("--runs="):
        RUNS = int(f.split("=", 1)[1])
THROTTLE = "--throttle" in FLAGS

OUT = pathlib.Path("/workspace/downloads/wheresunny-font-cls")
OUT.mkdir(parents=True, exist_ok=True)

# page path -> (headline fragment of that page, font the headline paints with)
PAGES = [("/", "checked recently", "/fonts/inter-latin-var.woff2"),
         ("/ko", "확인했어요", "/fonts/PretendardVariable.woff2")]

INIT = r"""
window.__m = { cls: 0, shifts: [], h1: [], fonts: [], nav: Math.round(performance.now()) };
function tag(n) {
  if (!n) return '?';
  var c = typeof n.className === 'string' ? n.className : '';
  return (n.tagName || '?') + (c ? '.' + c.split(' ').slice(0, 3).join('.') : '');
}
new PerformanceObserver(function (list) {
  for (var i = 0; i < list.getEntries().length; i++) {
    var e = list.getEntries()[i];
    if (e.hadRecentInput) continue;
    window.__m.cls += e.value;
    var s = [];
    (e.sources || []).forEach(function (src) {
      var r = src.currentRect || {};
      s.push({ node: tag(src.node), from: src.previousRect && Math.round(src.previousRect.y),
               to: r && Math.round(r.y), h_from: src.previousRect && Math.round(src.previousRect.height),
               h_to: r && Math.round(r.height) });
    });
    window.__m.shifts.push({ t: Math.round(e.startTime), v: Math.round(e.value * 10000) / 10000, sources: s });
  }
}).observe({ type: 'layout-shift', buffered: true });
(function sample() {
  var h = document.querySelector('h1');
  if (h) {
    var lh = parseFloat(getComputedStyle(h).lineHeight) || 0;
    var b = h.getBoundingClientRect();
    var box = {
      t: Math.round(performance.now()),
      h: Math.round(b.height),
      w: Math.round(b.width),
      lines: lh ? Math.round(b.height / lh) : null,
      font: getComputedStyle(h).fontFamily.slice(0, 24)
    };
    var last = window.__m.h1[window.__m.h1.length - 1];
    if (!last || last.h !== box.h || last.lines !== box.lines) window.__m.h1.push(box);
  }
  if (performance.now() < 25000) requestAnimationFrame(sample);
})();
"""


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
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", "replace"), {k.lower(): v for k, v in r.headers.items()}


def head_links(html):
    """every <link> in the document head, as raw attribute text"""
    head = html.split("</head>")[0]
    return [m for m in head.split("<link")[1:]]


def font_preloads(html):
    out = []
    for tag in head_links(html):
        tag = tag.split(">")[0]
        if 'rel="preload"' in tag and 'as="font"' in tag:
            out.append(tag)
    return out


report = {"base": BASE, "runs": RUNS, "throttle": THROTTLE, "checks": [], "notes": [], "visits": {}, "ok": True}

print(f"base={BASE} runs={RUNS} throttle={THROTTLE}")

# 1. the served HTML itself
for path, _marker, font in PAGES:
    try:
        html, headers = plain_html(path)
    except Exception as e:  # noqa: BLE001
        add(path, "plain HTML fetch", False, f"{type(e).__name__}: {e}")
        continue
    links = font_preloads(html)
    has = [l for l in links if font in l]
    add(path, "head carries the font preload", bool(has),
        has[0] if has else f"no preload link for {font}; font links in head: {links or 'none'}")
    add(path, "preload has as/type/crossorigin", bool(has) and all(
        k in has[0] for k in ('as="font"', 'type="font/woff2"', 'crossorigin')) if has else False,
        has[0] if has else "n/a")
    report.setdefault("head", {})[path] = {"preloads": links, "link_count": len(head_links(html))}

# 2-4. cold visits
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--disable-http-cache"])
    for path, marker, font in PAGES:
        runs = []
        page_out = {}
        for i in range(RUNS):
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True, bypass_csp=False)
            page = ctx.new_page()
            page.add_init_script(INIT)
            if THROTTLE:
                cdp = ctx.new_cdp_session(page)
                cdp.send("Network.enable")
                cdp.send("Network.emulateNetworkConditions", {
                    "offline": False, "latency": 150,
                    "downloadThroughput": int(1.6 * 1024 * 1024 / 8),
                    "uploadThroughput": int(750 * 1024 / 8),
                })
            try:
                page.goto(BASE + path, wait_until="load", timeout=120000)
                # the swap lands whenever the file finishes: on a throttled link that is
                # seconds after `load`, so wait for the font set itself, not a fixed time
                try:
                    page.wait_for_function("document.fonts.status === 'loaded'", timeout=30000)
                except Exception:  # noqa: BLE001
                    pass
                page.wait_for_timeout(2000)
                m = page.evaluate("""(() => {
                    const res = performance.getEntriesByType('resource')
                      .filter(e => e.name.includes('/fonts/'))
                      .map(e => ({ name: e.name.split('/').pop(), start: Math.round(e.startTime),
                                   end: Math.round(e.responseEnd), size: e.transferSize,
                                   init: e.initiatorType }));
                    const css = performance.getEntriesByType('resource')
                      .filter(e => e.name.endsWith('.css'))
                      .map(e => ({ name: e.name.split('/').pop().slice(0, 40), start: Math.round(e.startTime),
                                   end: Math.round(e.responseEnd) }));
                    const painted = performance.getEntriesByName('first-contentful-paint')[0];
                    return { m: window.__m, res, css, fcp: painted ? Math.round(painted.startTime) : null,
                             at: Math.round(performance.now()) };
                })()""")
            except Exception as e:  # noqa: BLE001
                ctx.close()
                add(path, f"cold visit {i + 1}", False, f"{type(e).__name__}: {e}")
                continue
            shot = OUT / f"{(path.strip('/') or 'root')}-run{i + 1}{'-throttle' if THROTTLE else ''}.png"
            page.screenshot(path=str(shot), full_page=False)
            ctx.close()

            heights = [s["h"] for s in m["m"]["h1"]]
            lines = sorted({s["lines"] for s in m["m"]["h1"] if s["lines"]})
            # the headline may be laid out twice before it is ever painted (the font lands
            # between layout and the first frame), and Chrome records no shift for that; what
            # a reader can see is a height that changes once the first paint is on screen
            samples = m["m"]["h1"]
            fcp_ms = m["fcp"] or 0
            seen = [s for s in samples[1:] if s["t"] > fcp_ms]
            late = [s for s in samples[1:] if s["t"] > fcp_ms + 100]
            cls = round(m["m"]["cls"], 4)
            run = {
                "cls": cls, "shifts": m["m"]["shifts"], "h1_samples": samples,
                "h1_heights": heights, "h1_lines": lines, "h1_changes_after_paint": seen,
                "h1_changes_late": late, "fonts": m["res"], "css": m["css"],
                "fcp": m["fcp"], "screenshot": str(shot),
            }
            runs.append(run)
            shift_node = ""
            if m["m"]["shifts"]:
                nodes = sorted({s["node"] for sh in m["m"]["shifts"] for s in sh["sources"]})
                shift_node = f" from {', '.join(nodes)}"
            print(f"  run {i + 1} {path}: cls={cls} h1 heights={heights} lines={lines}{shift_node}")
        page_out["runs"] = runs
        report["visits"][path] = page_out

        if runs:
            worst = max(r["cls"] for r in runs)
            add(path, "cold-visit CLS stays under 0.01", worst < 0.01,
                f"runs {[r['cls'] for r in runs]}")
            stable = all(not r["h1_changes_after_paint"] for r in runs)
            if stable:
                add(path, "headline never changes shape on screen", True, f"heights {[r['h1_heights'] for r in runs]}")
            else:
                add(path, "headline holds its shape once painted",
                    all(not r["h1_changes_late"] for r in runs),
                    f"heights {[r['h1_heights'] for r in runs]} fcp {[r['fcp'] for r in runs]} "
                    f"change at {[[s['t'] for s in r['h1_changes_after_paint']] for r in runs]}")
            early = [r for r in runs if r["fonts"]]
            if early:
                f0 = early[0]["fonts"][0]
                add(path, "preload scanner starts the font, not the stylesheet",
                    f0["init"] == "link",
                    f"{f0['name']} initiator={f0['init']} start={f0['start']}ms end={f0['end']}ms "
                    f"fcp={early[0]['fcp']}ms")
            else:
                note(path, "no font request seen", "the font may never have been requested")
    browser.close()

(OUT / ("report-throttle.json" if THROTTLE else "report.json")).write_text(
    json.dumps(report, ensure_ascii=False, indent=2))
print("\n" + ("ALL PASS" if report["ok"] else "FAILURES") + f" — {OUT}/report{'-throttle' if THROTTLE else ''}.json")
sys.exit(0 if report["ok"] else 1)
