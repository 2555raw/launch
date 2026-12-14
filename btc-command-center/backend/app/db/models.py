"""Modelos de base de datos (SQLAlchemy 2). PostgreSQL en producción, SQLite en desarrollo y tests."""
from __future__ import annotations

import os
import time

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker


class Base(DeclarativeBase):
    pass


def now() -> float:
    return time.time()


class Account(Base):
    __tablename__ = "accounts"
    id: Mapped[int] = mapped_column(primary_key=True)
    mode: Mapped[str] = mapped_column(String(8), default="PAPER")  # PAPER | LIVE
    exchange: Mapped[str] = mapped_column(String(16), default="paper")
    start_balance: Mapped[float] = mapped_column(Float)
    balance: Mapped[float] = mapped_column(Float)  # saldo realizado (sin PnL flotante, sin margen bloqueado)
    created_at: Mapped[float] = mapped_column(Float, default=now)
    last_funding_ts: Mapped[int] = mapped_column(Integer, default=0)
    halted: Mapped[bool] = mapped_column(Boolean, default=False)  # botón de emergencia


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"))
    client_order_id: Mapped[str] = mapped_column(String(64), unique=True)
    symbol: Mapped[str] = mapped_column(String(24))
    side: Mapped[str] = mapped_column(String(5))  # long | short
    type: Mapped[str] = mapped_column(String(8))  # market | limit
    qty: Mapped[float] = mapped_column(Float)
    limit_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    leverage: Mapped[int] = mapped_column(Integer)
    stop_loss: Mapped[float | None] = mapped_column(Float, nullable=True)
    take_profits: Mapped[list] = mapped_column(JSON, default=list)  # [{"price":..,"portion":..}]
    status: Mapped[str] = mapped_column(String(12), default="new")  # new|open|filled|cancelled|rejected
    reject_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    source: Mapped[str] = mapped_column(String(16), default="user")  # user | bark
    signal_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    position_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[float] = mapped_column(Float, default=now)
    updated_at: Mapped[float] = mapped_column(Float, default=now)


class Position(Base):
    __tablename__ = "positions"
    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"))
    symbol: Mapped[str] = mapped_column(String(24))
    side: Mapped[str] = mapped_column(String(5))
    qty: Mapped[float] = mapped_column(Float)          # cantidad abierta ahora
    initial_qty: Mapped[float] = mapped_column(Float)
    entry_price: Mapped[float] = mapped_column(Float)
    leverage: Mapped[int] = mapped_column(Integer)
    margin: Mapped[float] = mapped_column(Float)       # margen aislado bloqueado
    stop_loss: Mapped[float | None] = mapped_column(Float, nullable=True)
    initial_stop: Mapped[float | None] = mapped_column(Float, nullable=True)
    take_profits: Mapped[list] = mapped_column(JSON, default=list)  # [{"price","portion","hit"}]
    liq_price: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(10), default="open")  # open | closed
    close_reason: Mapped[str | None] = mapped_column(String(40), nullable=True)
    realized_pnl: Mapped[float] = mapped_column(Float, default=0.0)  # bruto de precio
    fees: Mapped[float] = mapped_column(Float, default=0.0)
    funding: Mapped[float] = mapped_column(Float, default=0.0)       # + cobrado, − pagado
    initial_risk: Mapped[float | None] = mapped_column(Float, nullable=True)  # $ hasta el SL inicial
    opened_at: Mapped[float] = mapped_column(Float, default=now)
    closed_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(16), default="user")
    signal_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fills: Mapped[list["Fill"]] = relationship(back_populates="position")

    @property
    def net_pnl(self) -> float:
        return self.realized_pnl - self.fees + self.funding


class Fill(Base):
    __tablename__ = "fills"
    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"))
    position_id: Mapped[int] = mapped_column(ForeignKey("positions.id"))
    order_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    kind: Mapped[str] = mapped_column(String(16))  # open|close|sl|tp1|tp2|tp3|liquidation|emergency|manual
    side: Mapped[str] = mapped_column(String(4))   # buy | sell
    qty: Mapped[float] = mapped_column(Float)
    price: Mapped[float] = mapped_column(Float)    # precio medio tras recorrer el libro
    reference_price: Mapped[float] = mapped_column(Float)  # mejor precio al ejecutar
    fee: Mapped[float] = mapped_column(Float)
    pnl: Mapped[float] = mapped_column(Float, default=0.0)  # bruto de precio (cierres)
    ts: Mapped[float] = mapped_column(Float, default=now)
    position: Mapped[Position] = relationship(back_populates="fills")


class FundingPayment(Base):
    __tablename__ = "funding_payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"))
    position_id: Mapped[int] = mapped_column(ForeignKey("positions.id"))
    funding_ts: Mapped[int] = mapped_column(Integer)
    rate: Mapped[float] = mapped_column(Float)
    amount: Mapped[float] = mapped_column(Float)
    ts: Mapped[float] = mapped_column(Float, default=now)


class EventLog(Base):
    """Registro de todo: órdenes, rechazos, alertas. Base de las notificaciones."""
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    level: Mapped[str] = mapped_column(String(8))  # info | warn | alert
    kind: Mapped[str] = mapped_column(String(32))
    message: Mapped[str] = mapped_column(String(500))
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    ts: Mapped[float] = mapped_column(Float, default=now)


class ChatMessage(Base):
    """Historial de conversación con cada agente. Es la única memoria del chat: no hay aprendizaje."""
    __tablename__ = "chat_messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    agent: Mapped[str] = mapped_column(String(16), index=True)
    role: Mapped[str] = mapped_column(String(16))  # user | assistant
    content: Mapped[str] = mapped_column(String(20000))
    model: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ts: Mapped[float] = mapped_column(Float, default=now)


def make_engine(url: str | None = None):
    url = url or os.getenv("DATABASE_URL", "sqlite:///./command_center.db")
    kw = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    eng = create_engine(url, **kw)
    Base.metadata.create_all(eng)
    return eng


def make_sessionmaker(url: str | None = None) -> sessionmaker[Session]:
    return sessionmaker(make_engine(url), expire_on_commit=False)
