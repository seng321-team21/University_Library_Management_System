"""Focused EN-03 browser regression against a fresh, isolated demo server.

Optional: pip install playwright; python -m playwright install chromium
Run: python backend/e2e/localization_smoke.py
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
    mutations = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: mutations.append(request.url)
            if request.method in ("POST", "PUT", "PATCH", "DELETE") else None)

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

    navigate("/")
    expect(page.locator("html")).to_have_attribute("lang", "en")
    page.locator("#query").fill("ÇALIKUŞU")
    page.locator("#search button").click()
    expect(page.locator("#search-results")).to_contain_text("Çalıkuşu")
    expect(page.locator("#search-results")).to_contain_text("copies available")
    before = len(mutations)
    language("tr")
    expect(page.locator("#search-results")).to_contain_text("kopyanın")
    expect(page.locator("#query")).to_have_value("ÇALIKUŞU")
    expect(page.locator("#query")).to_have_attribute("placeholder", "Kitap adı, yazar, ISBN veya kategori")
    assert len(mutations) == before
    page.locator("#search-results a").click()
    expect(page.locator("#title")).to_have_text("Çalıkuşu")
    expect(page.locator("#badge")).to_have_text("Müsait değil")
    expect(page.locator("#copies")).to_contain_text("Kayıp")
    expect(page.locator("#language")).to_have_value("tr")
    print("PASS: uppercase Turkish search, live result translation, selected book and persistence")

    page.locator("#bookId").fill("BK-NOTFOUND")
    page.locator("#lookup button").click()
    expect(page.locator("#message")).to_contain_text("kitap bulunamadı")
    language("en")
    expect(page.locator("#message")).to_contain_text("No book matches")
    language("tr")
    print("PASS: localized book lookup errors change language without another lookup")

    api_requests = []
    def record_api(request):
        if "/api/v1/" in request.url:
            api_requests.append(request.url)
    page.on("request", record_api)
    navigate("/?bookId=%2e%2e")
    expect(page.locator("#message")).to_contain_text("Kitap ID")
    assert not api_requests, api_requests
    page.remove_listener("request", record_api)
    print("PASS: malformed book ID in URL rejected before any API request")

    navigate("/dashboard.html")
    expect(page.locator("#dashboard-status")).to_contain_text("oturum açın")
    expect(page.locator("#dashboard")).to_be_hidden()
    login("DEMO-STUDENT")
    expect(page.locator("#continue")).to_have_text("Üye panelini aç")
    page.locator("#continue").click()
    expect(page.locator("#dashboard")).to_be_visible()
    expect(page.locator("#empty-loans")).to_have_text("Aktif ödünç kaydınız yok.")
    expect(page.locator("#unpaid-fines")).to_have_text("0,00 TL")
    print("PASS: authentication error, demo entry and empty member dashboard")

    navigate("/?bookId=BK-1043")
    expect(page.locator("#reserve")).to_be_visible()
    page.locator("#reserve").click()
    expect(page.locator("#reserve-status")).to_contain_text("Rezervasyon oluşturuldu")
    before = len(mutations)
    language("en")
    expect(page.locator("#reserve-status")).to_contain_text("Reservation placed.")
    assert len(mutations) == before
    page.locator("#reserve").click()
    expect(page.locator("#reserve-status")).to_contain_text("already have an active reservation")
    language("tr")
    expect(page.locator("#reserve-status")).to_contain_text("zaten aktif")
    print("PASS: reservation creation, no replay on language switch, duplicate rejection")

    login("DEMO-LIBRARIAN")
    page.locator("#continue").click()
    page.locator('#checkout [name="barcode"]').fill("CP-1042-01")
    page.locator('#checkout [name="borrowerId"]').fill("DEMO-STUDENT")
    language("en")
    expect(page.locator('#checkout [name="barcode"]')).to_have_value("CP-1042-01")
    expect(page.locator('#checkout [name="borrowerId"]')).to_have_value("DEMO-STUDENT")
    page.locator("#checkout button").click()
    expect(page.locator("#checkout-status")).to_contain_text("Checked out.")
    message = page.locator("#checkout-status").inner_text()
    loan = re.search(r"Loan (LN-[\w-]+) is due", message)
    assert loan, message
    loan_id = loan.group(1)
    before = len(mutations)
    language("tr")
    expect(page.locator("#checkout-status")).to_contain_text("Kitap ödünç verildi.")
    expect(page.locator("#checkout-status")).to_contain_text(loan_id)
    assert len(mutations) == before
    page.locator('#checkout [name="barcode"]').fill("CP-1042-01")
    page.locator('#checkout [name="borrowerId"]').fill("DEMO-STUDENT")
    page.locator("#checkout button").click()
    expect(page.locator("#checkout-status")).to_contain_text("ödünç vermeye uygun değil")
    language("en")
    expect(page.locator("#checkout-status")).to_contain_text("unavailable for checkout")
    print("PASS: checkout, form input retention, retranslated success and duplicate checkout rejection")

    login("DEMO-STUDENT")
    page.locator("#continue").click()
    expect(page.locator("#loan-rows")).to_contain_text("Clean Code")
    expect(page.locator("#loan-rows")).to_contain_text("On time")
    expect(page.locator("#reservation-rows")).to_contain_text("Waiting")
    language("tr")
    expect(page.locator("#loan-rows")).to_contain_text("Süresinde")
    expect(page.locator("#reservation-rows")).to_contain_text("Beklemede")
    page.reload()
    expect(page.locator("#dashboard")).to_be_visible()
    expect(page.locator("#language")).to_have_value("tr")
    expect(page.locator("#loan-rows")).to_contain_text("Süresinde")
    print("PASS: authenticated dashboard, row localization and reload persistence")

    login("DEMO-LIBRARIAN")
    page.locator("#continue").click()
    page.locator('#checkin [name="loanId"]').fill(loan_id)
    page.locator("#checkin button").click()
    expect(page.locator("#checkin-status")).to_contain_text("Ceza uygulanmadı.")
    page.locator('#checkin [name="loanId"]').fill("DEMO-LOAN-3")
    page.locator("#checkin button").click()
    expect(page.locator("#checkin-status")).to_contain_text("gecikme cezası")
    expect(page.locator("#checkin-status")).to_contain_text("Rezervasyon için ayrıldı")
    expect(page.locator("#checkin-status")).to_contain_text("TL")
    language("en")
    expect(page.locator("#checkin-status")).to_contain_text("Overdue fine")
    expect(page.locator("#checkin-status")).to_contain_text("TRY")
    print("PASS: no-fine and overdue return, FIFO hold and currency translation")

    login("DEMO-OVERDUE")
    page.locator("#continue").click()
    expect(page.locator("#dashboard")).to_be_visible()
    expect(page.locator("#unpaid-fines")).not_to_have_text("TRY 0.00")
    language("tr")
    expect(page.locator("#unpaid-fines")).to_contain_text("TL")
    navigate("/demo.html")
    page.locator("#sign-out").click()
    expect(page.locator("#session-status")).to_have_text("Çıkış yapıldı.")
    page.go_back()
    expect(page.locator("#dashboard-status")).to_contain_text("oturum açın")
    expect(page.locator("#dashboard")).to_be_hidden()
    expect(page.locator("#unpaid-fines")).to_be_empty()
    print("PASS: assessed fine, sign-out and no stale private dashboard on Back")

    page.set_viewport_size({"width": 320, "height": 720})
    for route in ("/", "/demo.html", "/circulation.html", "/dashboard.html"):
        navigate(route)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), route
        language("en")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), route
        language("tr")
    assert not errors, errors
    print("PASS: 320px views in both languages, no page errors")
    page.close()


def main():
    with tempfile.TemporaryDirectory(prefix="unilib-localization-") as temp:
        credentials = Path(temp) / "credentials"
        env = {**os.environ, "PORT": "0", "UNILIB_DEMO_AUTH": "1", "UNILIB_DEMO_CREDENTIALS_DIR": str(credentials)}
        # Keep test policy deterministic rather than inheriting local overrides.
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
            print("EN-03 BROWSER SMOKE: PASS")
        finally:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()


if __name__ == "__main__":
    main()
