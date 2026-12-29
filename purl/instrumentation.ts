// Starts the on-chain candle indexer once the server is up (Node runtime only, never during the build).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { startIndexer } = await import('./lib/server/indexer')
  startIndexer()
}
