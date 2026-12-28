import { Aurora } from "../Aurora";

export function Section({ id, title, sub, children, captions }: { id?: string; title: string; sub: string; children: React.ReactNode; captions?: [string, string][]; }) {
  return (
    <section id={id} className="mx-auto max-w-[1100px] scroll-mt-24 px-5 sm:px-8">
      <h2 className="text-[30px] font-semibold leading-[1.12] tracking-[-0.035em] text-white sm:text-[40px]">
        {title}
        <br />
        <span className="text-neutral-400">{sub}</span>
      </h2>
      <div className="relative mt-8 flex min-h-[340px] items-center justify-center overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#120d0b] px-4 py-12 sm:min-h-[400px] sm:px-10">
        <Aurora variant={id === "verify" || id === "wipe" || id === "chain" ? "cardBlue" : "card"} />
        <div className="relative z-10 flex w-full justify-center">{children}</div>
      </div>
      {captions && (
        <div className="mt-5 grid gap-4 text-[13.5px] leading-relaxed text-neutral-400 sm:grid-cols-3">
          {captions.map(([b, t]) => (
            <p key={b}>
              <strong className="font-semibold text-white">{b}</strong> {t}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

