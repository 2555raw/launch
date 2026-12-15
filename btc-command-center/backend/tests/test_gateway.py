from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.gateway import install


def _app():
    app = FastAPI()

    @app.get("/api/x")
    def x():
        return {"ok": True}

    @app.get("/api/health")
    def h():
        return {"ok": True}

    install(app)
    return app


def test_without_password_everything_open(monkeypatch):
    monkeypatch.delenv("APP_PASSWORD", raising=False)
    assert TestClient(_app()).get("/api/x").status_code == 200


def test_password_protects_api_and_login_works(monkeypatch):
    monkeypatch.setenv("APP_PASSWORD", "s3creta")
    c = TestClient(_app())
    assert c.get("/api/x").status_code == 401
    assert c.get("/api/health").status_code == 200
    r = c.get("/otra", follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"] == "/login"
    assert "incorrecta" in c.post("/login", data={"password": "mal"}).text
    assert c.post("/login", data={"password": "s3creta"}, follow_redirects=False).status_code == 303
    assert c.get("/api/x").status_code == 200


def test_login_rate_limited(monkeypatch):
    monkeypatch.setenv("APP_PASSWORD", "s3creta")
    c = TestClient(_app())
    for _ in range(5):
        c.post("/login", data={"password": "mal"}, headers={"x-forwarded-for": "9.9.9.9"})
    r = c.post("/login", data={"password": "s3creta"}, headers={"x-forwarded-for": "9.9.9.9"}, follow_redirects=False)
    assert "Demasiados intentos" in r.text
