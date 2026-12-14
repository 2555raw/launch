"""Configuración desde variables de entorno. Las claves nunca llegan al frontend."""
import os
from dataclasses import dataclass, field


def _list(name: str, default: str) -> list[str]:
    return [x.strip() for x in os.getenv(name, default).split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:3000"))
    anthropic_api_key: str | None = os.getenv("ANTHROPIC_API_KEY") or None
    anthropic_model: str = os.getenv("ANTHROPIC_MODEL", "claude-opus-5-5")
    live_trading_enabled: bool = os.getenv("LIVE_TRADING_ENABLED", "false").lower() == "true"
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./command_center.db")
    paper_start_balance: float = float(os.getenv("PAPER_START_BALANCE", "10000"))
    run_monitor: bool = os.getenv("RUN_MONITOR", "true").lower() == "true"


settings = Settings()
