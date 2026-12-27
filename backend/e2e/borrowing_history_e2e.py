"""US-18 borrowing history: browser end-to-end test against a fresh, isolated demo server.

Covers the member dashboard history panel, the librarian lookup on the circulation
desk, a late return with its fine, Turkish/English rendering and privacy (NFR-08).

Optional: pip install playwright; python -m playwright install chromium
Run: python backend/e2e/borrowing_history_e2e.py
Use CHROMIUM_EXECUTABLE to select an already installed Chromium binary.
"""
import os
import re
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BACKEND = Path(__file__).resolve().parents[1]


def verify(base, credentials, browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def navigate(path):
        page.goto(base + path)
        expect(page.locator("#language")).to_be_visible()

    def language(code):
        page.locator("#language").select_option(code)
        expect(page.locator("html")).to_have_attribute("lang", code)

    def login(account):
        navigate("/demo.html")
        page.locator('[name="account"]').fill(account)
        page.locator('[name="credential"]').fill((credentials / f"{account}.token").read_text().strip())
        page.locator("#sign-in button").click()
        expect(page.locator("#session-status")).to_contain_text(account)

    def open_dashboard(account):
        login(account)
        navigate("/dashboard.html")
        expect(page.locator("#dashboard")).to_be_visible()

    # 1. Seeded history on the member dashboard, both languages.
    open_dashboard("DEMO-ACADEMIC")
    language("en")
    rows = page.locator("#history-rows tr")
    expect(rows).to_have_count(2)
    expect(rows.first).to_have_attribute("data-loan-id", "DEMO-LOAN-H2")
    expect(rows.nth(1)).to_have_attribute("data-loan-id", "DEMO-LOAN-H1")
    expect(rows.first).to_contain_text("Clean Code")
    expect(page.locator("#history-rows")).to_contain_text("Returned on time")
    expect(page.locator("#history-rows")).to_contain_text("None")
    expect(page.locator("#empty-history")).to_be_hidden()
    expect(page.locator("#empty-loans")).to_be_visible()
    language("tr")
    expect(page.locator("#history-heading")).to_have_text("Ödünç geçmişi")
    expect(page.locator("#history-rows")).to_contain_text("Süresinde iade edildi")
    expect(page.locator("#history-rows")).to_contain_text("Yok")
    print("PASS: seeded history, newest return first, book titles, TR/EN labels")

    # 2. A member without returns sees the empty state.
    open_dashboard("DEMO-STUDENT")
    expect(page.locator("#empty-history")).to_have_text("Henüz iade ettiğiniz bir ödünç kaydı yok.")
    expect(page.locator("#history-table")).to_be_hidden()
    language("en")
    expect(page.locator("#empty-history")).to_have_text("You have no returned loans yet.")
    print("PASS: empty history state in both languages")

    # 3. Librarian returns the overdue loan; the member's history shows the late return and its fine.
    login("DEMO-LIBRARIAN")
    navigate("/circulation.html")
    page.locator('#checkin [name="loanId"]').fill("DEMO-LOAN-3")
    page.locator("#checkin button").click()
    expect(page.locator("#checkin-status")).to_contain_text("Overdue fine")
    page.locator('#history [name="memberId"]').fill("DEMO-OVERDUE")
    page.locator("#history button").click()
    expect(page.locator("#history-status")).to_have_text("DEMO-OVERDUE: 1 returned loans.")
    staff_row = page.locator("#history-rows tr")
    expect(staff_row).to_have_count(1)
    expect(staff_row).to_have_attribute("data-loan-id", "DEMO-LOAN-3")
    expect(staff_row).to_contain_text("Returned late")
    expect(staff_row).to_contain_text("(unpaid)")
    expect(staff_row).to_have_class(re.compile("overdue-loan"))
    language("tr")
    expect(staff_row).to_contain_text("Geç iade edildi")
    expect(staff_row).to_contain_text("TL (ödenmedi)")
    expect(page.locator("#history-status")).to_have_text("DEMO-OVERDUE: 1 iade kaydı.")
    print("PASS: librarian lookup shows late return with unpaid fine, retranslated in place")

    # 4. Librarian lookup errors.
    page.locator('#history [name="memberId"]').fill("DEMO-NOBODY")
    page.locator("#history button").click()
    expect(page.locator("#history-status")).to_have_text("Bu kimliğe sahip bir üye bulunamadı.")
    expect(page.locator("#history-table")).to_be_hidden()
    page.locator('#history [name="memberId"]').fill("DEMO-STUDENT")
    page.locator("#history button").click()
    expect(page.locator("#history-status")).to_have_text("DEMO-STUDENT için iade kaydı yok.")
    print("PASS: unknown member and empty lookup messages")

    # 5. The member sees the same late return on their own dashboard.
    open_dashboard("DEMO-OVERDUE")
    language("en")
    expect(page.locator("#history-rows tr")).to_have_count(1)
    expect(page.locator("#history-rows")).to_contain_text("Returned late")
    expect(page.locator("#history-rows")).to_contain_text("(unpaid)")
    print("PASS: member dashboard history matches the librarian view")

    # 6. Privacy: a member cannot use the librarian lookup (NFR-08).
    navigate("/circulation.html")
    page.locator('#history [name="memberId"]').fill("DEMO-ACADEMIC")
    page.locator("#history button").click()
    expect(page.locator("#history-status")).to_have_text("Your role cannot access this resource.")
    expect(page.locator("#history-table")).to_be_hidden()
    print("PASS: a member is refused another member's history")

    # 7. Narrow screens: the history table fits at 320px in both languages.
    open_dashboard("DEMO-ACADEMIC")
    page.set_viewport_size({"width": 320, "height": 720})
    for code in ("en", "tr"):
        language(code)
        expect(page.locator("#history-rows tr")).to_have_count(2)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), code
    assert not errors, errors
    print("PASS: 320px history view in both languages, no page errors")
    page.close()


def main():
    with tempfile.TemporaryDirectory(prefix="unilib-history-") as temp:
        credentials = Path(temp) / "credentials"
        env = {**os.environ, "PORT": "0", "UNILIB_DEMO_AUTH": "1", "UNILIB_DEMO_CREDENTIALS_DIR": str(credentials)}
        env.pop("UNILIB_LOAN_PERIOD_DAYS", None)
        env.pop("UNILIB_CLOSED_DAYS", None)
        server = subprocess.Popen(["node", "src/server.js"], cwd=BACKEND, env=env,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        try:
            first_line = server.stdout.readline()
            match = re.search(r"http://127\.0\.0\.1:\d+", first_line)
            assert match, first_line
            with sync_playwright() as playwright:
                options = {"headless": True}
                if os.environ.get("CHROMIUM_EXECUTABLE"):
                    options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
                browser = playwright.chromium.launch(**options)
                try:
                    verify(match.group(0), credentials, browser)
                finally:
                    browser.close()
            print("US-18 BORROWING HISTORY E2E: PASS")
        finally:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()


if __name__ == "__main__":
    main()
