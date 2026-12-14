"""Interaction + console check for the conclusion card's unit badge."""
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3111"

with sync_playwright() as p:
    browser = p.chromium.launch()
    for path, lang in [("/ko/city/da-nang", "ko"), ("/city/cancun", "en")]:
        page = browser.new_page(viewport={"width": 390, "height": 900})
        logs = []
        page.on("console", lambda m: logs.append((m.type, m.text[:160])))
        page.on("pageerror", lambda e: logs.append(("pageerror", str(e)[:160])))
        page.goto(BASE + path, wait_until="networkidle")
        page.evaluate("async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); }")

        def badges():
            return page.evaluate(
                """(lang) => {
                  const tag = lang === 'ko' ? '3초 결론' : 'The short answer';
                  const card = [...document.querySelectorAll('section')].find((n) => (n.textContent || '').includes(tag));
                  return [...card.querySelectorAll('span.whitespace-nowrap')].map((c) => c.innerText.trim());
                }""",
                lang,
            )

        before = badges()
        unit_buttons = page.locator("button", has_text="°F")
        target = "°C" if lang == "ko" else "°C"
        page.locator(f"button:has-text('{target}')").first.click()
        page.wait_for_timeout(300)
        after_c = badges()
        page.locator("button:has-text('°F')").first.click()
        page.wait_for_timeout(300)
        after_f = badges()
        print(path, "| before:", before, "| °C:", after_c, "| °F:", after_f)
        print("   console:", [l for l in logs if l[0] in ("error", "warning", "pageerror")][:5])
        page.close()
    browser.close()
