"""Proveedor de IA privada.

Una sola puerta para el chat y para los agentes. Hoy usa Anthropic (Claude) con el SDK oficial.
La clave sale, por este orden, de la variable de entorno ANTHROPIC_API_KEY o de la que el usuario guarda en Settings
(cifrada en la base de datos). Para añadir otro proveedor en el futuro basta con otra clase con la misma interfaz.
"""
from __future__ import annotations

import os
from typing import Any

import anthropic

from app.hq.secrets import SettingsStore, mask

MODELS = {
    "claude-opus-5-5": "Claude Opus 5.5 · recomendado",
    "claude-sonnet-5-5": "Claude Sonnet 5.5 · más rápido y barato",
    "claude-haiku-5-5": "Claude Haiku 5.5 · el más barato",
    "claude-fable-5-2": "Claude Fable 5.2 · el más capaz (más caro)",
}
DEFAULT_MODEL = "claude-opus-5-5"
NO_FALLBACK = {"claude-haiku-5-5"}  # sin reintento automático en otro modelo si se niega


class LLM:
    provider = "anthropic"

    def __init__(self, store: SettingsStore):
        self.store = store
        self._client: anthropic.AsyncAnthropic | None = None
        self._client_key: str | None = None

    # ---------- configuración
    def _key(self) -> tuple[str | None, str | None]:
        env = os.getenv("ANTHROPIC_API_KEY")
        if env:
            return env, "env"
        k = self.store.get("ai.api_key")
        return (k, "settings") if k else (None, None)

    @property
    def model(self) -> str:
        m = os.getenv("ANTHROPIC_MODEL") or self.store.get("ai.model") or DEFAULT_MODEL
        return m

    @property
    def configured(self) -> bool:
        return self._key()[0] is not None

    def status(self) -> dict:
        key, source = self._key()
        return {"provider": self.provider, "configured": key is not None, "source": source,
                "masked_key": mask(key), "model": self.model, "models": MODELS,
                "last_error": self.store.get("ai.last_error"), "last_ok": self.store.get("ai.last_ok")}

    def save(self, api_key: str | None = None, model: str | None = None) -> None:
        if api_key is not None:
            self.store.set("ai.api_key", api_key.strip(), secret=True)
            self.store.delete("ai.last_error")
        if model is not None:
            self.store.set("ai.model", model)
        self._client = None

    def forget(self) -> None:
        self.store.delete("ai.api_key")
        self.store.delete("ai.last_ok")
        self._client = None

    def client(self) -> anthropic.AsyncAnthropic:
        key, _ = self._key()
        if not key:
            raise NotConfigured()
        if self._client is None or self._client_key != key:
            self._client = anthropic.AsyncAnthropic(api_key=key, max_retries=2, timeout=120)
            self._client_key = key
        return self._client

    # ---------- llamadas
    def _common(self, effort: str) -> dict[str, Any]:
        kw: dict[str, Any] = {"model": self.model, "output_config": {"effort": effort}}
        if self.model not in NO_FALLBACK:
            kw.update(betas=["server-side-fallback-2026-07-01"], fallbacks="default")
        return kw

    async def create(self, *, system: str, messages: list, tools: list | None = None, effort: str = "medium",
                     max_tokens: int = 16000):
        kw = self._common(effort)
        if tools:
            kw["tools"] = tools
        try:
            r = await self.client().beta.messages.create(system=system, messages=messages, max_tokens=max_tokens,
                                                         cache_control={"type": "ephemeral"}, **kw)
        except anthropic.APIError as e:
            self.store.set("ai.last_error", describe_error(e))
            raise
        return r

    def stream(self, *, system: str, messages: list, tools: list | None = None, effort: str = "low",
               max_tokens: int = 64000):
        kw = self._common(effort)
        if tools:
            kw["tools"] = tools
        return self.client().beta.messages.stream(system=system, messages=messages, max_tokens=max_tokens,
                                                  cache_control={"type": "ephemeral"}, **kw)

    async def test(self) -> dict:
        """Comprueba la clave sin gastar tokens: consulta el modelo elegido."""
        try:
            m = await self.client().models.retrieve(self.model)
        except anthropic.APIError as e:
            msg = describe_error(e)
            self.store.set("ai.last_error", msg)
            return {"ok": False, "error": msg}
        import time
        self.store.set("ai.last_ok", str(time.time()))
        self.store.delete("ai.last_error")
        return {"ok": True, "model": m.id, "name": getattr(m, "display_name", m.id)}


class NotConfigured(Exception):
    def __str__(self) -> str:
        return "La IA no está conectada: añade tu API Key en Settings."


def describe_error(e: Exception) -> str:
    if isinstance(e, anthropic.AuthenticationError):
        return "La API Key no es válida."
    if isinstance(e, anthropic.PermissionDeniedError):
        return "La API Key no tiene permiso para este modelo."
    if isinstance(e, anthropic.NotFoundError):
        return "Modelo no encontrado para esta cuenta."
    if isinstance(e, anthropic.RateLimitError):
        return "Límite de uso alcanzado. Prueba en un rato."
    if isinstance(e, anthropic.APIStatusError):
        return f"Error del servicio de IA ({e.status_code})."
    if isinstance(e, anthropic.APIConnectionError):
        return "No se pudo conectar con el servicio de IA."
    return str(e)
