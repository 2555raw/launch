export default function Backtesting() {
  return (
    <div className="panel mx-auto max-w-3xl p-6 text-sm">
      <h1 className="font-pixel text-3xl">Backtesting</h1>
      <p className="mt-2 rounded-lg bg-amber/10 p-3 text-amber">No construido todavía: es la fase 9. Esta sección no ejecuta nada hasta entonces.</p>
      <p className="mt-3">Cuando esté listo, ATLAS probará las reglas de BARK sobre el histórico de BTC con las mismas comisiones, deslizamiento y funding del paper trading, y mostrará:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Win rate, profit factor, drawdown máximo y beneficio neto</li>
        <li>Número de operaciones y ratio riesgo/beneficio medio</li>
        <li>Rendimiento por temporalidad y LONG frente a SHORT</li>
        <li>Precisión de las señales reales de BARK frente a lo que hizo el precio</li>
      </ul>
    </div>
  );
}
