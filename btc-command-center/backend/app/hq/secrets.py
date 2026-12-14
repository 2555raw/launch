"""Ajustes y secretos del servidor.

La API Key que el usuario introduce en Settings se guarda CIFRADA (Fernet) en la base de datos.
La clave maestra sale de HQ_SECRET_KEY o, si no existe, de un fichero local con permisos 600 que se crea solo.
La API Key nunca se devuelve al frontend: solo si está configurada y sus últimos 4 caracteres.
"""
from __future__ import annotations

import os
import stat
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy.orm import Session, sessionmaker

from app.db.models import now
from app.hq.models import HQSetting

KEY_FILE = Path(os.getenv("HQ_SECRET_KEY_FILE", Path(__file__).resolve().parents[2] / ".hq_secret_key"))


def _master() -> Fernet:
    env = os.getenv("HQ_SECRET_KEY")
    if env:
        return Fernet(env.encode())
    if not KEY_FILE.exists():
        KEY_FILE.write_bytes(Fernet.generate_key())
        KEY_FILE.chmod(stat.S_IRUSR | stat.S_IWUSR)
    return Fernet(KEY_FILE.read_bytes().strip())


class SettingsStore:
    def __init__(self, sm: sessionmaker[Session]):
        self.sm = sm
        self._f = _master()

    def get(self, key: str, default: str | None = None) -> str | None:
        with self.sm() as s:
            row = s.get(HQSetting, key)
            if not row:
                return default
            if row.secret:
                try:
                    return self._f.decrypt(row.value.encode()).decode()
                except InvalidToken:      # la clave maestra cambió: el secreto ya no se puede leer
                    return default
            return row.value

    def set(self, key: str, value: str, secret: bool = False) -> None:
        stored = self._f.encrypt(value.encode()).decode() if secret else value
        with self.sm() as s:
            row = s.get(HQSetting, key)
            if row:
                row.value, row.secret, row.updated_at = stored, secret, now()
            else:
                s.add(HQSetting(key=key, value=stored, secret=secret))
            s.commit()

    def delete(self, key: str) -> None:
        with self.sm() as s:
            row = s.get(HQSetting, key)
            if row:
                s.delete(row)
                s.commit()


def mask(secret: str | None) -> str | None:
    return f"••••{secret[-4:]}" if secret and len(secret) >= 8 else ("••••" if secret else None)
