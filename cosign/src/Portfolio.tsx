import { useEffect, useRef, useState } from 'react'
import { explain, useSite } from './chain'
import { person, TOKENS, tradingCost } from './data'
import { day, gain, usd, usdCents } from './format'
import { shadeOnDark } from './palette'
import { combine, type Position } from './positions'
import { collect, noteSale, owed, sell, takeStocks, type Balances, type Coin, type Owed, type Say } from './trade'
import { Count, Face } from './ui'
import type { Wallet } from './wallet'

function SellPanel({ p, wallet, reload, onDone }: { p: Position; wallet: Wallet; reload(): Promise<void>; onDone: Say }) {
  const [part, setPart] = useState(100)
  const [message, setMessage] = useState('')
  const [coin, setCoin] = useState<Coin>('ETH')
  const [busy, setBusy] = useState(false)
  const value = (p.value * part) / 100
  const roundTrip = tradingCost(p.b, value)
  const cost = roundTrip === null ? null : roundTrip / 2

  const run = async (stocks: boolean) => {
    if (!p.shares) return setMessage('This is only an example. Nothing was sent.')
    if (busy) return
    setBusy(true)
    const shares = part === 100 ? p.shares : (p.shares * BigInt(part)) / 100n
    try {
      await wallet.useChain()
      let later: string[] = []
      if (stocks) later = await takeStocks(wallet, p.b.id, shares, setMessage)
      else await sell(wallet, p.b.id, shares, coin, setMessage)
      noteSale(wallet.address!, p.b.id, p.shares, shares)
      const aside = later.length
        ? ` ${later.map((s) => TOKENS[s]?.name ?? s).join(' and ')} can’t be moved right now, so ${later.length > 1 ? 'they’re' : 'it’s'} set aside for you.`
        : ''
      onDone(stocks ? `The stocks from ${p.b.name}’s basket are now in your wallet.${aside}` : `Sold. Your ${coin} is in your wallet.`)
      setMessage('')
    } catch (e) {
      setMessage(explain(e))
    }
    setBusy(false)
    await reload()
  }

  return (
    <div className="sell" id={`sell-${p.b.id}`}>
      <div className="presets" role="group" aria-label="How much to sell">
        {[25, 50, 75, 100].map((n) => (
          <button key={n} type="button" disabled={busy} aria-pressed={part === n} onClick={() => { setPart(n); setMessage('') }}>{n === 100 ? 'All' : `${n}%`}</button>
        ))}
      </div>
      {!!p.shares && (
        <>
          <div className="paywith"><span id={`get-${p.b.id}`}>Get paid in</span></div>
          <div className="presets" role="group" aria-labelledby={`get-${p.b.id}`}>
            {(['ETH', 'USDG'] as Coin[]).map((c) => (
              <button key={c} type="button" disabled={busy} aria-pressed={coin === c} onClick={() => setCoin(c)}>{c}</button>
            ))}
          </div>
        </>
      )}
      <p className="cost">
        {cost === null
          ? 'That’s larger than the sizes we’ve tested, so we can’t estimate what you’d get.'
          : <>You’d get about <b>{usdCents(value - cost)}</b> in {coin}, after about {usdCents(cost)} in trading costs and before network fees.</>}
      </p>
      <div className="pair">
        <button type="button" className="go" disabled={busy} onClick={() => run(false)}>{busy ? 'Selling' : `Sell ${usdCents(value)}`}</button>
        <a className="alt" href={`#/${p.b.id}`}>Buy more</a>
      </div>
      {!!p.shares && <button type="button" className="link" disabled={busy} onClick={() => run(true)}>Take the stocks instead of selling them</button>}
      <p className="msg" role="status">{message}</p>
    </div>
  )
}

/** Stocks that were paused when the person left a basket, ready to collect. */
function SetAside({ wallet, stamp, onDone }: { wallet: Wallet; stamp: string; onDone: Say }) {
  const { site } = useSite()
  const [list, setList] = useState<Owed[]>([])
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const { address } = wallet
  useEffect(() => {
    let here = true
    setList([])
    setMessage('')
    if (site && address) owed(address).then((l) => { if (here) setList(l) }).catch(() => {})
    return () => { here = false }
  }, [site, address, stamp])

  const take = async (o: Owed) => {
    if (busy || !address) return
    setBusy(o.id + o.s)
    setMessage('')
    try {
      await wallet.useChain()
      await collect(wallet, o.id, o.s, setMessage)
      onDone(`${TOKENS[o.s].name} is now in your wallet.`)
      setMessage('')
      await owed(address).then(setList).catch(() => setList((l) => l.filter((x) => x !== o)))
    } catch (e) {
      setMessage(explain(e))
    }
    setBusy('')
  }

  if (!list.length) return null
  return (
    <section className="aside" aria-label="Set aside for you">
      <ul>
        {list.map((o) => {
          const name = TOKENS[o.s].name
          const who = person(o.id)?.name
          return (
            <li key={o.id + o.s}>
              <p><b>{name} is set aside for you.</b> It was paused when you left {who ? `${who}’s` : 'a'} basket.</p>
              <button type="button" disabled={!!busy} aria-label={`Collect ${name}`} onClick={() => take(o)}>{busy === o.id + o.s ? 'Collecting' : 'Collect'}</button>
            </li>
          )
        })}
      </ul>
      <p className="msg" role="status">{message}</p>
    </section>
  )
}

type Props = {
  demo: boolean
  wallet: Wallet
  held: Position[]
  own: Balances | null
  /** Why the wallet could not be read, if it couldn't. */
  unread: string
  reload(): Promise<void>
  picked: string | null
  setPicked(id: string | null): void
  setHover(id: string | null): void
  focus: string | null
  setFocus(s: string | null): void
}

export function Portfolio({ demo, wallet, held, own, unread, reload, picked, setPicked, setHover, focus, setFocus }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const { site, live } = useSite()
  const [done, setDone] = useState('')
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  const reading = !demo && !!wallet.address && !!site && (!own || !live)
  const aside = !demo && <SetAside wallet={wallet} stamp={done} onDone={setDone} />

  if (!held.length) {
    const about = !wallet.address
      ? 'Connect your wallet to see the baskets you own, what they’re worth and what’s inside them.'
      : reading
        ? unread || 'Reading your wallet.'
        : site
          ? 'You don’t own any baskets yet. Pick a person to start.'
          : 'You don’t own any baskets yet. Buying isn’t open, so there’s nothing to show here for now.'
    return (
      <article>
        <h1 className="big" ref={title} tabIndex={-1}>Your portfolio</h1>
        <p className="about">{about}</p>
        <div className="pair">
          {wallet.address ? <a className="go" href="#/people">See all people</a> : <button className="go" onClick={wallet.connect}>Connect wallet</button>}
          <a className="alt" href="#/portfolio/example">See an example</a>
        </div>
        <p className="msg" role="status">{done || wallet.error}</p>
        {aside}
      </article>
    )
  }

  const { total, bucket } = combine(held)
  const allPaid = held.every((p) => p.paid !== null)
  const paid = held.reduce((a, p) => a + (p.paid ?? 0), 0)
  return (
    <article>
      {demo && <p className="note"><span><b>Example.</b> These aren’t real holdings.</span><a href="#/portfolio">Close</a></p>}
      <h1 className="big" ref={title} tabIndex={-1} aria-label={`Portfolio value ${usd(total)}`}>
        <Count to={total < 100 ? Math.round(total * 100) / 100 : Math.round(total)} prefix="$" duration={0.4} onLoad />
      </h1>
      <p className="about">
        {allPaid ? `${gain(total, paid)} on ${usd(paid)} invested` : `In ${held.length} ${held.length === 1 ? 'basket' : 'baskets'}, at live prices`}
      </p>
      <p className="msg" role="status">{done}</p>
      {aside}
      <ul className="owned">
        {held.map((p) => {
          const open = picked === p.b.id
          return (
            <li key={p.b.id} data-open={open}>
              <button
                className="row"
                aria-expanded={open}
                aria-controls={`sell-${p.b.id}`}
                onClick={() => { setDone(''); setPicked(open ? null : p.b.id) }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(p.b.id) }}
                onPointerLeave={() => setHover(null)}
              >
                <Face id={p.b.id} />
                <span className="who">
                  <strong>{p.b.name}</strong>
                  <span>{p.bought ? `Bought ${day(p.bought)}` : `${p.b.holdings.length} ${p.b.id === 'vance' ? 'holdings' : 'stocks'}`}</span>
                </span>
                <span className="num"><strong>{usd(p.value)}</strong><span>{p.paid === null ? '' : gain(p.value, p.paid)}</span></span>
                <svg className="chev" width="14" height="8" viewBox="0 0 14 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 1 6 6 6-6" /></svg>
              </button>
              {open && <SellPanel p={p} wallet={wallet} reload={reload} onDone={setDone} />}
            </li>
          )
        })}
      </ul>
      <h2>Everything you own</h2>
      <ul className="holds">
        {bucket.holdings.map((h, i, all) => {
          const color = shadeOnDark(i, all.length)
          return (
            <li key={h.s} data-on={focus === h.s} onPointerEnter={() => setFocus(h.s)} onPointerLeave={() => setFocus(null)}>
              <span className="chip" translate="no" style={{ background: color.bg, color: color.text }}>{h.s}</span>
              <div><b>{TOKENS[h.s].name}</b><span>{h.why}</span></div>
              <div className="num"><b>{usd((total * h.w) / 100)}</b><span>{h.w.toFixed(1)}%</span></div>
            </li>
          )
        })}
      </ul>
      <p className="fine">{demo ? 'Example values use past stock prices and today’s weights.' : 'What you paid is remembered in this browser only.'}</p>
    </article>
  )
}
