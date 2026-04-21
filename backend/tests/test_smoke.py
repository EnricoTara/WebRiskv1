"""Smoke tests — pastikan app bisa di-instantiate."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    """Health endpoint harus return 200 + ok."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "app_env" in data
    assert "use_mock_webrisk" in data


def test_ready_endpoint():
    """Readiness endpoint harus return 200."""
    response = client.get("/ready")
    assert response.status_code == 200


def test_root_endpoint():
    """Root endpoint harus return info app."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "name" in data
    assert "version" in data


def test_openapi_docs_accessible():
    """OpenAPI docs harus bisa diakses."""
    response = client.get("/openapi.json")
    assert response.status_code == 200
    data = response.json()
    assert "paths" in data
    assert "/api/v1/submissions" in data["paths"]
