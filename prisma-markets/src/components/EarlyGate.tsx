// Routes used to sit behind an early-access window for token holders. Nothing is gated here:
// every feature is open to every wallet, so the gate renders its route unchanged.
import type { ReactNode } from 'react'

export function EarlyGate({ children }: { path: string; children: ReactNode }) {
  return <>{children}</>
}
