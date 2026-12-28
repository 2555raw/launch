'use client'
import { useState } from 'react'
import { TOKEN_ADDRESS, explorerToken, shortAddr } from '@/lib/chain'
import { useLang } from '@/lib/i18n'

/** The $PURL contract address. Renders nothing until TOKEN_ADDRESS is set in lib/chain.ts. */
export function ContractBox({ compact = false }: { compact?: boolean }) {
  const { L } = useLang()
  const [copied, setCopied] = useState(false)
  if (!TOKEN_ADDRESS) return null
  return (
    <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-ink-2/80 py-1 pl-3 pr-1 backdrop-blur">
      <span className="font-mono text-[11px] font-semibold text-cream">$PURL</span>
      <a href={explorerToken(TOKEN_ADDRESS)} target="_blank" rel="noopener noreferrer" className="truncate font-mono text-[11px] text-mute hover:text-cream">
        {compact ? shortAddr(TOKEN_ADDRESS) : TOKEN_ADDRESS}
      </a>
      <button
        onClick={() => navigator.clipboard?.writeText(TOKEN_ADDRESS).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1400)))}
        className="rounded-full bg-white/5 px-2 py-1 text-[10px] text-mute hover:text-cream"
      >
        {copied ? L('Copied', '已复制') : L('Copy', '复制')}
      </button>
    </div>
  )
}
