"""Verify a fresh local UniLib Compose demo. Mutates synthetic data and restarts it."""
import http.client
import os
import subprocess
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

from localization_smoke import verify

ROOT = Path(__file__).resolve().parents[2]
BASE = "http://127.0.0.1:8080"
TOKEN_DIR = "/tmp/unilib-demo-credentials"
ACCOUNTS = ("DEMO-STUDENT", "DEMO-LIBRARIAN", "DEMO-OVERDUE")


def compose(*args):
    return subprocess.check_output(["docker", "compose", *args], cwd=ROOT, timeout=60, text=True).strip()


def status(path, headers=None, method="GET"):
    connection = http.client.HTTPConnection("127.0.0.1", 8080, timeout=5)
    try:
        connection.request(method, path, headers=headers or {})
        response = connection.getresponse()
        response.read()
        return response.status
    finally:
        connection.close()


def wait_ready():
    deadline = time.monotonic() + 50
    while time.monotonic() < deadline:
        try:
            if status("/") == 200:
                return
        except (OSError, http.client.HTTPException):
            pass
        time.sleep(1)
    raise RuntimeError("Compose backend did not become ready")


def token(account):
    return compose("exec", "-T", "backend", "cat", f"{TOKEN_DIR}/{account}.token")


def main():
    wait_ready()
    assert compose("port", "backend", "8080") == "127.0.0.1:8080"
    assert compose("exec", "-T", "backend", "id", "-u") != "0"
    assert compose("exec", "-T", "backend", "stat", "-c", "%a", TOKEN_DIR) == "700"
    assert status("/demo.html") == 200
    assert status("/api/v1/me/dashboard") == 401
    assert status("/", {"Host": "example.invalid"}) == 400
    assert status("/demo/session", {"Origin": "http://example.invalid"}, "POST") == 403
    print("PASS: loopback port, non-root container, private credentials, protected API and Host/Origin checks")

    with tempfile.TemporaryDirectory(prefix="unilib-compose-smoke-") as directory:
        credentials = Path(directory)
        for account in ACCOUNTS:
            path = f"{TOKEN_DIR}/{account}.token"
            assert compose("exec", "-T", "backend", "stat", "-c", "%a", path) == "600"
            (credentials / f"{account}.token").write_text(token(account) + "\n")
            (credentials / f"{account}.token").chmod(0o600)
        previous = (credentials / "DEMO-STUDENT.token").read_text().strip()
        with sync_playwright() as playwright:
            options = {"headless": True}
            if os.environ.get("CHROMIUM_EXECUTABLE"):
                options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
            browser = playwright.chromium.launch(**options)
            try:
                verify(BASE, credentials, browser)
            finally:
                browser.close()

    compose("restart", "backend")
    wait_ready()
    fresh = token("DEMO-STUDENT")
    assert fresh != previous, "Demo token did not rotate after restart"
    assert status("/api/v1/me/dashboard", {"Authorization": f"Bearer {previous}"}) == 401
    assert status("/api/v1/me/dashboard", {"Authorization": f"Bearer {fresh}"}) == 200
    print("PASS: fresh credentials after restart and old credentials rejected")
    print("DOCKER DEMO SMOKE: PASS")


if __name__ == "__main__":
    main()
