"use client";

import { useState } from "react";

// Images go through /api/img so the browser never contacts the image's host.
export const proxied = (src: string) => (src ? `/api/img?u=${encodeURIComponent(src)}` : "");

export default function CoinImg({ src, symbol, size = "" }: { src: string; symbol: string; size?: "" | "lg" }) {
  const [broken, setBroken] = useState(!src);
  if (broken) {
    return <div className={`coin-img coin-fallback ${size}`} aria-hidden>{symbol.slice(0, 1).toUpperCase() || "?"}</div>;
  }
  return <img className={`coin-img ${size}`} src={proxied(src)} alt="" loading="lazy" onError={() => setBroken(true)} />;
}
