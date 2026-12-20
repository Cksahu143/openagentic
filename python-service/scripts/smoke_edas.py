"""Read-only browser test for https://edas.lovable.app

Opens the landing page, checks the expected content, clicks the sign-up
entry point, and records where it lands. It never types into a form and
never submits credentials.

Run on the EC2 instance (or through the tunnel):

  BRIDGE_URL=http://127.0.0.1:8000 BRIDGE_SECRET=... python scripts/smoke_edas.py
"""
import base64
import os
import sys
import time

import httpx

BASE = os.environ.get("BRIDGE_URL", "http://127.0.0.1:8000").rstrip("/")
SECRET = os.environ.get("BRIDGE_SECRET", "")
HEADERS = {"X-OpenAgent-Bridge-Token": SECRET}
USER = "edas-test"
SITE = "https://edas.lovable.app"
EXPECTED_ON_LANDING = ["EDAS", "Timetable"]
SIGNUP_LABEL = "Get Started"
OUT_DIR = os.environ.get("OUT_DIR", "/tmp")


def call(client, tool, payload):
    started = time.perf_counter()
    r = client.post(
        f"{BASE}/api/v1/tools/execute",
        json={"tool": tool, "input": payload, "permissions": ["agent_browser"]},
        headers=HEADERS,
        timeout=120,
    )
    r.raise_for_status()
    return r.json(), time.perf_counter() - started


def main() -> int:
    if not SECRET:
        print("BRIDGE_SECRET is not set")
        return 2
    failures = []
    with httpx.Client() as client:
        nav, t = call(client, "agent_browser_navigate",
                      {"user_id": USER, "url": SITE, "max_chars": 6000})
        print(f"1. open landing page: ok={nav.get('ok')} {t:.2f}s")
        if not nav.get("ok"):
            failures.append(f"open: {nav.get('error')}")
        else:
            text = str(nav.get("output", ""))
            missing = [w for w in EXPECTED_ON_LANDING if w not in text]
            if missing:
                failures.append(f"landing page is missing: {missing}")

        click, t = call(client, "agent_browser_click",
                        {"user_id": USER, "selector": f"text={SIGNUP_LABEL}"})
        print(f"2. click '{SIGNUP_LABEL}': ok={click.get('ok')} {t:.2f}s")
        if not click.get("ok"):
            failures.append(f"click: {click.get('error')}")

        frame, t = call(client, "agent_browser_frame", {"user_id": USER})
        print(f"3. capture page: ok={frame.get('ok')} {t:.2f}s")
        if not frame.get("ok"):
            failures.append(f"capture: {frame.get('error')}")
        else:
            out = frame.get("output") or {}
            url = out.get("url", "")
            print(f"   landed on: {url}")
            print(f"   title: {out.get('title', '')}")
            path = os.path.join(OUT_DIR, "edas_after_click.jpg")
            with open(path, "wb") as f:
                f.write(base64.b64decode(out.get("jpeg_base64", "")))
            print(f"   screenshot: {path}")
            if url.rstrip("/") == SITE:
                failures.append("click did not leave the landing page")

    if failures:
        print("FAILED:", "; ".join(failures))
        return 1
    print("PASS (review the landed URL and screenshot to confirm it is the sign-up page)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
