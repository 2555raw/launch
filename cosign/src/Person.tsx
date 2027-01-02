import { useEffect, useRef, useState, type FormEvent } from 'react'
import { explain, useSite } from './chain'
import { Chart } from './Charts'
import { buyFees, byWeight, TOKENS, tradingCost, type Basket } from './data'
import { units, usd, usdCents } from './format'
import { shadeOnDark } from './palette'
import { balances, buy, noteBuy, payment, type Balances, type Coin } from './trade'
import { Count, Face } from './ui'
import type { Wallet } from './wallet'

const MIN = 10
const MAX = 5000
const COINS: Coin[] = ['ETH', 'USDG']

type Props = {
  basket: Basket
  amount: number
  setAmount(n: number): void
  focus: string | null
  setFocus(s: string | null): void
  wallet: Wallet
  own: Balances | null
  reload(): Promise<void>
}

export function Person({ basket, amount, setAmount, focus, setFocus, wallet, own, reload }: Props) {
  const { site, live } = useSite()
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [coin, setCoin] = useState<Coin>('ETH')
  const [text, setText] = useState(amount.toLocaleString('en-US'))
  const [message, setMessage] = useState('')
  const [bad, setBad] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])

  const cost = tradingCost(basket, amount)
  const changing = live?.baskets[basket.id]?.changing
  const funds = own && payment(coin, own)

  const type = (value: string) => {
    const [whole, ...rest] = value.replace(/[^0-9.]/g, '').slice(0, 12).split('.')
    const cents = rest.join('').slice(0, 2)
    setText((whole && Number(whole).toLocaleString('en-US')) + (rest.length ? '.' + cents : ''))
    setMessage('')
    setBad(false)
    setReceipt(null)
    setAmount(Number(whole + '.' + cents) || 0)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (amount < MIN) {
      setBad(true)
      document.getElementById('amount')?.focus()
      const why = amount ? `${usdCents(amount)} is below the` : 'you didn’t enter an amount. There’s a'
      return setMessage(`Your buy didn’t go through because ${why} ${usd(MIN)} minimum. Nothing was taken from your wallet.`)
    }
    if (!wallet.address) return void wallet.connect()
    if (!site) return setMessage('Buying isn’t open yet. Nothing was sent from your wallet.')
    if (amount > MAX) return setMessage('The most you can invest at once is $5,000.')
    setBusy(true)
    setReceipt(null)
    setMessage('Getting ready')
    try {
      await wallet.useChain()
      const now = await balances(wallet.address)
      const before = now.shares[basket.id] ?? 0n
      const done = await buy(wallet, basket.id, amount, payment(coin, now), setMessage)
      noteBuy(wallet.address, basket.id, before, done.shares, done.paid)
      setMessage('')
      setReceipt(done.hash)
    } catch (err) {
      setMessage(explain(err))
    }
    await reload()
    setBusy(false)
  }

  return (
    <article>
      <a className="back" href="#/people">All people</a>
      <div className="title">
        <Face id={basket.id} />
        <h1 className="big" ref={title} tabIndex={-1}>{basket.name}</h1>
      </div>
      <p className="about">{basket.about}</p>
      <form onSubmit={submit}>
        <label htmlFor="amount">Amount to invest</label>
        <div className="money">
          <span>$</span>
          <input id="amount" name="amount" aria-describedby="least" aria-invalid={bad} inputMode="decimal" autoComplete="off" disabled={busy} value={text} onChange={(e) => type(e.target.value)} />
        </div>
        <div className="presets">
          {[100, 500, 1000, 5000].map((n) => (
            <button key={n} type="button" disabled={busy} aria-pressed={amount === n} onClick={() => type(String(n))}>{usd(n)}</button>
          ))}
        </div>
        {site && (
          <>
            <div className="paywith">
              <span id="paywith">Pay with</span>
              <span className="num">{wallet.address && funds ? `You have ${units(funds.balance, funds.decimals)} ${funds.symbol}` : ''}</span>
            </div>
            <div className="presets" role="group" aria-labelledby="paywith">
              {COINS.map((c) => (
                <button key={c} type="button" disabled={busy} aria-pressed={coin === c} onClick={() => { setCoin(c); setMessage(''); setReceipt(null) }}>{c}</button>
              ))}
            </div>
          </>
        )}
        <p className="cost" id="least">{usd(MIN)} minimum per buy</p>
        <p className="cost">
          {cost === null ? (
            'That’s larger than the sizes we’ve tested, so we can’t estimate the fees.'
          ) : (
            <>About <b><Count key={basket.id} to={Number(buyFees(cost, amount).toFixed(2))} decimals={2} prefix="$" duration={0.25} onLoad /></b> in fees</>
          )}
        </p>
        {!!changing && (
          <p className="cost">
            The stocks in this basket can change from {new Date(changing * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.
          </p>
        )}
        <button className="go" disabled={busy}>{busy ? 'Investing' : wallet.address ? `Invest ${usd(amount)}` : 'Connect wallet'}</button>
        <p className={bad ? 'msg bad' : 'msg'} role={bad ? 'alert' : 'status'}>
          {receipt ? (
            <>
              You now own {basket.name}’s basket. <a className="link" href="#/portfolio">See your portfolio</a> or{' '}
              <a className="link" href={`https://robinhoodchain.blockscout.com/tx/${receipt}`} target="_blank" rel="noreferrer">the receipt</a>. Any change is back in your wallet.
            </>
          ) : message || wallet.error}
        </p>
      </form>
      <Chart bucket={basket} />
      <h2>What you’d own</h2>
      <ul className="holds">
        {byWeight(basket).map((h, i, all) => {
          const color = shadeOnDark(i, all.length)
          return (
            <li key={h.s} data-on={focus === h.s} onPointerEnter={() => setFocus(h.s)} onPointerLeave={() => setFocus(null)}>
              <span className="chip" translate="no" style={{ background: color.bg, color: color.text }}>{h.s}</span>
              <div><b>{TOKENS[h.s].name}</b>{h.why && <span>{h.why}</span>}</div>
              <div className="num"><b>{usd((amount * h.w) / 100)}</b><span>{h.w}%</span></div>
            </li>
          )
        })}
      </ul>
    </article>
  )
}
