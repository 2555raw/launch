"use client";

import { useState } from "react";
import { short } from "@/lib/format";

export default function CopyChip({ value, full = false }: { value: string; full?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy-btn mono"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      title="Copy"
    >
      {done ? "Copied" : full ? value : short(value)}
    </button>
  );
}
