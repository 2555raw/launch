// The $ASSETRIA token contract address (VITE_TOKEN_CA overrides it). The home page shows it
// under the hero buttons; if it is empty, nothing is shown.
export const TOKEN_TICKER = 'ASSETRIA'
export const TOKEN_CA: string = (import.meta.env.VITE_TOKEN_CA as string | undefined)?.trim() || '0x0f06acf80b84d93c3032684b2d6632d94812d6a8'

export const shortCa = (ca: string, head = 10, tail = 8) => (ca.length > head + tail + 1 ? `${ca.slice(0, head)}…${ca.slice(-tail)}` : ca)
