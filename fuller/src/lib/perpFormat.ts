export const price = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 })
export const usd2 = (v: number) => `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const compact = (v: number) => '$' + v.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 })
export const errText = (e: unknown) => {
  const x = e as { code?: number; shortMessage?: string; message?: string }
  if (x?.code === 4001 || /user (rejected|denied)/i.test(x?.message ?? '')) return 'You cancelled it in your wallet. Nothing was sent.'
  return (x?.shortMessage ?? x?.message ?? 'Something went wrong.').slice(0, 220)
}
