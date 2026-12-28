import type { ReactNode } from 'react'

export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pb-7 pt-[104px] sm:flex-row sm:items-end sm:justify-between sm:pt-[118px]">
      <div>
        <h1 className="animate-rise text-[40px] font-semibold leading-none tracking-[-0.05em] sm:text-[44px]">{title}</h1>
        {sub && <p className="mt-3 max-w-[560px] animate-rise text-[13px] text-cream/80 [animation-delay:80ms]">{sub}</p>}
      </div>
      {right && <div className="animate-rise [animation-delay:120ms]">{right}</div>}
    </div>
  )
}
