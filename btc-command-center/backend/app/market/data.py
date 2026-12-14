"""Datos de mercado reales.

Fuente principal para el perpetuo: OKX (BTC-USDT-SWAP), datos públicos.
Validación cruzada del precio: Coinbase (BTC-USD spot).
Sentimiento: Fear & Greed de alternative.me.

Cada dato lleva `source` y `fetched_at` para que nadie confunda un dato viejo
con uno actual. Si una fuente falla, se devuelve un `Unavailable` explícito:
nunca se rellena con valores inventados.

Binance y Bybit se añadirán como fuentes cuando el backend corra en una región
donde respondan (desde EE. UU. devuelven 451/403).
"""
from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any

import httpx
import pandas as pd

OKX = "https://www.okx.com"
COINBASE = "https://api.exchange.coinbase.com"
FNG = "https://api.alternative.me/fng/"
INST = "BTC-USDT-SWAP"

# temporalidad interna -> (barra de OKX, segundos, TTL de caché)
TIMEFRAMES: dict[str, tuple[str, int, int]] = {
    "1m": ("1m", 60, 10),
    "5m": ("5m", 300, 20),
    "15m": ("15m", 900, 30),
    "1h": ("1H", 3600, 60),
    "4h": ("4H", 14400, 120),
    "1d": ("1Dutc", 86400, 300),
    "1w": ("1Wutc", 604800, 600),
    "1M": ("1Mutc", 2592000, 900),
}


@dataclass
class Fetched:
    source: str
    fetched_at: float
    value: Any

    @property
    def age(self) -> float:
        return time.time() - self.fetched_at


@dataclass
class Unavailable:
    source: str
    reason: str
    fetched_at: float = field(default_factory=time.time)
    value: Any = None

    @property
    def age(self) -> float:
        return float("inf")


class MarketData:
    def __init__(self, client: httpx.AsyncClient | None = None):
        self.client = client or httpx.AsyncClient(timeout=10, headers={"User-Agent": "btc-command-center/0.1"})
        self._cache: dict[str, Fetched] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    async def close(self):
        await self.client.aclose()

    async def _get(self, url: str, params: dict | None = None) -> Any:
        last = None
        for attempt in range(3):
            try:
                r = await self.client.get(url, params=params)
                r.raise_for_status()
                return r.json()
            except (httpx.HTTPError, ValueError) as e:
                last = e
                await asyncio.sleep(0.5 * (attempt + 1))
        raise last  # type: ignore[misc]

    async def _cached(self, key: str, ttl: float, fn):
        lock = self._locks.setdefault(key, asyncio.Lock())
        async with lock:
            hit = self._cache.get(key)
            if hit and hit.age < ttl:
                return hit
            try:
                res = await fn()
            except Exception as e:  # la fuente falló: se dice tal cual
                return Unavailable(key.split(":")[0], f"{type(e).__name__}: {e}")
            if isinstance(res, Unavailable):
                return res
            self._cache[key] = res
            return res

    # ---------------------------------------------------------------- velas
    async def candles(self, tf: str, limit: int = 300) -> Fetched | Unavailable:
        bar, _, ttl = TIMEFRAMES[tf]

        async def fn():
            rows: list = []
            after = None
            while len(rows) < limit:
                params = {"instId": INST, "bar": bar, "limit": "300" if not rows else "100"}
                url = f"{OKX}/api/v5/market/candles" if not rows else f"{OKX}/api/v5/market/history-candles"
                if after:
                    params["after"] = after
                j = await self._get(url, params)
                if j.get("code") != "0":
                    return Unavailable("okx", f"código {j.get('code')}: {j.get('msg')}")
                data = j["data"]
                if not data:
                    break
                rows += data
                after = data[-1][0]
                if len(data) < int(params["limit"]):
                    break
            df = pd.DataFrame(rows[:limit], columns=["ts", "open", "high", "low", "close", "vol_contracts",
                                                     "volume", "quote_volume", "confirm"])
            df = df.astype({"ts": "int64", "open": float, "high": float, "low": float, "close": float,
                            "volume": float, "quote_volume": float})
            df["confirm"] = df["confirm"] == "1"
            df = df.drop_duplicates("ts").sort_values("ts").reset_index(drop=True)
            return Fetched("okx", time.time(), df[["ts", "open", "high", "low", "close", "volume",
                                                    "quote_volume", "confirm"]])

        return await self._cached(f"okx:candles:{tf}:{limit}", ttl, fn)

    # ---------------------------------------------------------------- derivados
    async def ticker(self):
        async def fn():
            j = await self._get(f"{OKX}/api/v5/market/ticker", {"instId": INST})
            d = j["data"][0]
            last, open24 = float(d["last"]), float(d["sodUtc0"])
            return Fetched("okx", time.time(), {
                "last": last, "bid": float(d["bidPx"]), "ask": float(d["askPx"]),
                "open_24h": float(d["open24h"]), "high_24h": float(d["high24h"]), "low_24h": float(d["low24h"]),
                "change_24h_pct": (last / float(d["open24h"]) - 1) * 100, "open_utc_day": open24,
                "volume_24h_btc": float(d["volCcy24h"]), "exchange_ts": int(d["ts"])})
        return await self._cached("okx:ticker", 3, fn)

    async def funding(self):
        async def fn():
            j = await self._get(f"{OKX}/api/v5/public/funding-rate", {"instId": INST})
            d = j["data"][0]
            return Fetched("okx", time.time(), {"rate": float(d["fundingRate"]),
                                                "next_funding_time": int(d["fundingTime"])})
        return await self._cached("okx:funding", 60, fn)

    async def open_interest(self):
        async def fn():
            now = await self._get(f"{OKX}/api/v5/public/open-interest", {"instId": INST})
            hist = await self._get(f"{OKX}/api/v5/rubik/stat/contracts/open-interest-volume",
                                   {"ccy": "BTC", "period": "1H"})
            series = [(int(r[0]), float(r[1])) for r in hist.get("data", [])][:48]
            d = now["data"][0]
            oi_usd = float(d["oiUsd"])
            chg = None
            if len(series) > 24 and series[24][1]:
                chg = (series[0][1] / series[24][1] - 1) * 100
            return Fetched("okx", time.time(), {"oi_btc": float(d["oiCcy"]), "oi_usd": oi_usd,
                                                "oi_all_okx_usd_hourly": series, "change_24h_pct": chg})
        return await self._cached("okx:oi", 60, fn)

    async def long_short_ratio(self):
        async def fn():
            j = await self._get(f"{OKX}/api/v5/rubik/stat/contracts/long-short-account-ratio",
                                {"ccy": "BTC", "period": "1H"})
            return Fetched("okx", time.time(), {"ratio": float(j["data"][0][1]), "ts": int(j["data"][0][0])})
        return await self._cached("okx:lsr", 300, fn)

    async def order_book(self, depth: int = 5000):
        async def fn():
            j = await self._get(f"{OKX}/api/v5/market/books-full", {"instId": INST, "sz": str(depth)})
            d = j["data"][0]
            # OKX: tamaño en contratos; 1 contrato BTC-USDT-SWAP = 0.01 BTC
            bids = [(float(p), float(s) * 0.01) for p, s, *_ in d["bids"]]
            asks = [(float(p), float(s) * 0.01) for p, s, *_ in d["asks"]]
            return Fetched("okx", time.time(), {"bids": bids, "asks": asks, "exchange_ts": int(d["ts"])})
        return await self._cached("okx:book", 3, fn)

    async def liquidations(self):
        async def fn():
            j = await self._get(f"{OKX}/api/v5/public/liquidation-orders",
                                {"instType": "SWAP", "uly": "BTC-USDT", "state": "filled", "limit": "100"})
            rows = []
            for blk in j.get("data", []):
                for d in blk.get("details", []):
                    rows.append({"side": d["posSide"], "price": float(d["bkPx"]),
                                 "btc": float(d["sz"]) * 0.01, "ts": int(d["ts"])})
            return Fetched("okx", time.time(), rows)
        return await self._cached("okx:liq", 60, fn)

    # ---------------------------------------------------------------- otras fuentes
    async def coinbase_spot(self):
        async def fn():
            j = await self._get(f"{COINBASE}/products/BTC-USD/ticker")
            return Fetched("coinbase", time.time(), {"price": float(j["price"])})
        return await self._cached("coinbase:spot", 5, fn)

    async def fear_greed(self):
        async def fn():
            j = await self._get(FNG, {"limit": "2"})
            d = j["data"]
            return Fetched("alternative.me", time.time(), {
                "value": int(d[0]["value"]), "label": d[0]["value_classification"],
                "previous": int(d[1]["value"]) if len(d) > 1 else None, "ts": int(d[0]["timestamp"])})
        return await self._cached("fng", 1800, fn)

    async def liquidation_heatmap(self):
        return Unavailable("coinglass", "no configurado: el mapa de calor de liquidaciones requiere una API "
                                        "de pago (por ejemplo CoinGlass). Se muestran solo liquidaciones reales de OKX.")


# ---------------------------------------------------------------- multi-cripto
COINS = [("BTC", "Bitcoin"), ("ETH", "Ethereum"), ("SOL", "Solana"), ("BNB", "BNB Chain"), ("HYPE", "Hyperliquid"),
         ("XRP", "XRP"), ("DOGE", "Dogecoin"), ("ADA", "Cardano"), ("TRX", "Tron"), ("AVAX", "Avalanche"),
         ("SUI", "Sui"), ("LINK", "Chainlink"), ("LTC", "Litecoin"), ("DOT", "Polkadot"), ("NEAR", "Near")]


async def markets(md: MarketData):
    """Precios spot reales (OKX, pares USDT) de las criptos principales, en una sola llamada."""
    async def fn():
        j = await md._get(f"{OKX}/api/v5/market/tickers", {"instType": "SPOT"})
        by = {x["instId"]: x for x in j["data"]}
        out = []
        for sym, name in COINS:
            x = by.get(f"{sym}-USDT")
            if not x:
                out.append({"symbol": sym, "name": name, "available": False})
                continue
            last, op = float(x["last"]), float(x["open24h"])
            out.append({"symbol": sym, "name": name, "available": True, "last": last,
                        "change_24h_pct": (last / op - 1) * 100 if op else None,
                        "high_24h": float(x["high24h"]), "low_24h": float(x["low24h"]),
                        "volume_24h_usd": float(x["volCcy24h"]), "exchange_ts": int(x["ts"])})
        return Fetched("okx", time.time(), out)
    return await md._cached("okx:markets", 5, fn)


async def mark_price(md: MarketData):
    async def fn():
        j = await md._get(f"{OKX}/api/v5/public/mark-price", {"instType": "SWAP", "instId": INST})
        return Fetched("okx", time.time(), {"mark": float(j["data"][0]["markPx"]), "exchange_ts": int(j["data"][0]["ts"])})
    return await md._cached("okx:mark", 2, fn)


async def build_quote(md: MarketData):
    """Foto de mercado para el bróker de práctica. Devuelve (Quote | None, motivo)."""
    from app.orders.paper import Quote
    t, m, b, f, cb = await asyncio.gather(md.ticker(), mark_price(md), md.order_book(), md.funding(),
                                          md.coinbase_spot())
    for name, r in (("ticker", t), ("mark", m), ("order book", b)):
        if isinstance(r, Unavailable):
            return None, f"{name} no disponible: {r.reason}"
    ok = not isinstance(cb, Unavailable) and abs(t.value["last"] / cb.value["price"] - 1) < 0.01
    oldest = min(t.fetched_at, m.fetched_at, b.fetched_at)
    return Quote(last=t.value["last"], mark=m.value["mark"], bids=b.value["bids"], asks=b.value["asks"], ts=oldest,
                 price_ok=ok, funding_rate=None if isinstance(f, Unavailable) else f.value["rate"]), None


async def sparklines(md: MarketData):
    """Cierres horarios reales de las últimas 24 h (OKX spot, pares USDT) de cada cripto, para las mini-gráficas.
    Una moneda que falle sale como None: nunca se rellena con datos inventados."""
    async def one(sym: str):
        async def fn():
            j = await md._get(f"{OKX}/api/v5/market/candles", {"instId": f"{sym}-USDT", "bar": "1H", "limit": "25"})
            if j.get("code") != "0" or not j.get("data"):
                return Unavailable("okx", f"{sym}: {j.get('msg') or 'sin velas'}")
            rows = sorted(j["data"], key=lambda r: int(r[0]))
            return Fetched("okx", time.time(), [[int(r[0]), float(r[4])] for r in rows])
        r = await md._cached(f"okx:spark:{sym}", 300, fn)
        return sym, (None if isinstance(r, Unavailable) else r.value)

    out = dict(await asyncio.gather(*(one(s) for s, _ in COINS)))
    return Fetched("okx", time.time(), out)
