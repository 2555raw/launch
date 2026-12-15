"""Puerta de entrada para publicar la app en internet (Railway).

- APP_PASSWORD: si existe, TODA la app (páginas, /api y /ws) pide contraseña. Sin ella, nada cambia (uso local).
- SERVE_FRONTEND=true: este mismo proceso sirve también la web, reenviando a Next.js (127.0.0.1:3000).
  Así navegador, API y WebSocket comparten un único dominio público.
"""
import hashlib
import hmac
import html
import os
import time
from collections import defaultdict
from urllib.parse import parse_qs

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, RedirectResponse, Response, StreamingResponse
from starlette.background import BackgroundTask

COOKIE = "hq_auth"
PUBLIC = {"/login", "/logout", "/api/health"}
MAX_FAILS, WINDOW_S = 5, 600


def _password() -> str | None:
    return os.getenv("APP_PASSWORD") or None


def _token(pw: str) -> str:
    return hmac.new(pw.encode(), b"hq-auth-v1", hashlib.sha256).hexdigest()


def _cookie_ok(cookie_header: str, pw: str) -> bool:
    for part in cookie_header.split(";"):
        k, _, v = part.strip().partition("=")
        if k == COOKIE and hmac.compare_digest(v, _token(pw)):
            return True
    return False


class AuthMiddleware:
    """ASGI puro: cubre peticiones HTTP y WebSocket."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        pw = _password()
        if not pw or scope["type"] not in ("http", "websocket") or scope["path"] in PUBLIC:
            return await self.app(scope, receive, send)
        headers = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}
        if _cookie_ok(headers.get("cookie", ""), pw):
            return await self.app(scope, receive, send)
        if scope["type"] == "websocket":
            return await send({"type": "websocket.close", "code": 4401})
        if scope["path"].startswith("/api/"):
            resp = Response('{"detail":"Necesitas iniciar sesión"}', 401, media_type="application/json")
        else:
            resp = RedirectResponse("/login", 303)
        await resp(scope, receive, send)


_fails: dict[str, list[float]] = defaultdict(list)


def _ip(req: Request) -> str:
    fwd = req.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or (req.client.host if req.client else "?")


def _login_page(error: str = "") -> HTMLResponse:
    err = f'<p class="err">{html.escape(error)}</p>' if error else ""
    return HTMLResponse(f"""<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>AI Headquarters · Acceso</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#f5f5f7;
font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Helvetica Neue",sans-serif}}
form{{width:min(360px,90vw);text-align:center}}.logo{{width:56px;height:56px;margin:0 auto 20px;border-radius:14px;
background:linear-gradient(135deg,#5ef2c6,#20b58a);display:grid;place-items:center;color:#000;font-weight:800;font-size:24px}}
h1{{font-size:32px;letter-spacing:-.02em;margin:0 0 6px}}p{{color:#86868b;margin:0 0 28px}}
input{{width:100%;height:52px;border-radius:14px;border:1px solid #424245;background:#1c1c1e;color:#f5f5f7;padding:0 18px;font-size:17px;outline:none}}
input:focus{{border-color:#0071e3;box-shadow:0 0 0 4px rgba(0,113,227,.3)}}
button{{margin-top:14px;width:100%;height:48px;border:0;border-radius:980px;background:#0071e3;color:#fff;font-size:17px;cursor:pointer}}
button:hover{{background:#0077ed}}.err{{color:#ff453a;margin:14px 0 0}}
</style></head><body><form method="post" action="/login">
<div class="logo">H</div><h1>AI Headquarters</h1><p>Introduce la contraseña de acceso.</p>
<input type="password" name="password" placeholder="Contraseña" autofocus autocomplete="current-password" required>
<button type="submit">Entrar</button>{err}</form></body></html>""")


def install(app: FastAPI) -> None:
    app.add_middleware(AuthMiddleware)

    @app.get("/login", include_in_schema=False)
    async def login_form():
        if not _password():
            return RedirectResponse("/", 303)
        return _login_page()

    @app.post("/login", include_in_schema=False)
    async def login(req: Request):
        pw = _password()
        if not pw:
            return RedirectResponse("/", 303)
        ip, now = _ip(req), time.time()
        _fails[ip] = [t for t in _fails[ip] if now - t < WINDOW_S]
        if len(_fails[ip]) >= MAX_FAILS:
            return _login_page("Demasiados intentos. Espera unos minutos.")
        given = (parse_qs((await req.body()).decode(errors="ignore")).get("password") or [""])[0]
        if not hmac.compare_digest(given.encode(), pw.encode()):
            _fails[ip].append(now)
            return _login_page("Contraseña incorrecta.")
        _fails.pop(ip, None)
        resp = RedirectResponse("/", 303)
        resp.set_cookie(COOKIE, _token(pw), max_age=30 * 86400, httponly=True,
                        secure=req.headers.get("x-forwarded-proto", req.url.scheme) == "https", samesite="lax")
        return resp

    @app.get("/logout", include_in_schema=False)
    async def logout():
        resp = RedirectResponse("/login", 303)
        resp.delete_cookie(COOKIE)
        return resp

    if os.getenv("SERVE_FRONTEND", "false").lower() != "true":
        return

    upstream = os.getenv("FRONTEND_URL", "http://127.0.0.1:3000")
    client = httpx.AsyncClient(base_url=upstream, timeout=60)
    hop = {"connection", "keep-alive", "transfer-encoding", "upgrade", "content-length", "host"}

    @app.api_route("/{path:path}", methods=["GET", "HEAD", "POST"], include_in_schema=False)
    async def frontend(path: str, req: Request):
        headers = {k: v for k, v in req.headers.items() if k.lower() not in hop}
        r = await client.send(client.build_request(req.method, "/" + path, params=req.query_params,
                                                   headers=headers, content=await req.body()), stream=True)
        out = {k: v for k, v in r.headers.items() if k.lower() not in hop}
        return StreamingResponse(r.aiter_raw(), status_code=r.status_code, headers=out,
                                 background=BackgroundTask(r.aclose))
