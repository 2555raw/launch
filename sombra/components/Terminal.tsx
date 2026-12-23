"use client";

import { useEffect, useState } from "react";
import { ZEC_MINT } from "@/lib/config";

declare global {
  interface Window {
    Jupiter?: { init: (o: Record<string, unknown>) => void; close?: () => void };
  }
}

// Jupiter's swap widget is the only third-party code in the app, so it loads only after
// the user asks for it here.
export default function Terminal({ mint }: { mint?: string }) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!on) return;
    const init = () => {
      window.Jupiter?.init({
        displayMode: "integrated",
        integratedTargetId: "jupiter-terminal",
        formProps: { initialInputMint: ZEC_MINT, ...(mint ? { initialOutputMint: mint } : {}) },
        branding: { name: "Terminal" },
      });
      setReady(true);
    };
    if (window.Jupiter) return init();
    const s = document.createElement("script");
    s.src = "https://plugin.jup.ag/plugin-v1.js";
    s.async = true;
    s.onload = init;
    document.body.appendChild(s);
  }, [on, mint]);

  if (!on) {
    return (
      <div className="panel" style={{ maxWidth: 640 }}>
        <h2>Load Jupiter</h2>
        <p className="muted">
          The Terminal is Jupiter's own swap widget. It loads code from jup.ag, which then sees your IP, and it signs with Phantom or Solflare, not the burner.
          To trade a graduated coin from the burner, import the burner's key into Phantom first.
        </p>
        <button type="button" className="btn btn-fire" onClick={() => setOn(true)}>Load the Terminal</button>
      </div>
    );
  }
  return (
    <div className="panel" style={{ maxWidth: 520, minHeight: 560 }}>
      {!ready && <div className="skeleton" style={{ height: 520 }} />}
      <div id="jupiter-terminal" />
    </div>
  );
}
