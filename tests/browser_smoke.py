"""Run with Python playwright and a local Chromium binary (or installed Playwright Chromium)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parent.parent
uri=(root/'apps/web/public/preview.html').as_uri()
with sync_playwright() as p:
    args={"headless":True}
    if os.environ.get("CHROMIUM_PATH"): args["executable_path"]=os.environ["CHROMIUM_PATH"]
    browser=p.chromium.launch(**args)
    page=browser.new_page(viewport={"width":1440,"height":1000})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(uri)
    page.get_by_role("heading",name="Your digital identity").wait_for()
    if os.environ.get("SCREENSHOT_PATH"):page.screenshot(path=os.environ["SCREENSHOT_PATH"],full_page=True)
    page.select_option("#role","bank")
    page.locator('[data-action="go:requests"]').first.click()
    page.locator('[data-claim="Full address"]').check()
    page.get_by_role("button",name="Submit request").click()
    page.get_by_role("status").get_by_text("Request blocked by Privacy Firewall.").wait_for()
    page.locator('[data-action="go:alerts"]').click()
    page.get_by_text("Excessive claims requested: Full address").wait_for()
    page.locator('[data-action="go:requests"]').click()
    page.locator('[data-claim="Full address"]').uncheck()
    page.get_by_role("button",name="Submit request").click()
    page.select_option("#role","customer")
    page.locator('#menu [data-action="go:permissions"]').click()
    page.get_by_role("button",name="Review",exact=True).first.click()
    page.get_by_role("button",name="Approve selected").click()
    page.select_option("#role","bank")
    page.locator('#menu [data-action="go:verify"]').click()
    page.get_by_role("button",name="Verify",exact=True).first.click()
    page.get_by_role("heading",name="Demo disclosure result").wait_for()
    page.get_by_role("button",name="Close",exact=True).last.click()
    page.select_option("#role","customer")
    page.locator('#menu [data-action="go:permissions"]').click()
    page.get_by_role("button",name="Revoke",exact=True).first.click()
    page.get_by_text("Revoked",exact=True).first.wait_for()
    page.select_option("#role","bank")
    page.locator('#menu [data-action="go:verify"]').click()
    assert page.get_by_role("button",name="Verify",exact=True).count()==0
    page.select_option("#role","customer")
    page.locator('#menu [data-action="go:wallet"]').click()
    page.get_by_role("button",name="Simulate credential update").click()
    page.get_by_role("button",name="Confirm sample update").click()
    page.get_by_text("v2",exact=True).wait_for()
    page.set_viewport_size({"width":390,"height":844})
    page.locator('[data-action="go:dashboard"]').click()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors, errors
    print("PASS: dashboard, excessive request, grant, simulated verification, revocation, version update, mobile overflow, no page errors.")
    browser.close()
