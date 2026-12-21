#!/usr/bin/env python3
"""Contrast / tiny-text probe for the revised home (same rules as scripts/verify_ui.py)."""
import json, os, re, subprocess, sys, time, urllib.request
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.libs/pwlibs/usr/lib/x86_64-linux-gnu")
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/.pw-browsers")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/wheresunny"
NODE_BIN = "/workspace/.node/node-v20.18.1-linux-x64/bin"
PORT = 3103
BASE = f"http://127.0.0.1:{PORT}"
env = dict(os.environ); env["PATH"] = f"{NODE_BIN}:{env.get('PATH','')}"
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", str(PORT), "-H", "127.0.0.1"], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
for _ in range(80):
    try:
        urllib.request.urlopen(BASE + "/robots.txt", timeout=2); break
    except Exception:
        time.sleep(0.5)

src = open(os.path.join(ROOT, "scripts/verify_ui.py")).read()
m = re.search(r'MEASURE = r"""(.*?)"""', src, re.S)
MEASURE = m.group(1)

out = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text"])
    for path in ("/ko", "/"):
        pg = b.new_page(viewport={"width": 360, "height": 800}, device_scale_factor=2)
        pg.goto(BASE + path, wait_until="networkidle")
        pg.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")
        rep = pg.evaluate(MEASURE)
        out[path] = rep
        print("=====", path, "docOverflow", rep["docOverflow"], "overflow", len(rep["overflow"]), "smallText", len(rep["smallText"]), "lowContrast", len(rep["lowContrast"]))
        for k in ("overflow", "lowContrast"):
            for item in rep[k][:14]:
                print("  ", k, json.dumps(item, ensure_ascii=False))
        pg.close()
    b.close()
srv.terminate()
json.dump(out, open("/workspace/downloads/wheresunny-home-v2-tokens/contrast.json", "w"), ensure_ascii=False, indent=1)
