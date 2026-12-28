"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/Logo";

/** The link in the email opens this page; signing in needs a click (a POST), so link scanners cannot use up the link. */
export function ConfirmEmail() {
  const token = useSearchParams().get("token") || "";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    const r = await fetch("/api/auth/email/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) router.replace("/chat");
    else {
      setError(j.error || "No se pudo entrar");
      setBusy(false);
    }
  }
  return (
    <div className="w-full max-w-[380px] text-center">
      <Logo className="text-[20px]" />
      <h1 className="mt-8 text-[24px] font-semibold tracking-[-0.02em]">Confirmar acceso</h1>
      <p className="mt-2 text-[14px] text-neutral-400">Pulsa para entrar en tu cuenta. El enlace solo sirve una vez.</p>
      <button onClick={go} disabled={!token || busy} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-white text-[14px] font-medium text-black hover:bg-neutral-200 disabled:opacity-40">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Entrar
      </button>
      {error && <p className="mt-4 text-[13px] text-red-300">{error}</p>}
    </div>
  );
}
