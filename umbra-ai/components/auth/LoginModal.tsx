"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Copy, KeyRound, Loader2, Wallet, X } from "lucide-react";
import { useApp } from "../AppState";
import { Aurora } from "../Aurora";
import { Logo } from "../Logo";
import { LoginPreview } from "./LoginPreview";
import { discoverEvmWallets, post, signInEvm, type WalletOption } from "./wallets";
import { WALLET_LOGOS } from "./walletLogos.generated";

type Methods = { google: boolean; email: boolean; passphrase: boolean; wallet: boolean; solana: boolean; registration: boolean; gate: { symbol: string; min: string } | null };
type View = "main" | "phrase-new" | "phrase-login" | "wallet" | "email-sent";

export function LoginModal() {
  const { loginOpen, openLogin, closeLogin, t } = useApp();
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
  const dialogRef = useRef<HTMLDivElement>(null);

  // Open from ?login=... (redirects from protected pages or Google errors), then clean the URL.
  useEffect(() => {
    const l = params.get("login");
    if (!l) return;
    openLogin();
    if (l === "error") setError(t(params.get("msg") || "Could not sign in."));
    if (l === "google-off") setError(t("Google sign-in is not configured on this server."));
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
      setError(/reject|denied|cancel/i.test(msg) ? t("You cancelled the request in your wallet.") : t(msg));
    } finally {
      setBusy(null);
    }
  }

  function openWallets() {
    setView("wallet");
    setError(null);
    setWallets(null);
    discoverEvmWallets().then(setWallets);
  }

  if (!loginOpen) return null;

  const m = methods;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#06070a] animate-fadeUp">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="login-title" className="relative grid min-h-full lg:grid-cols-2">
        <div className="relative px-6 pb-10 pt-6 sm:px-8">
          <a href="/" className="text-[16px] text-white" aria-label={t("Forgotn, home")}><Logo /></a>
        <div className="relative mx-auto flex w-full max-w-[480px] flex-col pt-[12vh] lg:pt-[18vh]">
          <button onClick={close} aria-label={t("Close")} className="absolute right-0 top-[calc(12vh-6px)] rounded-full p-1.5 text-neutral-500 transition hover:bg-white/5 hover:text-white lg:top-[calc(18vh-6px)]">
            <X className="h-4 w-4" />
          </button>

          {view !== "main" && view !== "email-sent" && !newPhrase && (
            <button onClick={() => { setView("main"); setError(null); }} className="mb-5 inline-flex w-fit items-center gap-1.5 text-[13px] text-neutral-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> {t("Back")}
            </button>
          )}

          {view === "main" && (
            <>
              <h2 id="login-title" className="text-[27px] font-semibold tracking-[-0.03em] text-white">{t("Private AI with no memory")}</h2>
              <p className="mt-2 text-[15px] text-neutral-300">{t("Sign in or create an account")}</p>

              <div className="mt-7 space-y-3">
                {m && !m.wallet && !m.google && !m.email && !m.passphrase && <p className="text-center text-[12.5px] text-neutral-400">{t("No sign-in method is enabled on this server.")}</p>}
                <a
                  href={m?.google ? "/api/auth/google/start" : undefined}
                  aria-disabled={!m?.google}
                  onClick={(e) => { if (!m?.google) e.preventDefault(); else setBusy("google"); }}
                  className={`flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-white text-[14px] font-medium text-black transition ${m?.google ? "hover:bg-neutral-200" : "cursor-not-allowed opacity-40"}`}
                >
                  {busy === "google" ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleG />} {t("Continue with Google")}
                </a>
                <div className="flex items-center gap-3 py-1 text-[12px] text-neutral-500"><span className="h-px flex-1 bg-white/[0.06]" />{t("or")}<span className="h-px flex-1 bg-white/[0.06]" /></div>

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
                    type="email" required autoComplete="email" placeholder={t("Email address")} value={email} onChange={(e) => setEmail(e.target.value)} disabled={!m?.email}
                    className="h-11 w-full rounded-[10px] border border-white/[0.09] bg-transparent px-3.5 text-[14px] text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none disabled:opacity-40"
                  />
                  <button type="submit" disabled={!m?.email || busy === "email"} className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1f1f1f] text-[14px] font-medium text-white transition hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40">
                    {busy === "email" && <Loader2 className="h-4 w-4 animate-spin" />} {t("Continue with email")}
                  </button>
                </form>

                {(m?.passphrase || m?.wallet) && <button onClick={() => setMore((v) => !v)} aria-expanded={more} className="mx-auto flex items-center gap-1 pt-1 text-[13px] text-neutral-400 hover:text-white">
                  {t("More ways to sign in")} <ChevronDown className={`h-3.5 w-3.5 transition ${more ? "rotate-180" : ""}`} />
                </button>}

                {(more || (m?.wallet && !m.google && !m.email && !m.passphrase)) && (
                  <div className="space-y-2 animate-fadeUp">
                    {m?.wallet && (
                      <MoreBtn icon={<Wallet className="h-4 w-4" />} onClick={openWallets}>
                        {t("Use a wallet")}
                      </MoreBtn>
                    )}
                    {m?.gate && <p className="text-[11.5px] text-neutral-400">{t("Access needs at least {min} {symbol} on Robinhood Chain.", { min: m.gate.min, symbol: m.gate.symbol })}</p>}
                    {m?.passphrase && (
                      <>
                        <MoreBtn icon={<KeyRound className="h-4 w-4" />} onClick={() => { setView("phrase-login"); setError(null); }}>{t("Sign in with my secret phrase")}</MoreBtn>
                        {m.registration && (
                          <MoreBtn
                            icon={busy === "phrase-new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                            onClick={() => run("phrase-new", async () => {
                              const r = await post<{ phrase: string }>("/api/auth/passphrase/new", {});
                              setNewPhrase(r.phrase);
                              setView("phrase-new");
                            })}
                          >
                            {t("Create an anonymous account with a phrase")}
                          </MoreBtn>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {view === "email-sent" && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{t("Check your email")}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{t("If the address is right, we sent you a sign-in link. It expires in 15 minutes and works once. We do not store your email.")}</p>
              <button onClick={() => setView("main")} className="mt-6 text-[13px] text-neutral-400 underline underline-offset-2 hover:text-white">{t("Use another method")}</button>
            </div>
          )}

          {view === "phrase-login" && (
            <form onSubmit={(e) => { e.preventDefault(); run("phrase-login", async () => { await post("/api/auth/passphrase/login", { phrase }); done(); }); }}>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{t("Sign in with your phrase")}</h2>
              <p className="mt-1 text-[14px] text-neutral-400">{t("Type the 12 words separated by spaces.")}</p>
              <textarea
                value={phrase} onChange={(e) => setPhrase(e.target.value)} rows={4} autoFocus spellCheck={false} autoComplete="off" autoCapitalize="none"
                placeholder={t("word word word …")}
                className="mt-5 w-full resize-none rounded-[10px] border border-white/[0.09] bg-transparent p-3.5 font-mono text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/25 focus:outline-none"
              />
              <button type="submit" disabled={busy === "phrase-login" || phrase.trim().split(/\s+/).length < 12} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-white text-[14px] font-medium text-black transition hover:bg-neutral-200 disabled:opacity-40">
                {busy === "phrase-login" && <Loader2 className="h-4 w-4 animate-spin" />} {t("Sign in")}
              </button>
            </form>
          )}

          {view === "phrase-new" && newPhrase && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{t("Your secret phrase")}</h2>
              <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-400">{t("It is your only key: there is no email or password. Save it now; we cannot show it again or recover it.")}</p>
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
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? t("Copied") : t("Copy phrase")}
              </button>
              <p className="mt-3 text-[11.5px] leading-relaxed text-neutral-500">{t("It uses words from the BIP-39 list only for readability. It is not a wallet seed: do not use it to hold crypto.")}</p>
              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[13px] text-neutral-300">
                <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-white" /> {t("I have saved it somewhere safe")}
              </label>
              <button onClick={done} disabled={!saved} className="mt-4 flex h-11 w-full items-center justify-center rounded-[10px] bg-white text-[14px] font-medium text-black transition hover:bg-neutral-200 disabled:opacity-40">
                {t("Go to chat")}
              </button>
            </div>
          )}

          {view === "wallet" && (
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{t("Connect wallet")}</h2>
              <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-400">{t("Your wallet switches to Robinhood Chain and you sign a text message to prove the address is yours. It is not a transaction: it moves no funds and costs no gas.")}</p>
              <div className="mt-5 space-y-2">
                {wallets === null && <div className="flex items-center gap-2 text-[13px] text-neutral-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Looking for wallets…")}</div>}
                {wallets !== null && (() => {
                  const known = new Set<string>(KNOWN_WALLETS.flatMap((k) => [...k.rdns]));
                  const others = wallets.filter((w) => !known.has(w.id));
                  return (
                    <>
                      {KNOWN_WALLETS.map((k) => {
                        const w = wallets.find((x) => (k.rdns as readonly string[]).includes(x.id));
                        const logo = <span className="block h-6 w-6 overflow-hidden rounded-[7px]" dangerouslySetInnerHTML={{ __html: WALLET_LOGOS[k.logo] }} />;
                        return w ? (
                          <WalletRow key={k.logo} logo={logo} name={k.name} onClick={() => run(`evm:${w.id}`, async () => { await signInEvm(w.provider); done(); })}>
                            {busy === `evm:${w.id}` ? <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("Waiting for the signature…")}</span> : <span className="text-emerald-400">{t("Detected")}</span>}
                          </WalletRow>
                        ) : (
                          <WalletRow key={k.logo} logo={logo} name={k.name} href={k.install}>
                            {t("Install")} ↗
                          </WalletRow>
                        );
                      })}
                      {others.map((w) => (
                        <WalletRow key={w.id} logo={w.icon ? <img src={w.icon} alt="" className="h-6 w-6 rounded-[7px]" /> : <Wallet className="h-5 w-5" />} name={w.name} onClick={() => run(`evm:${w.id}`, async () => { await signInEvm(w.provider); done(); })}>
                          {busy === `evm:${w.id}` ? t("Waiting for the signature…") : <span className="text-emerald-400">{t("Detected")}</span>}
                        </WalletRow>
                      ))}
                      <p className="pt-1 text-[11.5px] leading-relaxed text-neutral-500">{t("No wallet yet? Install one, then open this window again.")}</p>
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-[12.5px] text-red-300">{error}</p>}

          <p className="pt-7 text-[12px] text-neutral-400">
            {t("By continuing you accept the")} <a href="/terms" className="text-neutral-300 hover:text-white">{t("Terms")}</a> {t("and the")} <a href="/privacy" className="text-neutral-300 hover:text-white">{t("Privacy Policy")}</a>.
          </p>
        </div>
        </div>

        <div className="relative m-4 hidden overflow-hidden rounded-[20px] bg-[#05070a] lg:block">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(120%_90%_at_0%_100%,#3771c7_0%,#133d7d_35%,transparent_70%),radial-gradient(60%_50%_at_100%_0%,#19478d_0%,transparent_70%),radial-gradient(80%_60%_at_20%_0%,#0e2e5e_0%,transparent_70%)]" />
          <Aurora variant="card" className="opacity-60" />
          <LoginPreview />
        </div>
      </div>
    </div>
  );
}

export const KNOWN_WALLETS = [
  { logo: "metamask", name: "MetaMask", rdns: ["io.metamask", "io.metamask.flask"], install: "https://metamask.io/download" },
  { logo: "phantom", name: "Phantom", rdns: ["app.phantom"], install: "https://phantom.com/download" },
  { logo: "coinbase", name: "Coinbase Wallet", rdns: ["com.coinbase.wallet"], install: "https://www.coinbase.com/wallet/downloads" },
  { logo: "rabby", name: "Rabby", rdns: ["io.rabby"], install: "https://rabby.io" },
] as const;

function WalletRow({ logo, name, children, onClick, href }: { logo: React.ReactNode; name: string; children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "flex h-12 w-full items-center gap-3 rounded-[10px] bg-[#262626] px-3.5 text-left text-[14px] font-semibold text-white transition hover:bg-[#303030]";
  const body = (
    <>
      {logo}
      <span className="flex-1">{name}</span>
      <span className="text-[11.5px] font-normal text-neutral-400">{children}</span>
    </>
  );
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a> : <button onClick={onClick} className={cls}>{body}</button>;
}

function MoreBtn({ icon, children, onClick }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-[#262626] px-3.5 text-[14px] font-semibold text-white transition hover:bg-[#303030]">
      <span className="text-neutral-200">{icon}</span>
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
