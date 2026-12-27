// Platform fee on trades, as a fraction, collected by LI.FI for the integrator in lib/lifi.ts. Zero
// unless VITE_PLATFORM_FEE is set and that integrator has a fee wallet registered with LI.FI.
export const PLATFORM_FEE = Number(import.meta.env.VITE_PLATFORM_FEE ?? 0)
