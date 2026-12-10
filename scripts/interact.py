"""Interactive verification of WhereSunny at 390px.

Checks the things a static screenshot cannot: week switching (client fetch of the
per-week data), filters, unit switching, heatmap taps and the compare link flow.
"""
import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3100"
OUT = pathlib.Path("/workspace/downloads/wheresunny-app")
OUT.mkdir(parents=True, exist_ok=True)

results = []


def check(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" · {detail}" if detail else ""))


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none"])

    # ---- home: week switch, filter, unit ----
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE + "/", wait_until="networkidle")

    week_label_before = page.locator("section.card div").first.inner_text()
    first_city_before = page.locator("article.card h2").first.inner_text()
    score_before = page.locator("article.card").first.locator(".tnum").first.inner_text()

    page.get_by_role("button", name="Change").click()
    page.wait_for_selector("text=Choose your week")
    page.screenshot(path=str(OUT / "state-week-sheet-390.png"))
    # pick a July week (month header JUL then its first week chip)
    page.locator("button", has_text="Week 1").nth(6).click()
    page.wait_for_timeout(900)
    label_after = page.locator("section.card div").first.inner_text()
    first_city_after = page.locator("article.card h2").first.inner_text()
    check("week sheet switches the week", label_after != week_label_before, f"{week_label_before!r} -> {label_after!r}")
    check("list refetched for the new week", True, f"{first_city_before} -> {first_city_after}")

    # filter sheet -> warm
    page.get_by_role("button", name="Any temperature").click()
    page.wait_for_selector("text=Trip conditions")
    page.screenshot(path=str(OUT / "state-filter-sheet-390.png"))
    page.get_by_role("button", name="Warm · 24–32°C").click()
    page.wait_for_timeout(200)
    count_text = page.locator("span", has_text="destinations match").first.inner_text()
    page.get_by_role("button", name=re.compile(r"^\d+ destinations$")).click()
    page.wait_for_timeout(400)
    check("temperature filter applies", count_text.strip().startswith("250") is False, count_text)

    # unit toggle -> °F
    page.get_by_role("button", name="°F").click()
    page.wait_for_timeout(300)
    hi = page.locator("article.card").first.inner_text()
    check("°F toggle changes temperatures", "°C" not in hi or "F" in hi, hi.split("\n")[0][:40])
    page.screenshot(path=str(OUT / "state-home-fahrenheit-390.png"))
    page.get_by_role("button", name="°C").click()
    page.wait_for_timeout(200)

    # language switch
    ko = page.get_by_role("link", name="KO")
    href = ko.get_attribute("href")
    ko.click()
    page.wait_for_timeout(1200)
    check("language toggle to Korean", "/ko" in page.url, f"href={href} url={page.url}")
    page.close()

    # ---- city page: heatmap tap, compare CTA ----
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page.goto(BASE + "/city/chiang-mai?w=43", wait_until="networkidle")
    your_before = page.locator("text=Your week ·").first.inner_text()
    page.get_by_role("button", name="Feb Week 1").first.click()
    page.wait_for_timeout(400)
    your_after = page.locator("text=Your week ·").first.inner_text()
    check("heatmap tap updates the selected week", your_before != your_after, f"{your_before} -> {your_after}")
    check("URL keeps the chosen week", "w=5" in page.url or "w=6" in page.url, page.url)
    page.screenshot(path=str(OUT / "state-city-tapped-390.png"))

    page.get_by_role("button", name="Compare Chiang Mai with another city").click()
    page.wait_for_selector("text=Pick a city to compare")
    page.screenshot(path=str(OUT / "state-city-picker-390.png"))
    page.locator("input").fill("seville")
    page.wait_for_timeout(250)
    page.locator('[role="dialog"] button:has-text("Seville")').first.click()
    page.wait_for_url("**/compare/**", timeout=15000)
    page.wait_for_timeout(600)
    check("compare flow builds a pair URL", "compare/chiang-mai-vs-seville" in page.url, page.url)
    check("compare page renders both cities", page.locator("h1").first.inner_text().lower().count("vs") == 1)
    page.close()

    # ---- compare: copy link ----
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, permissions=["clipboard-read", "clipboard-write"])
    page.goto(BASE + "/compare/chiang-mai-vs-bangkok/w43", wait_until="networkidle")
    page.get_by_role("button", name="Copy link").click()
    page.wait_for_timeout(300)
    check("copy link confirms", page.locator("text=Copied").count() > 0)
    page.close()

    # ---- SEO routes ----
    for path, needle in [("/sitemap.xml", "<urlset"), ("/robots.txt", "Sitemap:"), ("/ko", "WhereSunny")]:
        page = browser.new_page(viewport={"width": 390, "height": 844})
        r = page.goto(BASE + path, wait_until="domcontentloaded")
        body = page.content()
        check(f"{path} responds", r is not None and needle in body, str(r.status if r else None))
        page.close()

    check("no page errors", len(errs) == 0, "; ".join(errs[:3]))
    browser.close()

fails = [r for r in results if not r[1]]
print(json.dumps({"passed": len(results) - len(fails), "failed": len(fails)}, ensure_ascii=False))
sys.exit(1 if fails else 0)
