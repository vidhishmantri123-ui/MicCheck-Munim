from pathlib import Path

from fastapi.testclient import TestClient

from app.db import init_db
from app.main import app


def test_health_endpoint(tmp_path: Path, monkeypatch) -> None:
    db_file = tmp_path / "test_munim.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    init_db(str(db_file))

    with TestClient(app) as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "db": True,
        "version": "0.1.0",
    }
    assert db_file.exists()
