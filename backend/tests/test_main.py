from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_healthz():
    resp = client.get("/healthz")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_readyz():
    resp = client.get("/readyz")
    assert resp.status_code == 200


def test_create_deployment_success():
    with patch("app.main.github_client.dispatch_workflow", new=AsyncMock()):
        resp = client.post(
            "/api/v1/deployments",
            json={
                "app_name": "test-app",
                "environment": "dev",
                "cpu": "250m",
                "memory": "256Mi",
                "replica_count": 2,
                "region": "us-east-1",
                "database_required": False,
            },
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "triggered"
    assert body["app_name"] == "test-app"


def test_create_deployment_rejects_invalid_app_name():
    resp = client.post(
        "/api/v1/deployments",
        json={
            "app_name": "Invalid_Name!",
            "environment": "dev",
        },
    )
    assert resp.status_code == 422


def test_deployment_status_not_found():
    with patch("app.main.github_client.get_latest_run", new=AsyncMock(return_value=None)):
        resp = client.get("/api/v1/deployments/test-app/status?environment=dev")
    assert resp.status_code == 404
