"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Copy, KeyRound, Loader2, Wallet, X } from "lucide-react";
import { useApp } from "../AppState";
import { Aurora } from "../Aurora";
import { LoginPreview } from "./LoginPreview";
import { BrandIcon } from "../BrandIcon";
import { discoverEvmWallets, findSolana, post, signInEvm, signInSolana, type WalletOption } from "./wallets";

type Methods = { google: boolean; email: boolean; passphrase: boolean; wallet: boolean; registration: boolean };
type View = "main" | "phrase-new" | "phrase-login" | "wallet" | "email-sent";

export function LoginModal() {
  const { loginOpen, openLogin, closeLogin } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [methods, setMethods] = useState<Methods | null>(null);
  const [view, setView] = useState<View>("main");
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [phrase, setPhrase] = useState("");
  const [newPhrase, setNewPhrase] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const [hasSolana, setHasSolana] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Open from ?login=... (redirects from protected pages or Google errors), then clean the URL.
  useEffect(() => {
    const l = params.get("login");
    if (!l) return;
    openLogin();
    if (l === "error") setError(params.get("msg") || "No se pudo iniciar sesión.");
    if (l === "google-off") setError("El acceso con Google no está configurado en este servidor.");
    router.replace(pathname, { scroll: false });
  }, [params, openLogin, router, pathname]);

  useEffect(() => {
    if (!loginOpen) return;
    fetch("/api/auth/methods").then((r) => r.json()).then(setMethods).catch(() => setMethods(null));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !newPhrase && close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("button,input")?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginOpen]);

  function reset() {
    setView("main");
    setBusy(null);
    setError(null);
    setPhrase("");
    setNewPhrase(null);
    setSaved(false);
    setMore(false);
  }
  function close() {
    closeLogin();
    setTimeout(reset, 200);
  }
  function done() {
    closeLogin();
    reset();
    router.push("/chat");
    router.refresh();
  }
  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/reject|denied|cancel/i.test(msg) ? "Has cancelado la firma en la wallet." : msg);
    } finally {
      setBusy(null);
    }
  }

  if (!loginOpen) return null;

  const m = methods;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm animate-fadeUp" onMouseDown={(e) => e.target === e.currentTarget && !newPhrase && close()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="login-title" className="relative grid w-full max-w-[960px] overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#050505] shadow-2xl md:grid-cols-[400px_1fr]">
        <div className="relative flex min-h-[520px] flex-col px-8 pb-7 pt-9 sm:px-10">
          <button onClick={close} aria-label="Cerrar" className="absolute right-4 top-4 rounded-full p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>

          {view !== "main" && view !== "email-sent" && !newPhrase && (
            <button onClick={() => { setView("main"); setError(null); }} className="mb-5 inline-flex w-fit items-center gap-1.5 text-[13px] text-neutral-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> Volver
            </button>
          )}

          {view === "main" && (
            <>
              <h2 id="login-title" className="text-[22px] font-semibold tracking-[-0.02em] text-white">IA privada y sin memoria</h2>
              <p className="mt-1 text-[14px] text-neutral-400">Inicia sesión o crea una cuenta</p>

              <div className="mt-7 space-y-3">
                <a
                  href={m?.google ? "/api/auth/google/start" : undefined}
                  aria-disabled={!m?.google}
                  onClick={(e) => { if (!m?.google) e.preventDefault(); else setBusy("google"); }}
                  className={`flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-white text-[14px] font-medium text-black transition ${m?.google ? "hover:bg-neutral-200" : "cursor-not-allowed opacity-40"}`}
                >
                  {busy === "google" ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleG />} Continuar con Google
                </a>
                {m && !m.google && <p className="text-center text-[11.5px] text-neutral-500">Google no está configurado en este servidor (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).</p>}

                <div className="flex items-center gap-3 py-1 text-[12px] text-neutral-500"><span className="h-px flex-1 bg-white/[0.06]" />o<span className="h-px flex-1 bg-white/[0.06]" /></div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run("email", async () => {
                      await post("/api/auth/email/start", { email });
                      setView("email-sent");
                    });
                  }}
                  className="space-y-3"
                >
                  <input
                    type="email" required autoComplete="email" placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!m?.email}
                    className="h-11 w-full rounded-[10px] border border-white/[0.09] bg-transparent px-3.5 text-[14px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none disabled:opacity-40"
                  />
                  <button type="submit" disabled={!m?.email || busy === "email"} className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1f1f1f] text-[14px] font-medium text-white transition hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40">
                    {busy === "email" && <Loader2 className="h-4 w-4 animate-spin" />} Continuar con email
                  </button>
                  {m && !m.email && <p className="text-center text-[11.5px] text-neutral-500">El email no está configurado aquí (faltan SMTP_URL y SMTP_FROM).</p>}
                </form>

                <button onClick={() => setMore((v) => !v)} aria-expanded={more} className="mx-auto flex items-center gap-1 pt-1 text-[13px] text-neutral-400 hover:text-white">
                  Más formas de entrar <ChevronDown className={`h-3.5 w-3.5 transition ${more ? "rotate-180" : ""}`} />
                </button>

                {more && (
                  <div className="space-y-2 animate-fadeUp">
                    {m?.passphrase && (
                      <>
                        <MoreBtn icon={<KeyRound className="h-4 w-4" />} onClick={() => { setView("phrase-login"); setError(null); }}>Entrar con mi frase secreta</MoreBtn>
                        {m.registration && (
                          <MoreBtn
                            icon={busy === "phrase-new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                            onClick={() => run("phrase-new", async () => {
                              const r = await post<{ phrase: string }>("/api/auth/passphrase/new", {});
                              setNewPhrase(r.phrase);
                              setView("phrase-new");
                            })}
                          >
                            Crear cuenta anónima con frase
                          </MoreBtn>
                        )}
                      </>
                    )}
                    {m?.wallet && (
                      <MoreBtn
                        icon={<Wallet className="h-4 w-4" />}
                        onClick={() => {
                          setView("wallet");
                          setError(null);
                          setWallets(null);
                          setHasSolana(Boolean(findSolana()));
                          discoverEvmWallets().then(setWallets);
                        }}
                      >
                        Conectar wallet
                        <span className="ml-auto flex items-center gap-1.5 text-neutral-400"><BrandIcon brand="ethereum" className="h-3.5 w-3.5" /><BrandIcon brand="solana" className="h-3.5 w-3.5" color /></span>
                      </MoreBtn>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {view === "email-sent" && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">Revisa tu correo</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">Si la dirección es correcta, te hemos enviado un enlace para entrar. Caduca en 15 minutos y solo sirve una vez. No guardamos tu email.</p>
              <button onClick={() => setView("main")} className="mt-6 text-[13px] text-neutral-400 underline underline-offset-2 hover:text-white">Usar otro método</button>
            </div>
          )}

          {view === "phrase-login" && (
            <form onSubmit={(e) => { e.preventDefault(); run("phrase-login", async () => { await post("/api/auth/passphrase/login", { phrase }); done(); }); }}>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">Entrar con tu frase</h2>
              <p className="mt-1 text-[14px] text-neutral-400">Escribe las 12 palabras separadas por espacios.</p>
              <textarea
                value={phrase} onChange={(e) => setPhrase(e.target.value)} rows={4} autoFocus spellCheck={false} autoComplete="off" autoCapitalize="none"
                placeholder="palabra palabra palabra …"
                className="mt-5 w-full resize-none rounded-[10px] border border-white/[0.09] bg-transparent p-3.5 font-mono text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
              />
              <button type="submit" disabled={busy === "phrase-login" || phrase.trim().split(/\s+/).length < 12} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-white text-[14px] font-medium text-black transition hover:bg-neutral-200 disabled:opacity-40">
                {busy === "phrase-login" && <Loader2 className="h-4 w-4 animate-spin" />} Entrar
              </button>
            </form>
          )}

          {view === "phrase-new" && newPhrase && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">Tu frase secreta</h2>
              <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-400">Es tu única llave: no hay email ni contraseña. Guárdala ahora; no la podremos mostrar otra vez ni recuperarla.</p>
              <ol className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                {newPhrase.split(" ").map((w, i) => (
                  <li key={i} className="flex items-baseline gap-1.5 rounded-md px-1.5 py-1 font-mono text-[13px] text-white">
                    <span className="w-4 text-right text-[10.5px] text-neutral-500">{i + 1}</span>{w}
                  </li>
                ))}
              </ol>
              <button
                onClick={async () => { await navigator.clipboard.writeText(newPhrase); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] text-neutral-400 hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copiada" : "Copiar frase"}
              </button>
              <p className="mt-3 text-[11.5px] leading-relaxed text-neutral-500">Usa palabras de la lista BIP-39 solo por legibilidad. No es la semilla de una wallet: no la uses para guardar criptomonedas.</p>
              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[13px] text-neutral-300">
                <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-white" /> La he guardado en un lugar seguro
              </label>
              <button onClick={done} disabled={!saved} className="mt-4 flex h-11 w-full items-center justify-center rounded-[10px] bg-white text-[14px] font-medium text-black transition hover:bg-neutral-200 disabled:opacity-40">
                Ir al chat
              </button>
            </div>
          )}

          {view === "wallet" && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">Conectar wallet</h2>
              <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-400">Firmarás un mensaje de texto para demostrar que la dirección es tuya. No es una transacción: no mueve fondos ni cuesta gas.</p>
              <div className="mt-5 space-y-2">
                {wallets === null && <div className="flex items-center gap-2 text-[13px] text-neutral-500"><Loader2 className="h-4 w-4 animate-spin" /> Buscando wallets…</div>}
                {wallets?.map((w) => (
                  <MoreBtn key={w.id} icon={w.icon ? <img src={w.icon} alt="" className="h-4 w-4 rounded" /> : <Wallet className="h-4 w-4" />} onClick={() => run(`evm:${w.id}`, async () => { await signInEvm(w.provider); done(); })}>
                    {busy === `evm:${w.id}` ? "Esperando la firma…" : `${w.name}`} <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-neutral-500"><BrandIcon brand="ethereum" className="h-3 w-3" /> Ethereum / EVM</span>
                  </MoreBtn>
                ))}
                {hasSolana && (
                  <MoreBtn icon={<BrandIcon brand="solana" className="h-4 w-4" color />} onClick={() => run("sol", async () => { await signInSolana(findSolana()!); done(); })}>
                    {busy === "sol" ? "Esperando la firma…" : "Wallet de Solana"} <span className="ml-auto text-[11px] text-neutral-500">Phantom, Solflare…</span>
                  </MoreBtn>
                )}
                {wallets !== null && !wallets.length && !hasSolana && (
                  <p className="rounded-xl border border-white/[0.08] p-3.5 text-[13px] leading-relaxed text-neutral-400">
                    No se detecta ninguna wallet en este navegador. Instala una extensión como MetaMask, Rabby, Coinbase Wallet o Phantom y vuelve a abrir esta ventana.
                  </p>
                )}
              </div>
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-[12.5px] text-red-300">{error}</p>}

          <p className="mt-auto pt-8 text-center text-[11.5px] text-neutral-500">
            Al continuar aceptas los <a href="/terms" className="text-neutral-300 hover:text-white">Términos</a> y la <a href="/privacy" className="text-neutral-300 hover:text-white">Política de privacidad</a>.
          </p>
        </div>

        <div className="relative hidden overflow-hidden md:block">
          <Aurora variant="card" />
          <LoginPreview />
        </div>
      </div>
    </div>
  );
}

function MoreBtn({ icon, children, onClick }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 w-full items-center gap-2.5 rounded-[10px] border border-white/[0.09] px-3.5 text-left text-[13.5px] text-white transition hover:bg-white/[0.04]">
      <span className="text-neutral-400">{icon}</span>
      {children}
    </button>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1C3.4 21.4 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5h-4C.5 8.1 0 10 0 12s.5 3.9 1.4 5.5l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3.1c.9-2.8 3.5-4.8 6.6-4.8z" />
    </svg>
  );
}
