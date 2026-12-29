"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ArrowLeft, Check, Copy, Download, Fingerprint, KeyRound, Loader2, Wallet, X } from "lucide-react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useApp } from "../AppState";
import { Aurora } from "../Aurora";
import { Logo } from "../Logo";
import { LoginPreview } from "./LoginPreview";
import { discoverEvmWallets, post, signInEvm, type WalletOption } from "./wallets";
import { WALLET_LOGOS } from "./walletLogos.generated";

type Methods = { passkey: boolean; passphrase: boolean; wallet: boolean; solana: boolean; registration: boolean; gate: { symbol: string; min: string } | null };
type View = "main" | "phrase-new" | "phrase-login" | "wallet";

export function LoginModal() {
  const { loginOpen, openLogin, closeLogin, t } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [methods, setMethods] = useState<Methods | null>(null);
  const [view, setView] = useState<View>("main");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phrase, setPhrase] = useState("");
  const [newPhrase, setNewPhrase] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Open from ?login=... (redirects from protected pages), then clean the URL.
  useEffect(() => {
    const l = params.get("login");
    if (!l) return;
    openLogin();
    if (l === "error") setError(t(params.get("msg") || "Could not sign in."));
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
      const name = e instanceof Error ? e.name : "";
      if (key.startsWith("passkey")) setError(name === "NotAllowedError" || /cancel|abort|not allowed/i.test(msg) ? t("The passkey request was cancelled or timed out.") : t(msg));
      else setError(/reject|denied|cancel/i.test(msg) ? t("You cancelled the request in your wallet.") : t(msg));
    } finally {
      setBusy(null);
    }
  }

  async function passkeyLogin() {
    const options = await post<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/api/auth/passkey/login/options", {});
    const response = await startAuthentication({ optionsJSON: options });
    await post("/api/auth/passkey/login/verify", response);
    done();
  }
  async function passkeyRegister() {
    const options = await post<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/api/auth/passkey/register/options", {});
    const response = await startRegistration({ optionsJSON: options });
    await post("/api/auth/passkey/register/verify", response);
    done();
  }
  function downloadPhrase(p: string) {
    const text = `Forgotn secret phrase\n\n${p}\n\nThis is the only key to your Forgotn account. Keep this file private.\nSign in at ${location.origin} > Sign in > Sign in with my secret phrase.\nIt is not a wallet seed: do not use it to hold crypto.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "forgotn-secret-phrase.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

          {view !== "main" && !newPhrase && (
            <button onClick={() => { setView("main"); setError(null); }} className="mb-5 inline-flex w-fit items-center gap-1.5 text-[13px] text-neutral-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> {t("Back")}
            </button>
          )}

          {view === "main" && (
            <>
              <h2 id="login-title" className="text-[27px] font-semibold tracking-[-0.03em] text-white">{t("Private AI with no memory")}</h2>
              <p className="mt-2 text-[15px] text-neutral-300">{t("Sign in or create an account")}</p>

              <div className="mt-7 space-y-3">
                {m && !m.wallet && !m.passkey && !m.passphrase && <p className="text-center text-[12.5px] text-neutral-400">{t("No sign-in method is enabled on this server.")}</p>}
                {m?.passkey && (
                  <>
                    <button
                      onClick={() => run("passkey-login", passkeyLogin)}
                      disabled={!!busy}
                      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-white text-[14px] font-medium text-black transition hover:bg-neutral-200 disabled:opacity-60"
                    >
                      {busy === "passkey-login" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />} {t("Sign in with a passkey")}
                    </button>
                    {m.registration && (
                      <button
                        onClick={() => run("passkey-new", passkeyRegister)}
                        disabled={!!busy}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1f1f1f] text-[14px] font-medium text-white transition hover:bg-[#2a2a2a] disabled:opacity-60"
                      >
                        {busy === "passkey-new" && <Loader2 className="h-4 w-4 animate-spin" />} {t("Create an account with a passkey")}
                      </button>
                    )}
                    <p className="text-[11.5px] leading-relaxed text-neutral-500">{t("A passkey is saved on this computer, your phone or your password manager. You sign in with your fingerprint, face or PIN. No email, no password.")}</p>
                  </>
                )}

                {(m?.wallet || m?.passphrase) && m?.passkey && <div className="flex items-center gap-3 py-1 text-[12px] text-neutral-500"><span className="h-px flex-1 bg-white/[0.06]" />{t("or")}<span className="h-px flex-1 bg-white/[0.06]" /></div>}

                <div className="space-y-2">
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
              </div>
            </>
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
              <div className="mt-2.5 flex items-center gap-4">
                <button
                  onClick={async () => { await navigator.clipboard.writeText(newPhrase); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                  className="inline-flex items-center gap-1.5 text-[12.5px] text-neutral-400 hover:text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? t("Copied") : t("Copy phrase")}
                </button>
                <button onClick={() => downloadPhrase(newPhrase)} className="inline-flex items-center gap-1.5 text-[12.5px] text-neutral-400 hover:text-white">
                  <Download className="h-3.5 w-3.5" /> {t("Download as a file")}
                </button>
              </div>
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
