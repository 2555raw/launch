import type { Instrumentation } from 'next'

// Starts the on-chain candle indexer once the server is up (Node runtime only, never during the build).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { startIndexer } = await import('./lib/server/indexer')
  startIndexer()
  process.on('unhandledRejection', (e) => report(e, 'unhandled rejection'))
}

/** Every error thrown while rendering a page or running an API route lands in the errors table. */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  await report(err, `${request.method} ${request.path}`)
}

async function report(err: unknown, url: string) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  try {
    const e = err as Error
    const { recordError } = await import('./lib/server/telemetry')
    await recordError({ source: 'server', message: e?.message ?? String(err), stack: e?.stack, url })
  } catch {}
}
