'use client'
import { useWallet } from '@/lib/wallet'
import { useLang } from '@/lib/i18n'

export function WalletNotice() {
  const w = useWallet()
  const { L } = useLang()
  if (!w.error) return null
  const none = w.error === 'no-wallet'
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/70 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="wn-title" onClick={w.clearError}>
      <div className="w-full max-w-[380px] animate-rise rounded-2xl border border-line bg-ink-2 p-6" onClick={(e) => e.stopPropagation()}>
        <h2 id="wn-title" className="text-[17px] font-semibold tracking-[-0.02em]">
          {none ? L('No wallet found in this browser', '此浏览器中没有检测到钱包') : L('The wallet did not connect', '钱包未能连接')}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-mute">
          {none
            ? L('PURL works with browser wallets. Install one, add Robinhood Chain when asked, and come back.', 'PURL 支持浏览器钱包。请先安装一个，在提示时添加 Robinhood Chain，然后再回来。')
            : w.error}
        </p>
        {none && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a className="btn-ghost justify-center" href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer">MetaMask ↗</a>
            <a className="btn-ghost justify-center" href="https://rabby.io/" target="_blank" rel="noopener noreferrer">Rabby ↗</a>
          </div>
        )}
        <button onClick={w.clearError} className="btn-primary mt-4 w-full justify-center">
          {L('Close', '关闭')}
        </button>
      </div>
    </div>
  )
}
