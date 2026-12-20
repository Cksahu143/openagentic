"""Live smoke test for the remote browser.

Run on the instance (or through the tunnel) after every deploy:

  BRIDGE_URL=http://127.0.0.1:8000 BRIDGE_SECRET=... python scripts/smoke_browser.py

Exits non-zero if the page does not load or the expected heading is missing.
"""
import os
import sys
import time

import httpx

BASE = os.environ.get("BRIDGE_URL", "http://127.0.0.1:8000").rstrip("/")
SECRET = os.environ.get("BRIDGE_SECRET", "")
HEADERS = {"X-OpenAgent-Bridge-Token": SECRET}
USER = "smoke-test"


def call(client: httpx.Client, tool: str, payload: dict) -> tuple[dict, float]:
    started = time.perf_counter()
    r = client.post(
        f"{BASE}/api/v1/tools/execute",
        json={"tool": tool, "input": payload, "permissions": ["agent_browser"]},
        headers=HEADERS,
        timeout=120,
    )
    elapsed = time.perf_counter() - started
    r.raise_for_status()
    return r.json(), elapsed


def main() -> int:
    if not SECRET:
        print("BRIDGE_SECRET is not set")
        return 2
    failures = []
    with httpx.Client() as client:
        health = client.get(f"{BASE}/api/v1/health", headers=HEADERS, timeout=10)
        print(f"health: {health.status_code}")
        if health.status_code != 200:
            failures.append("health")

        nav, t_nav = call(client, "agent_browser_navigate",
                          {"user_id": USER, "url": "https://example.com", "max_chars": 4000})
        print(f"navigate: ok={nav.get('ok')} {t_nav:.2f}s")
        if not nav.get("ok"):
            failures.append(f"navigate: {nav.get('error')}")
        elif "Example Domain" not in str(nav.get("output", "")):
            failures.append("navigate: 'Example Domain' not found in page output")

        shot, t_shot = call(client, "agent_browser_screenshot",
                            {"user_id": USER, "session_id": "smoke", "filename": "smoke.png"})
        print(f"screenshot: ok={shot.get('ok')} {t_shot:.2f}s")
        if not shot.get("ok"):
            failures.append(f"screenshot: {shot.get('error')}")

    if failures:
        print("FAILED:", "; ".join(failures))
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
