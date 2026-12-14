#!/usr/bin/env python3
"""
Escritorio de 8 bots en MODO PRÁCTICA (paper trading).

Lee precios reales de Polymarket (mercados "Up or Down" de 5 y 15 minutos)
y de Coinbase, decide como lo haría el escritorio del artículo, y anota
operaciones FICTICIAS. No envía órdenes, no usa claves, no toca dinero.

Solo usa la biblioteca estándar de Python 3.9+.
    python3 desk.py                 # corre hasta Ctrl+C
    python3 desk.py --minutos 60    # corre una hora
    python3 desk.py --resumen       # muestra el resultado guardado
"""
import argparse
import json
import math
import statistics
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

GAMMA = "https://gamma-api.polymarket.com"
CLOB = "https://clob.polymarket.com"
COINBASE = "https://api.exchange.coinbase.com"
ACTIVOS = {"btc": "BTC-USD", "eth": "ETH-USD", "sol": "SOL-USD"}
VENTANAS = {"5m": 300, "15m": 900}

AQUI = Path(__file__).resolve().parent
ESTADO = AQUI / "estado.json"
REGISTRO = AQUI / "registro.jsonl"


# ---------------------------------------------------------------- utilidades
def get(url, intentos=3):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "paper-desk/1.0"})
            with urllib.request.urlopen(req, timeout=10) as r:
                return json.loads(r.read())
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            if i == intentos - 1:
                raise
            time.sleep(1 + i)


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def hora():
    return datetime.now().strftime("%H:%M:%S")


def usd(v):
    return f"${v:,.2f}"


def iso_a_ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()


def cargar_estado(inicial):
    if ESTADO.exists():
        return json.loads(ESTADO.read_text())
    return {"inicial": inicial, "saldo": inicial, "abiertas": [], "cerradas": 0,
            "ganadas": 0, "pico": inicial, "peor_caida": 0.0, "dia": "", "pnl_dia": 0.0}


def guardar_estado(e):
    ESTADO.write_text(json.dumps(e, indent=2, ensure_ascii=False))


def anotar(evento):
    evento["hora"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with REGISTRO.open("a") as f:
        f.write(json.dumps(evento, ensure_ascii=False) + "\n")


# ---------------------------------------------------------------- los 8 bots
def escaner(activos, ventanas):
    """1. Escáner: encuentra los mercados Up/Down abiertos ahora mismo."""
    ahora = time.time()
    out = []
    for a in activos:
        for v in ventanas:
            seg = VENTANAS[v]
            inicio = int(ahora // seg * seg)
            slug = f"{a}-updown-{v}-{inicio}"
            try:
                ev = get(f"{GAMMA}/events?slug={slug}")
            except Exception:
                continue
            if not ev or not ev[0].get("markets"):
                continue
            m = ev[0]["markets"][0]
            if m.get("closed"):
                continue
            tokens = json.loads(m["clobTokenIds"])
            out.append({"slug": slug, "activo": a, "ventana": v, "titulo": m["question"],
                        "inicio": inicio, "fin": iso_a_ts(m["endDate"]),
                        "token_up": tokens[0], "token_down": tokens[1]})
    return out


def volatilidad(producto):
    """2. Volatilidad: desviación de los rendimientos de 1 minuto (última hora)."""
    velas = get(f"{COINBASE}/products/{producto}/candles?granularity=60")[:61]
    cierres = [v[4] for v in reversed(velas)]
    rets = [math.log(b / a) for a, b in zip(cierres, cierres[1:])]
    sigma_min = statistics.pstdev(rets)
    return sigma_min / math.sqrt(60), velas  # por raíz de segundo


def precio_inicio(velas, inicio):
    for t, lo, hi, op, cl, vol in velas:
        if t == inicio:
            return op
    return None


def pricer(spot, apertura, sigma_s, seg_restantes):
    """3. Pricer: P(precio final > precio de apertura) con un paseo aleatorio."""
    if seg_restantes <= 0:
        return 1.0 if spot > apertura else 0.0
    z = math.log(spot / apertura) / (sigma_s * math.sqrt(seg_restantes))
    return phi(z)


def libro(token):
    b = get(f"{CLOB}/book?token_id={token}")
    asks = sorted(((float(x["price"]), float(x["size"])) for x in b.get("asks", [])))
    bids = sorted(((float(x["price"]), float(x["size"])) for x in b.get("bids", [])), reverse=True)
    return asks, bids


def ranker(cand):
    """4. Ranker: valor esperado de comprar Up o Down al mejor precio de venta."""
    opciones = []
    for lado, p, asks in (("Up", cand["p"], cand["asks_up"]), ("Down", 1 - cand["p"], cand["asks_down"])):
        if not asks:
            continue
        precio = asks[0][0]
        opciones.append({**cand, "lado": lado, "prob": p, "precio": precio,
                         "ventaja": p - precio, "asks": asks})
    return sorted(opciones, key=lambda o: o["ventaja"], reverse=True)


def esceptico(op, cfg, estado):
    """5. Escéptico: busca cualquier razón para NO entrar."""
    if any(a["slug"] == op["slug"] for a in estado["abiertas"]):
        return "ya hay una posición en este mercado"
    if op["ventaja"] < cfg.ventaja_min:
        return f"ventaja {op['ventaja']*100:.1f} pts < mínimo {cfg.ventaja_min*100:.0f}"
    if op["restante"] < cfg.seg_min:
        return f"quedan {op['restante']:.0f}s: demasiado tarde"
    if op["transcurrido"] < cfg.seg_espera:
        return f"el mercado lleva {op['transcurrido']:.0f}s: aún no hay señal"
    if not 0.05 <= op["precio"] <= 0.95:
        return f"precio {op['precio']:.2f} demasiado extremo"
    if op["sigma_s"] * math.sqrt(60) > cfg.vol_max:
        return "volatilidad anormal"
    if op["spread"] > cfg.spread_max:
        return f"spread de {op['spread']*100:.0f}¢, demasiado ancho"
    return None


def riesgo(op, cfg, estado):
    """6. Riesgo: fracción de Kelly, con topes por operación y por día."""
    if estado["pnl_dia"] <= -cfg.stop_dia * estado["inicial"]:
        return 0.0, "límite de pérdida diaria alcanzado"
    kelly = op["ventaja"] / (1 - op["precio"])
    f = min(cfg.kelly * kelly, cfg.max_pct)
    monto = min(f * estado["saldo"], cfg.max_usd, estado["saldo"])
    if monto < 1:
        return 0.0, "apuesta menor de $1"
    return monto, None


def ejecutor(op, monto):
    """7. Ejecutor (simulado): recorre el libro real como si comprara."""
    acciones, gastado = 0.0, 0.0
    for precio, tam in op["asks"]:
        if precio > op["prob"]:  # no pagar más de lo que creemos que vale
            break
        tomar = min(tam, (monto - gastado) / precio)
        acciones += tomar
        gastado += tomar * precio
        if gastado >= monto - 1e-6:
            break
    if acciones <= 0:
        return None
    return {"acciones": acciones, "gastado": gastado, "precio_medio": gastado / acciones}


def registro_bot(texto):
    """8. Registro: imprime y guarda."""
    print(f"[{hora()}] {texto}")


# ---------------------------------------------------------------- liquidación
def liquidar(estado, cfg):
    quedan = []
    for pos in estado["abiertas"]:
        if time.time() < pos["fin"] + 20:
            quedan.append(pos)
            continue
        try:
            m = get(f"{GAMMA}/events?slug={pos['slug']}")[0]["markets"][0]
            precios = json.loads(m["outcomePrices"])
        except Exception:
            quedan.append(pos)
            continue
        if not m.get("closed") or sorted(precios) != ["0", "1"]:
            if time.time() > pos["fin"] + 1800:
                registro_bot(f"⚠ {pos['slug']} sin resolver tras 30 min; se sigue esperando")
            quedan.append(pos)
            continue
        gano = precios[0 if pos["lado"] == "Up" else 1] == "1"
        if gano:
            ganancia = pos["acciones"] - pos["gastado"]
            pnl = ganancia * (1 - cfg.comision)
        else:
            pnl = -pos["gastado"]
        estado["saldo"] += pos["gastado"] + pnl
        estado["pnl_dia"] += pnl
        estado["cerradas"] += 1
        estado["ganadas"] += int(gano)
        estado["pico"] = max(estado["pico"], estado["saldo"])
        estado["peor_caida"] = max(estado["peor_caida"], 1 - estado["saldo"] / estado["pico"])
        anotar({"tipo": "cierre", "slug": pos["slug"], "lado": pos["lado"], "gano": gano, "pnl": round(pnl, 2),
                "saldo": round(estado["saldo"], 2)})
        registro_bot(f"{'✅ GANÓ' if gano else '❌ PERDIÓ'} {pos['titulo']} ({pos['lado']}): "
                     f"{'+' if pnl >= 0 else ''}{usd(pnl)} → saldo {usd(estado['saldo'])}")
    estado["abiertas"] = quedan


# ---------------------------------------------------------------- jefe de mesa
def ciclo(cfg, estado):
    hoy = datetime.now().strftime("%Y-%m-%d")
    if estado["dia"] != hoy:
        estado["dia"], estado["pnl_dia"] = hoy, 0.0

    liquidar(estado, cfg)

    mercados = escaner(cfg.activos, cfg.ventanas)
    cache = {}
    candidatos = []
    for mk in mercados:
        prod = ACTIVOS[mk["activo"]]
        if prod not in cache:
            sigma_s, velas = volatilidad(prod)
            spot = float(get(f"{COINBASE}/products/{prod}/ticker")["price"])
            cache[prod] = (sigma_s, velas, spot)
        sigma_s, velas, spot = cache[prod]
        apertura = precio_inicio(velas, mk["inicio"])
        if apertura is None:
            continue
        restante = mk["fin"] - time.time()
        p = pricer(spot, apertura, sigma_s, restante)
        asks_up, bids_up = libro(mk["token_up"])
        asks_down, _ = libro(mk["token_down"])
        spread = (asks_up[0][0] - bids_up[0][0]) if asks_up and bids_up else 1.0
        candidatos += ranker({**mk, "p": p, "spot": spot, "apertura": apertura, "sigma_s": sigma_s,
                              "restante": restante, "transcurrido": time.time() - mk["inicio"],
                              "asks_up": asks_up, "asks_down": asks_down, "spread": spread})

    candidatos.sort(key=lambda o: o["ventaja"], reverse=True)
    vistos = set()
    for op in candidatos:
        if op["slug"] in vistos:
            continue
        vistos.add(op["slug"])
        etiqueta = f"{op['titulo']} | {op['lado']} a {op['precio']:.2f}, modelo {op['prob']*100:.0f}%"
        motivo = esceptico(op, cfg, estado)
        if motivo:
            if cfg.detalle:
                registro_bot(f"· {etiqueta} → Escéptico: {motivo}")
            continue
        monto, motivo = riesgo(op, cfg, estado)
        if motivo:
            registro_bot(f"· {etiqueta} → Riesgo: {motivo}")
            continue
        fill = ejecutor(op, monto)
        if not fill:
            registro_bot(f"· {etiqueta} → Ejecutor: no hay liquidez a buen precio")
            continue
        estado["saldo"] -= fill["gastado"]
        estado["abiertas"].append({"slug": op["slug"], "titulo": op["titulo"], "lado": op["lado"],
                                   "fin": op["fin"], **fill})
        anotar({"tipo": "compra", "slug": op["slug"], "lado": op["lado"], "prob": round(op["prob"], 4),
                "precio": round(fill["precio_medio"], 4), "gastado": round(fill["gastado"], 2),
                "acciones": round(fill["acciones"], 4), "spot": op["spot"], "apertura": op["apertura"]})
        registro_bot(f"🟢 COMPRA {etiqueta} | {usd(fill['gastado'])} "
                     f"({fill['acciones']:.1f} acciones a {fill['precio_medio']:.3f}) "
                     f"ventaja {op['ventaja']*100:.1f} pts")
    guardar_estado(estado)
    return len(mercados)


def resumen(estado):
    abiertas = sum(p["gastado"] for p in estado["abiertas"])
    total = estado["saldo"] + abiertas
    c = estado["cerradas"]
    print("\n──────── Resumen del escritorio (MODO PRÁCTICA) ────────")
    print(f"Saldo inicial:     {usd(estado['inicial'])}")
    print(f"Saldo disponible:  {usd(estado['saldo'])}   en juego: {usd(abiertas)}")
    print(f"Resultado:         {'+' if total >= estado['inicial'] else ''}{usd(total - estado['inicial'])} "
          f"({(total / estado['inicial'] - 1) * 100:+.1f}%)")
    print(f"Operaciones:       {c} cerradas, {len(estado['abiertas'])} abiertas")
    print(f"Aciertos:          {estado['ganadas'] / c * 100:.0f}%" if c else "Aciertos:          –")
    print(f"Peor caída:        {estado['peor_caida'] * 100:.1f}%")
    print("────────────────────────────────────────────────────────\n")


def main():
    ap = argparse.ArgumentParser(description="Escritorio de 8 bots en modo práctica (sin dinero real).")
    ap.add_argument("--saldo", type=float, default=250, help="saldo ficticio inicial (solo la primera vez)")
    ap.add_argument("--activos", default="btc", help="btc,eth,sol")
    ap.add_argument("--ventanas", default="5m,15m", help="5m,15m")
    ap.add_argument("--ventaja-min", type=float, default=0.05, help="ventaja mínima (0.05 = 5 pts)")
    ap.add_argument("--kelly", type=float, default=0.25, help="fracción de Kelly")
    ap.add_argument("--max-pct", type=float, default=0.05, help="máximo del saldo por operación")
    ap.add_argument("--max-usd", type=float, default=50, help="máximo en dólares por operación")
    ap.add_argument("--stop-dia", type=float, default=0.20, help="pérdida diaria máxima, fracción del saldo inicial")
    ap.add_argument("--comision", type=float, default=0.0, help="comisión sobre la ganancia (ajústala a la real)")
    ap.add_argument("--seg-espera", type=float, default=60, help="no entrar en el primer tramo del mercado")
    ap.add_argument("--seg-min", type=float, default=30, help="no entrar si quedan menos de estos segundos")
    ap.add_argument("--spread-max", type=float, default=0.04)
    ap.add_argument("--vol-max", type=float, default=0.01, help="volatilidad máxima por minuto")
    ap.add_argument("--cada", type=float, default=15, help="segundos entre ciclos")
    ap.add_argument("--minutos", type=float, default=0, help="duración; 0 = hasta Ctrl+C")
    ap.add_argument("--detalle", action="store_true", help="mostrar también los rechazos del Escéptico")
    ap.add_argument("--resumen", action="store_true", help="solo mostrar el resumen guardado")
    ap.add_argument("--reiniciar", action="store_true", help="borrar estado y registro y empezar de cero")
    cfg = ap.parse_args()
    cfg.activos = [a.strip() for a in cfg.activos.split(",") if a.strip() in ACTIVOS]
    cfg.ventanas = [v.strip() for v in cfg.ventanas.split(",") if v.strip() in VENTANAS]

    if cfg.reiniciar:
        ESTADO.unlink(missing_ok=True)
        REGISTRO.unlink(missing_ok=True)
    estado = cargar_estado(cfg.saldo)
    if cfg.resumen:
        resumen(estado)
        return

    print("Escritorio en MODO PRÁCTICA: precios reales, operaciones ficticias. Ctrl+C para parar.")
    print(f"Activos {cfg.activos}, ventanas {cfg.ventanas}, saldo {usd(estado['saldo'])}\n")
    fin = time.time() + cfg.minutos * 60 if cfg.minutos else float("inf")
    n = 0
    try:
        while time.time() < fin:
            try:
                k = ciclo(cfg, estado)
                n += 1
                if n % 20 == 0:
                    registro_bot(f"Jefe de mesa: {k} mercados vigilados, saldo {usd(estado['saldo'])}, "
                                 f"{len(estado['abiertas'])} posiciones abiertas")
            except Exception as ex:  # la red falla a veces; el escritorio sigue
                registro_bot(f"⚠ error de red o datos: {ex}")
            time.sleep(cfg.cada)
    except KeyboardInterrupt:
        pass
    guardar_estado(estado)
    resumen(estado)


if __name__ == "__main__":
    main()
