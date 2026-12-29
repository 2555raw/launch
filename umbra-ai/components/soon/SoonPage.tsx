import { AuroraCurtains } from "@/components/AuroraCurtains";
import { LogoMark } from "@/components/Logo";
import { LangSwitch } from "@/components/LangSwitch";
import { SoonWallet } from "./SoonWallet";
import { config } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

const XIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

/** Deterministic star field, so server and client render the same thing. */
function Stars() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 220 }, () => ({ x: rnd() * 100, y: rnd() * 100, r: rnd() < 0.9 ? 0.6 + rnd() * 0.5 : 1.2 + rnd() * 0.6, o: 0.15 + rnd() * 0.55 }));
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {stars.map((s, i) => (
        <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#dbe7ff" opacity={s.o} />
      ))}
    </svg>
  );
}

/** Launch page shown while the app is closed: the AI pitch, "coming soon", X, language and wallet connect. */
export async function SoonPage() {
  const t = await getT();
  return (
    <main className="relative flex min-h-[100svh] flex-col overflow-hidden bg-black text-white">
      <Stars />
      {/* Aurora band across the top, tilted like a real arc */}
      <div className="pointer-events-none absolute -left-[10%] -top-[8%] h-[78%] w-[120%] origin-left rotate-[4deg] [mask-image:linear-gradient(180deg,#000_0%,#000_45%,transparent_90%)]">
        <AuroraCurtains className="[filter:blur(16px)_saturate(1.2)]" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-[#03060f] to-transparent" />

      <header className="relative z-10 mx-auto flex h-[72px] w-full max-w-[1120px] items-center justify-between px-5 sm:px-8">
        <span className="inline-flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em]">
          <LogoMark className="h-[22px] w-[22px]" /> Forgotn
        </span>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href={config.social.x} target="_blank" rel="noopener noreferrer" aria-label="X" className="hidden h-9 w-9 sm:grid place-items-center rounded-full text-neutral-300 transition hover:bg-white/[0.06] hover:text-white">
            <XIcon className="h-[14px] w-[14px]" />
          </a>
          <LangSwitch className="text-[13.5px] text-neutral-300 hover:bg-white/[0.06] hover:text-white" />
          <SoonWallet />
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-[880px] flex-1 flex-col items-center justify-center px-5 pb-24 pt-10 text-center">
        <img src="/brand/f-crystal.png" alt="" width={368} height={318} className="h-[78px] w-auto drop-shadow-[0_12px_40px_rgba(63,123,217,.55)] sm:h-[92px]" />
        <span className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-[12.5px] font-medium text-neutral-200 backdrop-blur">
          <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-[#679ff3] opacity-70" /><span className="relative h-2 w-2 rounded-full bg-[#679ff3]" /></span>
          {t("Coming soon")}
        </span>
        <h1 className="mt-6 text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[64px] lg:text-[76px]">
          <span className="bg-gradient-to-b from-white to-white/75 bg-clip-text text-transparent">{t("Ask anything.")}</span>
          <br />
          <span className="bg-gradient-to-b from-white/60 to-white/35 bg-clip-text text-transparent">{t("Forget everything.")}</span>
        </h1>
        <p className="mt-6 max-w-[520px] text-[15.5px] leading-relaxed text-neutral-300 sm:text-[17px]">
          {t("Private AI with no memory and no history. Your chats live only in your browser tab, and nobody reads them. Built for Robinhood Chain.")}
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <a href={config.social.x} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-semibold text-black transition hover:bg-white/90">
            <XIcon className="h-[13px] w-[13px]" /> {t("Follow @tryForgotn")}
          </a>
          <SoonWallet variant="dark" />
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/[0.06]">
        <div className="mx-auto flex h-[64px] w-full max-w-[1120px] items-center justify-between px-5 text-[13px] text-neutral-400 sm:px-8">
          <span>© 2026 Forgotn. {t("All rights reserved.")}</span>
          <div className="flex items-center gap-2">
            <a href={config.social.x} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 font-medium text-neutral-200 transition hover:bg-white/[0.07]">
              <XIcon className="h-[11px] w-[11px]" /> @tryForgotn
            </a>
            <LangSwitch className="text-neutral-300 hover:bg-white/[0.06] hover:text-white" />
          </div>
        </div>
      </footer>
    </main>
  );
}
