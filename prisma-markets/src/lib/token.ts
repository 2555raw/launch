// The $ASSETRIA token. Paste the contract address in TOKEN_CA (or set VITE_TOKEN_CA) and the
// home page shows it under the hero buttons. While it is empty, nothing is shown.
export const TOKEN_TICKER = 'ASSETRIA'
export const TOKEN_CA: string = (import.meta.env.VITE_TOKEN_CA as string | undefined)?.trim() || ''

export const shortCa = (ca: string, head = 10, tail = 8) => (ca.length > head + tail + 1 ? `${ca.slice(0, head)}…${ca.slice(-tail)}` : ca)
