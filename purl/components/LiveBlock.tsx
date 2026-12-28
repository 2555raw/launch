'use client'
import { useChain } from '@/lib/hooks'
import { fmtInt } from '@/lib/format'
import { explorerAddr, EXPLORER } from '@/lib/chain'
import { useLang } from '@/lib/i18n'

export function LiveBlock({ className = '' }: { className?: string }) {
  const { data, isError } = useChain()
  const { L } = useLang()
  void explorerAddr
  return (
    <a
      href={data ? `${EXPLORER}/block/${data.block}` : EXPLORER}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] text-mute transition-colors hover:text-cream ${className}`}
      title={L('Latest Robinhood Chain block', 'Robinhood Chain 最新区块')}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isError ? 'bg-ember' : 'animate-pulseDot bg-violet'}`} />
      {data ? fmtInt(data.block) : '—'}
    </a>
  )
}
