import { MotionConfig } from 'motion/react'
import * as m from 'motion/react-client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NAME } from './brand'
import { explain, getSite, useSite } from './chain'
import { PEOPLE, person } from './data'
import { Archive } from './Archive'
import { Gallery } from './Gallery'
import { Landing } from './Landing'
import { Person } from './Person'
import { Pie, type PieProps } from './Pie'
import { Portfolio } from './Portfolio'
import { combine, EXAMPLE, owned } from './positions'
import { balances, type Balances } from './trade'
import { EASE, Mark } from './ui'
import { useWallet } from './wallet'

const currentRoute = () => location.hash.replace(/^#\/?/, '')

/** What the connected wallet holds, read again every 30 seconds. */
function useBalances(address: `0x${string}` | null) {
  const { site } = useSite()
  const [own, setOwn] = useState<Balances | null>(null)
  const [unread, setUnread] = useState('')
  const latest = useRef(address)
  latest.current = address
  const reload = useCallback(async () => {
    const who = latest.current
    if (!who || !getSite()) return setOwn(null)
    try {
      const b = await balances(who)
      if (latest.current === who) { setOwn(b); setUnread('') }
    } catch (e) {
      setUnread(explain(e))
    }
  }, [])
  useEffect(() => {
    setOwn(null)
    void reload()
    const t = setInterval(() => { if (!document.hidden) void reload() }, 30_000)
    return () => clearInterval(t)
  }, [address, site, reload])
  return { own, unread, reload }
}

export function App() {
  const [route, setRoute] = useState(currentRoute)
  const basket = person(route)
  const portfolio = route.startsWith('portfolio')
  const demo = route === 'portfolio/example'
  const people = route === 'people'
  const archive = route === 'archive' || /^archive\/0x[0-9a-f]{64}$/i.test(route)
  const landing = !basket && !portfolio && !people && !archive
  const wide = people || archive

  const [amount, setAmount] = useState(1000)
  const [focus, setFocus] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const wallet = useWallet()
  const { clear } = wallet
  const clearRef = useRef(clear)
  clearRef.current = clear

  // The landing page and the gallery come back where they were left; other pages open at the top.
  const scrolls = useRef<Record<string, number>>({})
  const shown = useRef(route)
  useEffect(() => {
    const change = () => {
      setFocus(null)
      setPicked(null)
      setHover(null)
      clearRef.current()
      setRoute(currentRoute())
    }
    const scroll = () => { scrolls.current[currentRoute()] = scrollY }
    addEventListener('hashchange', change)
    addEventListener('scroll', scroll, { passive: true })
    return () => { removeEventListener('hashchange', change); removeEventListener('scroll', scroll) }
  }, [])
  useEffect(() => {
    document.title = basket ? `${basket.name} on ${NAME}` : portfolio ? `Your portfolio on ${NAME}` : archive ? `On the record, ${NAME}` : NAME
    if (shown.current !== route) scrollTo(0, people || landing ? (scrolls.current[route] ?? 0) : 0)
    shown.current = route
  }, [route])

  const { live } = useSite()
  const { own, unread, reload } = useBalances(wallet.address)
  const held = useMemo(() => (demo ? EXAMPLE : owned(own, live, wallet.address)), [demo, own, live, wallet.address])

  if (landing) return <MotionConfig reducedMotion="user"><Landing /></MotionConfig>

  let pie: Pick<PieProps, 'bucket' | 'amount' | 'face' | 'ghost'>
  if (portfolio) {
    const one = held.find((p) => p.b.id === (hover ?? picked))
    const all = combine(held.length ? held : EXAMPLE)
    pie = one
      ? { bucket: one.b, amount: one.value, face: one.b.id }
      : held.length
        ? { bucket: all.bucket, amount: all.total }
        : { bucket: all.bucket, amount: null, ghost: true }
  } else pie = { bucket: basket ?? PEOPLE[0], amount }

  return (
    <MotionConfig reducedMotion="user">
      <div className={wide ? 'shell solo' : 'shell'}>
        <header>
          <a href="#/" className="brand" translate="no"><Mark />{NAME}</a>
          <nav>
            <a href="#/archive" aria-current={archive ? 'page' : undefined}>Archive</a>
            <a href="#/portfolio" aria-current={portfolio ? 'page' : undefined}>Portfolio</a>
            {wallet.address
              ? <span className="addr" translate="no">{wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}</span>
              : <button onClick={wallet.connect} aria-label="Connect wallet">Connect<span className="wide">{'\u00a0'}wallet</span></button>}
          </nav>
        </header>
        {!wide && <aside><Pie {...pie} focus={focus} onFocus={setFocus} /></aside>}
        <main>
          {(people || demo) && wallet.error && <p className="msg" role="status">{wallet.error}</p>}
          <m.div key={route} initial={{ opacity: 0, x: people ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: EASE }}>
            {basket ? (
              <Person key={basket.id} basket={basket} amount={amount} setAmount={setAmount} focus={focus} setFocus={setFocus} wallet={wallet} own={own} reload={reload} />
            ) : portfolio ? (
              <Portfolio demo={demo} wallet={wallet} held={held} own={own} unread={unread} reload={reload} picked={picked} setPicked={setPicked} setHover={setHover} focus={focus} setFocus={setFocus} />
            ) : archive ? <Archive wallet={wallet} hash={route.slice(8)} /> : <Gallery />}
          </m.div>
        </main>
      </div>
    </MotionConfig>
  )
}
