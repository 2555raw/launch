'use client'
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  size = 'md',
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line bg-ink-2 p-[3px]">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`rounded-full font-medium transition-colors ${size === 'sm' ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-[12px]'} ${
              on ? 'bg-ink-4 text-cream shadow-[inset_0_0_0_1px_rgba(255,240,235,.1)]' : 'text-mute hover:text-cream'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
