'use client'
import { useEffect } from 'react'
import { reportError } from '@/components/app/Telemetry'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error])
  return (
    <div className="wrap flex min-h-[60svh] flex-col items-center justify-center text-center">
      <h1 className="text-[28px] font-semibold tracking-[-0.04em]">Something slipped a stitch</h1>
      <p className="mt-2 text-[13px] text-mute">This page hit an error and we were told about it. 此页面出错了，我们已收到通知。</p>
      <button onClick={reset} className="btn-primary mt-6">
        Try again · 重试
      </button>
    </div>
  )
}
