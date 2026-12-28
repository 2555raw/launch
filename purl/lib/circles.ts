// Founding circles. The circle contract is not deployed yet, so membership and pledged value are
// zero and shown as zero: nothing here is counted until it can be read from the chain.
export type Circle = { slug: string; name: string; en: string; zh: string }

export const CIRCLES: Circle[] = [
  { slug: 'cable-club', name: 'Cable Club', en: 'Twists above the price, holds below it.', zh: '在价格上方扭转，在下方守住。' },
  { slug: 'purl-jam', name: 'Purl Jam', en: 'Tight ranges, loud fees.', zh: '窄区间，高手续费。' },
  { slug: 'loose-ends', name: 'Loose Ends', en: 'Wide nets for slow markets.', zh: '为慢市场撒下大网。' },
  { slug: 'dropped-stitch', name: 'Dropped Stitch', en: 'Bought the top. Knitting back down.', zh: '买在了顶部，正一针针织回去。' },
  { slug: 'fair-isle-fund', name: 'Fair Isle Fund', en: 'Stock tokens only, every colour.', zh: '只做股票代币，五颜六色。' },
]
