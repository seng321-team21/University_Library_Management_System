"""Browser end-to-end test of the main UniLib MVP journeys.

Starts the real server (node src/server.js) in demo mode on a free port and
drives the pages a member and a librarian use, in a real Chromium browser:
catalog search -> book page -> reservation -> librarian checkout -> member
dashboard -> librarian check-in (with fine and hold) -> pickup, plus a 390 px
mobile check. Fails on any assertion, unhandled page error or horizontal
overflow.

Optional: pip install playwright; python -m playwright install chromium
Run: python backend/e2e/mvp_browser_e2e.py
Use CHROMIUM_EXECUTABLE to select an already installed Chromium binary.
"""
import json
import os
import urllib.request
import re
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BACKEND = Path(__file__).resolve().parents[1]
STEPS = []


def title(base, book_id):
    with urllib.request.urlopen(f"{base}/api/v1/books/{book_id}") as response:
        return json.load(response)["title"]


def step(name):
    STEPS.append(name)
    print(f"PASS: {name}", flush=True)


def run(base, credentials, browser):
    errors = []

    def new_page(width=1280, height=800):
        page = browser.new_page(viewport={"width": width, "height": height})
        page.on("pageerror", lambda error: errors.append(str(error)))
        return page

    def sign_in(page, account):
        page.goto(base + "/demo.html")
        page.locator("#language").select_option("en")
        page.locator('[name="account"]').fill(account)
        page.locator('[name="credential"]').fill((credentials / f"{account}.token").read_text().strip())
        page.locator("#sign-in button").click()
        expect(page.locator("#session-status")).to_contain_text(account)

    # 1. Member searches the catalog and opens a book (US-05, US-06).
    member = new_page()
    sign_in(member, "DEMO-STUDENT")
    member.goto(base + "/")
    member.locator("#query").fill("software")
    member.locator("#search button[type=submit], #search button").first.click()
    expect(member.locator("#search-results")).not_to_be_empty()
    member.goto(base + "/?bookId=BK-1042")
    expect(member.locator("#title")).not_to_be_empty()
    expect(member.locator("#badge")).to_be_visible()
    expect(member.locator("#reserve")).to_be_hidden()
    step("catalog search and book availability page; no reserve button while a copy is on the shelf")

    # 2. Member reserves a book whose copies are all on loan (US-11).
    member.goto(base + "/?bookId=BK-1043")
    expect(member.locator("#reserve")).to_be_visible()
    member.locator("#reserve").click()
    expect(member.locator("#reserve-status")).to_contain_text("1")
    step("reservation placed from the book page with queue position 1")

    # 3. Librarian checks out a copy at the circulation desk (US-07).
    librarian = new_page()
    sign_in(librarian, "DEMO-LIBRARIAN")
    librarian.goto(base + "/circulation.html")
    librarian.locator("#checkout [name=barcode]").fill("CP-1042-01")
    librarian.locator("#checkout [name=borrowerId]").fill("DEMO-STUDENT")
    librarian.locator("#checkout button").click()
    expect(librarian.locator("#checkout-status")).to_contain_text("Checked out")
    status = librarian.locator("#checkout-status").inner_text()
    loan = re.search(r"\bLN-[A-Za-z0-9-]+", status)
    assert loan, f"No loan id in checkout confirmation: {status!r}"
    loan_id = loan.group(0)
    step(f"librarian checkout from the circulation page ({loan_id})")

    # 4. A blocked member is refused with a visible reason (US-08).
    librarian.locator("#checkout [name=barcode]").fill("CP-1042-02")
    librarian.locator("#checkout [name=borrowerId]").fill("DEMO-OVERDUE")
    librarian.locator("#checkout button").click()
    expect(librarian.locator("#checkout-status")).to_contain_text(re.compile("overdue", re.I))
    step("ineligible member refused at checkout with the overdue reason shown")

    # 5. Member dashboard shows the loan and the waiting reservation (US-17).
    member.goto(base + "/dashboard.html")
    expect(member.locator("#loan-rows")).to_contain_text(title(base, "BK-1042"))
    expect(member.locator("#reservation-rows")).to_contain_text("1")
    step("member dashboard lists the current loan and the reservation position")

    # 6. Librarian returns the loan on time, then the overdue loan (US-09, US-15).
    librarian.locator("#checkin [name=loanId]").fill(loan_id)
    librarian.locator("#checkin button").click()
    expect(librarian.locator("#checkin-status")).to_contain_text(f"Returned loan {loan_id}")
    expect(librarian.locator("#checkin-status")).to_contain_text("No fine")
    librarian.locator("#checkin [name=loanId]").fill("DEMO-LOAN-3")
    librarian.locator("#checkin button").click()
    expect(librarian.locator("#checkin-status")).to_contain_text("Returned loan DEMO-LOAN-3")
    expect(librarian.locator("#checkin-status")).to_contain_text("Held for reservation")
    expect(librarian.locator("#checkin-status")).to_contain_text("Overdue fine")
    step("on-time return, then overdue return with assessed fine and copy held for the queue")

    # 7. The waiting member picks up the held copy (US-07 + US-11).
    librarian.locator("#checkout [name=barcode]").fill("CP-1043-01")
    librarian.locator("#checkout [name=borrowerId]").fill("DEMO-STUDENT")
    librarian.locator("#checkout button").click()
    expect(librarian.locator("#checkout-status")).to_contain_text("Checked out")
    member.reload()
    expect(member.locator("#loan-rows")).to_contain_text(title(base, "BK-1043"))
    step("held copy picked up; it appears on the member dashboard")

    # 8. Mobile layout (NFR-12): no horizontal overflow on the main pages.
    mobile = new_page(390, 844)
    sign_in(mobile, "DEMO-STUDENT")
    for path in ("/", "/?bookId=BK-1043", "/dashboard.html"):
        mobile.goto(base + path)
        mobile.wait_for_load_state("networkidle")
        width = mobile.evaluate("document.documentElement.scrollWidth")
        assert width <= 390, f"{path} overflows at 390 px: {width}px"
    step("catalog, book and dashboard pages fit a 390 px screen")

    assert not errors, f"Unhandled page errors: {errors}"
    step("no unhandled JavaScript errors")


def main():
    with tempfile.TemporaryDirectory(prefix="unilib-browser-e2e-") as tmp:
        credentials = Path(tmp) / "credentials"
        env = {**os.environ, "PORT": "0", "UNILIB_DEMO_AUTH": "1",
               "UNILIB_DEMO_CREDENTIALS_DIR": str(credentials), "UNILIB_LOAN_PERIOD_DAYS": "14"}
        server = subprocess.Popen(["node", "src/server.js"], cwd=BACKEND, env=env,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        try:
            match = re.search(r"http://127\.0\.0\.1:\d+", server.stdout.readline())
            assert match, "server did not start"
            with sync_playwright() as playwright:
                options = {"headless": True}
                if os.environ.get("CHROMIUM_EXECUTABLE"):
                    options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
                browser = playwright.chromium.launch(**options)
                try:
                    run(match.group(0), credentials, browser)
                finally:
                    browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)
    print(f"MVP BROWSER E2E: PASS ({len(STEPS)} checks)", flush=True)


if __name__ == "__main__":
    main()
