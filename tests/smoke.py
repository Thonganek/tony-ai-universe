"""Optional: pip install playwright && playwright install chromium
Run node local.mjs first. Then python tests/smoke.py
"""
from playwright.sync_api import sync_playwright
from time import monotonic

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1280,"height":800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    page.goto("http://127.0.0.1:4186")
    page.locator(".enter").click()
    page.wait_for_selector(".film")
    start = monotonic()
    for i in range(6):
        page.wait_for_timeout(max(1, 1000*(i*10+4-monotonic()+start)))
        label = page.locator(".stamp").inner_text()
        print(label)
        assert label.startswith(f"0{i+1}")
    page.wait_for_selector(".end",timeout=12500)
    assert 57 < monotonic()-start < 63
    page.locator(".hero .cta").click()
    for i in range(9):
        page.keyboard.press(str(i+1))
        page.wait_for_timeout(550)
        print(page.locator("article h2").inner_text())
        entry = page.locator("article .entry, .gallery button")
        if entry.count():  # Contact has no entry until a contact or email is set
            entry.first.click()
            page.locator(".close").click()
    page.set_viewport_size({"width":390,"height":844})
    page.locator(".brand").click()
    page.locator(".enter").click()
    page.locator('[aria-label="หยุด"]').click()
    page.locator('[aria-label="ฉากถัดไป"]').click()
    page.locator(".deck .skip").click()
    page.locator("article").wait_for()
    browser.close()
    assert not errors, errors
