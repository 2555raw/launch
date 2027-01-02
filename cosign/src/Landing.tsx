import { AnimatePresence, useInView, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NAME, X_URL } from './brand'
import { ALL_SYMBOLS, buyFees, byWeight, FEATURED, PEOPLE, TOKENS, tradingCost } from './data'
import { usd, usdCents } from './format'
import { topHoldings } from './Gallery'
import { shade } from './palette'
import { Pie } from './Pie'
import { Arrow, Corners, Count, EASE, Face, Glow, Mark, Reveal, scrollMode } from './ui'

const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: scrollMode() })

function Hero() {
  const [who, setWho] = useState(FEATURED[0])
  const [chosen, setChosen] = useState(false)
  const [focus, setFocus] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const visible = useInView(stage)
  const still = useReducedMotion()
  // Moves to the next person by itself until the visitor picks one or points at a slice.
  useEffect(() => {
    if (chosen || still || !visible || focus) return
    const t = setTimeout(() => setWho(FEATURED[(FEATURED.indexOf(who) + 1) % FEATURED.length]), 3800)
    return () => clearTimeout(t)
  }, [who, chosen, still, visible, focus])

  return (
    <section className="hero">
      <Glow />
      <div className="frame">
        <Corners />
        <m.div className="pitch" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <p className="pill">Built on Robinhood Chain</p>
          <h1>Pick someone to cosign</h1>
          <p className="sub">Copy the most successful entrepreneurs and politicians onchain. Get a whole basket of stocks tied to Pelosi, Trump, Musk and more with a click.</p>
          <div className="act">
            <a className="btn light" href="#/people">Browse people <Arrow /></a>
            <button className="btn line" onClick={() => goTo('how')}>How it works</button>
          </div>
        </m.div>
        <div className="stage" ref={stage}>
          <Pie bucket={who} amount={null} focus={focus} onFocus={setFocus} face={who.id} />
          <div className="pick" role="group" aria-label="Choose a basket to preview">
            {FEATURED.map((p) => (
              <button key={p.id} aria-pressed={p === who} aria-label={p.name} title={p.name} onClick={() => { setWho(p); setFocus(null); setChosen(true) }}>
                <Face id={p.id} />
              </button>
            ))}
            <a href={`#/${who.id}`}>{who.name} <Arrow /></a>
          </div>
        </div>
      </div>
    </section>
  )
}

const Ticker = () => (
  <section className="ticker" aria-label="Stocks in the baskets">
    <div className="belt">
      <div>
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1}>
            {ALL_SYMBOLS.map((s) => <li key={s} translate="no">{TOKENS[s].name}</li>)}
          </ul>
        ))}
      </div>
    </div>
  </section>
)

function People() {
  const rail = useRef<HTMLUListElement>(null)
  const move = (dir: number) =>
    rail.current?.scrollBy({ left: dir * Math.max(300, rail.current.clientWidth * 0.7), behavior: scrollMode() })
  return (
    <section className="block people" id="people">
      <Reveal className="head">
        <h2>Who would you cosign?</h2>
        <div className="arrows">
          <button aria-label="Previous people" onClick={() => move(-1)}><Arrow /></button>
          <button aria-label="More people" onClick={() => move(1)}><Arrow /></button>
        </div>
      </Reveal>
      <ul className="rail" ref={rail}>
        {PEOPLE.map((p) => (
          <li key={p.id}>
            <a href={`#/${p.id}`}>
              <img src={`people/${p.id}.jpg`} alt="" width="640" height="640" loading="lazy" />
              <strong>{p.name}</strong>
              <span className="tops" translate="no">{topHoldings(p)}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="fine">None of these people run, endorse or are affiliated with {NAME}.</p>
    </section>
  )
}

function TryIt() {
  const [who, setWho] = useState(FEATURED[0])
  const [amount, setAmount] = useState(1000)
  const all = byWeight(who)
  const top = all.slice(0, 6)
  const more = all.length - top.length
  const cost = tradingCost(who, amount)
  return (
    <section className="block try" id="how">
      <Reveal className="ask">
        <h2>See what your money would buy</h2>
        <p>Pick a person and an amount. This is the real split, down to the dollar.</p>
        <div className="set" role="group" aria-label="Person">
          {FEATURED.map((p) => <button key={p.id} aria-pressed={p === who} onClick={() => setWho(p)}>{p.name}</button>)}
        </div>
        <div className="set" role="group" aria-label="Amount">
          {[100, 500, 1000, 5000].map((n) => <button key={n} aria-pressed={n === amount} onClick={() => setAmount(n)}>{usd(n)}</button>)}
        </div>
      </Reveal>
      <Reveal className="well" delay={0.08}>
        <div className="phone">
          <div className="top">
            <Face id={who.id} />
            <div><span>{who.name}’s basket</span><b className="sum">{usd(amount)}</b></div>
          </div>
          <div className="stack" aria-hidden="true">
            {all.map((h, i) => (
              <m.i key={i} layout style={{ flexGrow: h.w, background: shade(i, all.length).bg }} transition={{ duration: 0.4, ease: EASE }} />
            ))}
          </div>
          <ul>
            <AnimatePresence mode="popLayout" initial={false}>
              {top.map((h, i) => (
                <m.li
                  key={who.id + h.s}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.03, ease: EASE }}
                >
                  <i style={{ background: shade(i, all.length).bg }} />
                  <span>{TOKENS[h.s].name}</span>
                  <b>{usd((amount * h.w) / 100)}</b>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
          <p className="after">
            <span>{more > 0 ? `And ${more} more` : `All ${top.length} holdings`}</span>
            {cost !== null && <span>About {usdCents(buyFees(cost, amount))} in fees</span>}
          </p>
          <a className="btn dark" href={`#/${who.id}`}>Open this basket</a>
        </div>
      </Reveal>
    </section>
  )
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function Week({ name, hours, always = false }: { name: ReactNode; hours: number; always?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.5 })
  // Regular US trading hours: 9:30 to 16:00.
  const open = always ? { left: 0, width: '100%' } : { left: `${(9.5 / 24) * 100}%`, width: `${(6.5 / 24) * 100}%` }
  return (
    <div className={always ? 'week us' : 'week'} ref={ref}>
      <p><span>{name}</span><b><Count to={hours} decimals={hours % 1 ? 1 : 0} duration={1} /> hours</b></p>
      <div aria-hidden="true">
        {WEEK.map((d, i) => (
          <i key={d}>
            {(always || i < 5) && (
              <m.span style={open} initial={{ scaleX: 0 }} animate={{ scaleX: seen ? 1 : 0 }} transition={{ duration: 0.35, delay: 0.15 + i * 0.09, ease: EASE }} />
            )}
          </i>
        ))}
      </div>
    </div>
  )
}

const Facts = () => (
  <section className="facts">
    <div className="block">
      <Reveal><h2>Wall Street closes. {NAME} doesn’t.</h2></Reveal>
      <Reveal className="weeks">
        <Week name="Stock market" hours={32.5} />
        <Week name={<><Mark />{NAME}</>} hours={168} always />
        <div className="days" aria-hidden="true">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
      </Reveal>
      <p className="fine">Hours open each week. Stock market hours are regular US trading hours.</p>
    </div>
  </section>
)

const Record = () => (
  <section className="block try" id="record">
    <Reveal className="plate" delay={0.08}>
      <img src="record.png" width={1920} height={1080} loading="lazy" alt="A stone slab in a desert at night, covered in colored squares" />
      <p>Nancy Pelosi’s whole basket is 223 bytes. Every square on the stone is one.</p>
    </Reveal>
    <Reveal className="ask">
      <h2>Put it on the record</h2>
      <p>People delete posts when they turn out wrong. Write a basket to the chain as it is today, and anyone can check it years from now.</p>
      <a className="btn dark" href="#/archive">Open the archive <Arrow /></a>
    </Reveal>
  </section>
)

const QUESTIONS = [
  ['How does it work?', 'Pick a person, choose an amount and click Invest. Your money is spread across every stock in their basket at once, so you don’t have to buy each one yourself. You can pay with ETH, a popular cryptocurrency, or USDG, a digital dollar. The minimum is $10 per buy.'],
  ['What do I hold after buying?', 'One token that stands for your share of the basket. It sits in your own crypto wallet, not in an account with us. The basket holds stock tokens, which follow the price of real stocks but don’t make you a shareholder.'],
  ['How do I cash out?', 'Sell your share whenever you like and get ETH or USDG back in your wallet. If you’d rather keep the stock tokens inside the basket, you can take those instead.'],
  ['How is it built?', 'Think of each basket as a digital vault filled with stock tokens, which follow the price of real stocks. When you buy in, you get a token that stands for your share of the vault. A small program does the buying and selling for you, and it doesn’t hold on to your money afterward. It all runs on Robinhood Chain, a public record of who owns what.'],
  ['Do baskets stay up to date?', 'Yes. When people’s positions change and the news becomes public, we update their baskets. You don’t have to do anything.'],
  ['What does “on the record” mean?', 'You can write a basket’s stocks and weights into a transaction on Robinhood Chain. It keeps the exact list and the time it was saved, and nobody can change or remove it. Anyone with the link can read it. You pay the network’s own fee and nothing else.'],
  ['Are these people involved?', `No. ${NAME} is unofficial. None of the people shown run it, endorse it or are affiliated with it.`],
]

const Faq = () => (
  <section className="block faq" id="faq">
    <Reveal><h2>Questions</h2></Reveal>
    <div>
      {QUESTIONS.map(([q, a]) => (
        <details key={q} name="faq">
          <summary>{q}<span aria-hidden="true" /></summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  </section>
)

export function Landing() {
  const page = useRef<HTMLDivElement>(null)
  const [onDark, setOnDark] = useState(true)
  // The bar is light while a dark section is behind it.
  useEffect(() => {
    const check = () =>
      setOnDark([...page.current!.querySelectorAll('.hero, footer')].some((el) => {
        const r = el.getBoundingClientRect()
        return r.top <= 40 && r.bottom > 40
      }))
    check()
    addEventListener('scroll', check, { passive: true })
    addEventListener('resize', check)
    return () => { removeEventListener('scroll', check); removeEventListener('resize', check) }
  }, [])
  return (
    <div className="land" ref={page} data-nav={onDark ? 'dark' : 'light'}>
      <div className="veil" aria-hidden="true"><i /><i /><i /><i /></div>
      <header className="bar">
        <a href="#/" className="brand" translate="no" onClick={() => scrollTo({ top: 0 })}><Mark />{NAME}</a>
        <nav aria-label="Main">
          <button className="wide" onClick={() => goTo('how')}>How it works</button>
          <button className="wide" onClick={() => goTo('people')}>People</button>
          <button className="wide" onClick={() => goTo('faq')}>Questions</button>
          <a className="btn" href="#/people">Open app</a>
        </nav>
      </header>
      <main><Hero /><Ticker /><People /><TryIt /><Facts /><Record /><Faq /></main>
      <footer>
        <Glow />
        <Reveal className="last">
          <h2>Own your first basket in minutes</h2>
          <a className="btn light" href="#/people">Browse people <Arrow /></a>
        </Reveal>
        <div className="legal">
          <Corners />
          <div className="brand" translate="no"><Mark />{NAME}</div>
          <a className="x" href={X_URL} target="_blank" rel="noreferrer" aria-label={`${NAME} on X`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </a>
        </div>
      </footer>
    </div>
  )
}
