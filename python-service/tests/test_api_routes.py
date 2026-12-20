"""Bridge auth and route smoke tests. No browser or model calls."""
import pytest
from fastapi.testclient import TestClient

from app.main import app

SECRET = "test-secret-not-real"


@pytest.fixture()
def client():
    return TestClient(app)


def test_health_requires_token(client):
    assert client.get("/api/v1/health").status_code == 401


def test_health_rejects_wrong_token(client):
    r = client.get("/api/v1/health", headers={"X-OpenAgent-Bridge-Token": "wrong"})
    assert r.status_code == 401


def test_health_accepts_correct_token(client):
    r = client.get("/api/v1/health", headers={"X-OpenAgent-Bridge-Token": SECRET})
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_tool_list_includes_browser_tools(client):
    r = client.get("/api/v1/tools", headers={"X-OpenAgent-Bridge-Token": SECRET})
    assert r.status_code == 200
    names = {t["name"] for t in r.json()}
    for required in ("agent_browser_navigate", "agent_browser_screenshot", "agent_browser_click", "agent_browser_frame"):
        assert required in names, f"missing tool {required}"


def test_tool_execute_rejects_missing_token(client):
    r = client.post("/api/v1/tools/execute", json={"tool": "agent_browser_navigate", "input": {}})
    assert r.status_code == 401
