import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Hex } from 'viem'
import { explain, useSite } from './chain'
import { PEOPLE, TOKENS, type Basket } from './data'
import { usdCents } from './format'
import { shade } from './palette'
import { makeRecord, readRecord, recordCost, saveRecord, type Found, type Packed } from './record'
import { Face } from './ui'
import type { Wallet } from './wallet'

const TX = /0x[0-9a-fA-F]{64}/
const COLS = 32

/** The record itself as a picture: one square for each byte. */
export function Bytes({ data }: { data: Uint8Array }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const rows = Math.ceil(data.length / COLS)
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!
    g.clearRect(0, 0, COLS, rows)
    data.forEach((b, i) => {
      // Text sits between 32 and 126, so that range gets the whole ramp.
      g.fillStyle = shade(Math.max(0, Math.min(94, b - 32)), 95).bg
      g.fillRect(i % COLS, Math.floor(i / COLS), 1, 1)
    })
  }, [data, rows])
  return <canvas ref={ref} className="bytes" width={COLS} height={rows} role="img" aria-label={`${data.length} bytes, one square each`} />
}

const Figures = ({ p, last }: { p: Packed; last: [string, string] }) => (
  <dl className="figures">
    <div><dt>Size</dt><dd>{p.bytes.length.toLocaleString('en-US')} bytes</dd></div>
    <div><dt>{last[0]}</dt><dd>{last[1]}</dd></div>
    <div className="full"><dt>Fingerprint (SHA-256)</dt><dd className="hash" translate="no">{p.hash.slice(2)}</dd></div>
  </dl>
)

type Props = { wallet: Wallet; hash: string }

export function Archive({ wallet, hash }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  const [link, setLink] = useState('')
  const [bad, setBad] = useState(false)
  const open = (e: FormEvent) => {
    e.preventDefault()
    const found = link.match(TX)
    setBad(!found)
    if (found) location.hash = `#/archive/${found[0]}`
  }
  return (
    <div className="archive">
      <div className="intro">
        <h1 className="big" ref={title} tabIndex={-1}>On the record</h1>
        <p>Write any basket to Robinhood Chain as it is today. Nobody can edit it or take it down, including us.</p>
      </div>
      {hash ? <Saved hash={hash as Hex} /> : <Save wallet={wallet} />}
      <form className="find" onSubmit={open}>
        <label htmlFor="record">Open a record</label>
        <div className="pair">
          <input id="record" value={link} placeholder="Transaction hash or link" autoComplete="off" spellCheck={false} aria-invalid={bad} onChange={(e) => { setLink(e.target.value); setBad(false) }} />
          <button className="go">Open</button>
        </div>
        {bad && <p className="msg bad" role="alert">That doesn’t contain a transaction hash. It starts with 0x and has 64 characters after that.</p>}
      </form>
    </div>
  )
}

function Save({ wallet }: { wallet: Wallet }) {
  const { site, live } = useSite()
  const [who, setWho] = useState<Basket>(PEOPLE[0])
  const [cost, setCost] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const p = useMemo(() => makeRecord(who), [who])
  const { address } = wallet
  const ready = !!live
  useEffect(() => {
    let here = true
    setCost(null)
    if (site && address && ready) recordCost(address, p).then((c) => { if (here) setCost(c) }).catch(() => {})
    return () => { here = false }
  }, [site, address, ready, p])

  const save = async () => {
    if (busy) return
    if (!address) return void wallet.connect()
    if (!site) return setMessage('We can’t reach the chain right now. Nothing was sent from your wallet.')
    setBusy(true)
    try {
      location.hash = `#/archive/${await saveRecord(wallet, makeRecord(who), setMessage)}`
    } catch (e) {
      setMessage(explain(e))
      setBusy(false)
    }
  }
  return (
    <div className="sheet">
      <div>
        <div className="presets faces" role="group" aria-label="Basket to save">
          {PEOPLE.map((b) => (
            <button key={b.id} type="button" disabled={busy} aria-pressed={b === who} onClick={() => { setWho(b); setMessage('') }}><Face id={b.id} />{b.name}</button>
          ))}
        </div>
        <Figures p={p} last={['Network cost', cost === null ? (address ? 'Checking' : 'Connect to see it') : cost < 0.01 ? 'Under 1¢' : usdCents(cost)]} />
        <button className="go" disabled={busy} onClick={save}>{busy ? 'Saving' : address ? 'Save it forever' : 'Connect wallet'}</button>
        <p className="cost">It’s public, and it stays public. You pay only the network, and we add no fee.</p>
        <p className="msg" role="status">{message || wallet.error}</p>
      </div>
      <figure>
        <Bytes data={p.bytes} />
        <figcaption>{who.name}’s basket. Every square is one byte.</figcaption>
        <details><summary>Show the data</summary><code translate="no">{p.text}</code></details>
      </figure>
    </div>
  )
}

function Saved({ hash }: { hash: Hex }) {
  const { site } = useSite()
  const [found, setFound] = useState<Found | null>()
  const [error, setError] = useState('')
  useEffect(() => {
    let here = true
    setFound(undefined)
    setError('')
    if (site === null) return
    readRecord(hash).then((f) => { if (here) setFound(f) }).catch((e) => { if (here) setError(explain(e)) })
    return () => { here = false }
  }, [hash, site])

  if (!found)
    return (
      <p className="about" role="status">
        {error || (found === null ? 'There’s no basket record in that transaction.' : 'Reading it from the chain.')} <a className="link" href="#/archive">Save a new one</a>
      </p>
    )
  const known = PEOPLE.find((b) => b.id === found.rec.basket && b.name === found.rec.name)
  return (
    <div className="sheet">
      <div>
        <div className="title">{known && <Face id={known.id} />}<h2>{found.rec.name}, {found.rec.date}</h2></div>
        <ul className="holds">
          {found.rec.holdings.map(([s, w]) => (
            <li key={s}><span className="chip" translate="no">{s}</span><div><b>{TOKENS[s]?.name ?? s}</b></div><div className="num"><b>{w}%</b></div></li>
          ))}
        </ul>
      </div>
      <figure>
        <Bytes data={found.bytes} />
        <Figures p={found} last={['Saved', found.savedAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })]} />
        <p className="cost">Written by {found.from.slice(0, 6)}…{found.from.slice(-4)}. Anyone can write a record, so check who did before you rely on it.</p>
        <p className="cost"><a className="link" href={`https://robinhoodchain.blockscout.com/tx/${hash}`} target="_blank" rel="noreferrer">See it on the explorer</a> or <a className="link" href="#/archive">save a new one</a></p>
      </figure>
    </div>
  )
}
