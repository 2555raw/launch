'use client'
import { useState } from 'react'
import { addRobinhoodChain } from '@/lib/network'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'

export function AddNetwork({ className = 'chip' }: { className?: string }) {
  const { L } = useLang()
  const w = useWallet()
  const [state, setState] = useState<'idle' | 'busy' | 'added' | 'declined'>('idle')
  return (
    <button
      className={className}
      disabled={state === 'busy'}
      onClick={async () => {
        setState('busy')
        const r = await addRobinhoodChain()
        if (r === 'no-wallet') {
          setState('idle')
          w.connect() // opens the "no wallet found" notice with install links
          return
        }
        setState(r)
      }}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${state === 'added' ? 'bg-yarn-lime' : 'bg-yarn-orange'}`} />
      {state === 'added' ? L('Robinhood Chain added', '已添加 Robinhood Chain') : state === 'busy' ? L('Check your wallet…', '请查看钱包…') : L('Add Robinhood Chain to wallet', '将 Robinhood Chain 添加到钱包')}
    </button>
  )
}
