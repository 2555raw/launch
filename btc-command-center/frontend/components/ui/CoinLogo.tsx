// Logos oficiales de cada cripto (SVG de @web3icons/core, licencia MIT) servidos desde /public/coins.
// Si una moneda no tiene logo, se muestra su inicial sobre su color.
const LOGOS = new Set(["BTC", "ETH", "SOL", "HYPE", "XRP", "BNB", "DOGE", "SUI", "ADA", "LINK", "AVAX", "TRX", "LTC", "DOT", "NEAR"]);

export function CoinLogo({ s, size = 16, color = "#777" }: { s: string; size?: number; color?: string }) {
  if (LOGOS.has(s)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/coins/${s.toLowerCase()}.svg`} alt="" width={size} height={size} aria-hidden
      className="shrink-0 rounded-full" style={{ width: size, height: size }} />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white" aria-hidden
      style={{ width: size, height: size, background: color, fontSize: size * 0.45 }}>{s[0]}</span>
  );
}
