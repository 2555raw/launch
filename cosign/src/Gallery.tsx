import * as m from 'motion/react-client'
import { NAME } from './brand'
import { Spark } from './Charts'
import { byWeight, change, PEOPLE, type Basket } from './data'
import { signedPct } from './format'
import { shadeOnDark } from './palette'
import { EASE } from './ui'

/** "GOOGL, AMZN, AAPL +8" */
export function topHoldings(b: Basket) {
  const all = byWeight(b)
  return all.slice(0, 3).map((h) => h.s).join(', ') + (all.length > 3 ? ` +${all.length - 3}` : '')
}

export const Gallery = () => (
  <div className="gallery">
    <div className="intro">
      <h1 className="big">Pick someone to cosign</h1>
      <p>Copy the most successful entrepreneurs and politicians on Robinhood Chain. Click a person to see their basket.</p>
    </div>
    <ul>
      {PEOPLE.map((p, i) => (
        <m.li
          key={p.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: Math.min(i, 7) * 0.04, ease: EASE }}
        >
          <a href={`#/${p.id}`}>
            <div className="shot">
              <img src={`people/${p.id}.jpg`} alt="" width="640" height="640" />
              <strong>{p.name}</strong>
            </div>
            <div className="stat"><Spark series={p.series} /><b>{signedPct(change(p.series))}</b></div>
            <div className="split" aria-hidden="true">
              {byWeight(p).map((h, k, all) => <i key={h.s} style={{ flexGrow: h.w, background: shadeOnDark(k, all.length).bg }} />)}
            </div>
            <p translate="no">{topHoldings(p)}</p>
          </a>
        </m.li>
      ))}
    </ul>
    <p className="fine">
      Percentages are simulated: today’s weights over the last three months. {NAME} is unofficial, and none of these people run or endorse it.
    </p>
  </div>
)
