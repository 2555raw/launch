import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo, LogoMark } from '../components/Logo';
import { LangMenu } from '../components/LangMenu';
import { fmt, locale, useI18n } from '../i18n';
import { bpsToPct, readRailgunFees } from '../lib/railgunFees';
import '../styles/landing.css';

function Reveal({ children, className = '', as: Tag = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'li' }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setShown(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { rootMargin: '0px 0px -10% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Comp = Tag as 'div';
  return (
    <Comp ref={ref as React.RefObject<HTMLDivElement>} className={`reveal ${shown ? 'is-in' : ''} ${className}`}>
      {children}
    </Comp>
  );
}

function Header() {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <header className="lh">
      <Link to="/" className="lh-logo" aria-label="VEILORA">
        <Logo size={30} />
      </Link>
      <div className="lh-right">
        <LangMenu />
        <div className="lh-pill">
          <nav className={`lh-nav ${open ? 'is-open' : ''}`} aria-label="Main">
            <a href="#how" onClick={() => setOpen(false)}>{d.nav.how}</a>
            <a href="#privacy" onClick={() => setOpen(false)}>{d.nav.privacy}</a>
            <a href="#agent" onClick={() => setOpen(false)}>{d.nav.agent}</a>
            <a href="#faq" onClick={() => setOpen(false)}>{d.nav.faq}</a>
          </nav>
          <Link to="/app" className="btn btn-primary btn-sm lh-cta">{d.nav.open}</Link>
        </div>
        <button type="button" className="lh-burger" aria-expanded={open} aria-label={open ? d.nav.close : d.nav.menu} onClick={() => setOpen((o) => !o)}>
          <span /><span />
        </button>
      </div>
    </header>
  );
}

function VeilBackdrop() {
  return (
    <div className="veil" aria-hidden="true">
      <div className="veil-glow" />
      <div className="veil-slats" />
    </div>
  );
}

function Preview() {
  const { d } = useI18n();
  return (
    <figure className="preview" aria-label={d.hero.previewLabel}>
      <div className="pv-top">
        <LogoMark size={20} />
        <span className="pv-tab is-on">{d.app.sections.trade}</span>
        <span className="pv-tab">{d.app.sections.deposit}</span>
        <span className="pv-tab">{d.app.sections.withdraw}</span>
        <span className="pv-tab">{d.app.sections.agent}</span>
        <span className="pv-net"><span className="dot" />{d.app.network.bsc}</span>
      </div>
      <div className="pv-body">
        <div className="pv-panel">
          <div className="pv-row"><span>{d.app.trade.pay}</span><span className="pv-token">BNB</span></div>
          <div className="pv-amount mono">0.00</div>
          <div className="pv-swap" />
          <div className="pv-row"><span>{d.app.trade.receive}</span><span className="pv-token">USDT</span></div>
          <div className="pv-amount mono pv-dim">0.00</div>
          <div className="pv-route"><span>{d.app.trade.route}</span><span className="mono">{d.app.trade.routeValue}</span></div>
          <div className="pv-btn">{d.app.trade.swap}</div>
        </div>
        <div className="pv-side">
          <div className="pv-k">{d.app.overview.private}</div>
          <div className="pv-bars">{Array.from({ length: 7 }, (_, i) => <span key={i} style={{ width: `${92 - i * 11}%` }} />)}</div>
          <div className="pv-k">{d.privacy.protected}</div>
          <ul className="pv-list">{d.privacy.protectedItems.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </div>
      <figcaption className="pv-cap">{d.hero.previewNote}</figcaption>
    </figure>
  );
}

function Move({ k, tone }: { k: 'in' | 'inside' | 'out'; tone: 'light' | 'dark' | 'blue' }) {
  const { d } = useI18n();
  const m = d.moves[k];
  return (
    <Reveal as="section" className={`move move-${tone}`}>
      <div className="move-copy">
        <h3 className="move-title display">{m.title}</h3>
        <p className="move-body">{m.body}</p>
        <p className="move-note">{m.note}</p>
      </div>
      <div className="move-vis">
        <div className="seen">
          <div className="seen-k">{d.moves.youDo}</div>
          <div className="seen-v">{m.you}</div>
        </div>
      </div>
      <div className="chain-panel">
        <div className="chain-k">{d.moves.chainSees}</div>
        <div className="chain-row"><span className="chain-tag mono">tx</span><span className="mono">{m.chain}</span></div>
        <div className="chain-row chain-ghost" aria-hidden="true"><span className="chain-tag mono">tx</span><span className="chain-blur" /></div>
        <div className="chain-row chain-ghost" aria-hidden="true"><span className="chain-tag mono">tx</span><span className="chain-blur" /></div>
      </div>
      <div className="move-word display" aria-hidden="true">{m.word}</div>
    </Reveal>
  );
}

// Random hex digits; those that fall inside the words are lit. Drawn once, from a canvas mask.
const HEX_COLS = 220;
const HEX_ROW = 34; // character rows per line of words
function HexArt({ lines }: { lines: string[] }) {
  const [rows, setRows] = useState<[string, boolean][][]>([]);
  const key = lines.join('|');
  useEffect(() => {
    let live = true;
    const draw = () => {
      const rowsN = lines.length * HEX_ROW;
      const c = document.createElement('canvas');
      c.width = HEX_COLS;
      c.height = rowsN;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      // A character cell is about 0.6 as wide as it is tall: stretch the words to compensate.
      const sx = 1 / 0.6;
      g.textBaseline = 'middle';
      lines.forEach((ln, i) => {
        let size = HEX_ROW * 1.15;
        const font = (px: number) => `700 ${px}px 'Funnel Display Variable', 'PingFang SC', 'Noto Sans SC', sans-serif`;
        g.font = font(size);
        const w = g.measureText(ln).width * sx;
        if (w > HEX_COLS - 4) size *= (HEX_COLS - 4) / w;
        g.font = font(size);
        g.setTransform(sx, 0, 0, 1, 2, 0);
        g.fillText(ln, 0, i * HEX_ROW + HEX_ROW / 2);
        g.setTransform(1, 0, 0, 1, 0, 0);
      });
      const px = g.getImageData(0, 0, HEX_COLS, rowsN).data;
      const hex = '0123456789abcdef';
      const out: [string, boolean][][] = [];
      for (let y = 0; y < rowsN; y++) {
        const runs: [string, boolean][] = [];
        for (let x = 0; x < HEX_COLS; x++) {
          const on = px[(y * HEX_COLS + x) * 4 + 3] > 96;
          const ch = hex[(Math.random() * 16) | 0];
          const last = runs[runs.length - 1];
          if (last && last[1] === on) last[0] += ch;
          else runs.push([ch, on]);
        }
        out.push(runs);
      }
      if (live) setRows(out);
    };
    (document.fonts?.ready ?? Promise.resolve()).then(draw);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <div className="hex">
      <span className="sr-only">{lines.join(' ')}</span>
      <pre aria-hidden="true">
        {rows.map((r, i) => (
          <div key={i}>{r.map(([t, on], j) => (on ? <b key={j}>{t}</b> : <span key={j}>{t}</span>))}</div>
        ))}
      </pre>
    </div>
  );
}

function FeeLine() {
  const { d, lang } = useI18n();
  const [fees, setFees] = useState<{ shield: number; unshield: number } | null | 'error'>(null);
  useEffect(() => {
    let live = true;
    readRailgunFees().then((f) => live && setFees(f)).catch(() => live && setFees('error'));
    return () => { live = false; };
  }, []);
  if (fees === null) return <p className="fee-line">{d.privacy.feeLoading}</p>;
  if (fees === 'error') return <p className="fee-line">{d.privacy.feeError}</p>;
  const l = locale(lang);
  return <p className="fee-line" data-testid="fee-line">{fmt(d.privacy.feeLive, { shield: bpsToPct(fees.shield, l), unshield: bpsToPct(fees.unshield, l) })}</p>;
}

function Faq() {
  const { d } = useI18n();
  return (
    <section id="faq" className="faq">
      <h2 className="display faq-title">{d.faq.title}</h2>
      <div className="faq-list">
        {d.faq.items.map((it) => (
          <details key={it.q} className="faq-item">
            <summary><span>{it.q}</span><span className="faq-plus" aria-hidden="true" /></summary>
            <p>{it.a}</p>
          </details>
        ))}
        <a className="faq-more" href="/docs/README.md" target="_blank" rel="noreferrer">{d.faq.more} →</a>
      </div>
    </section>
  );
}

export default function Landing() {
  const { d } = useI18n();
  return (
    <div className="landing">
      <Header />
      <main>
        <section className="hero">
          <VeilBackdrop />
          <div className="hero-mark" aria-hidden="true"><LogoMark size={400} color="#1a1014" /></div>
          <div className="hero-copy">
            <h1 className="display hero-title">
              <span>{d.hero.title1}</span>
              <span className="hero-accent">{d.hero.title2}</span>
            </h1>
            <p className="hero-lead">{d.hero.lead}</p>
            <div className="hero-ctas">
              <Link to="/app" className="btn btn-primary">{d.hero.cta}</Link>
              <a href="#how" className="btn btn-ghost">{d.hero.secondary}</a>
            </div>
          </div>
          <Preview />
        </section>

        <section id="how" className="moves">
          <Reveal className="moves-head">
            <p className="kicker">{d.moves.kicker}</p>
            <h2 className="display section-title">{d.moves.title}</h2>
            <p className="section-lead">{d.moves.lead}</p>
          </Reveal>
          <Move k="in" tone="dark" />
          <Move k="inside" tone="dark" />
          <Move k="out" tone="dark" />
        </section>

        <section id="privacy" className="privacy">
          <Reveal className="privacy-head">
            <p className="kicker">{d.privacy.kicker}</p>
            <h2 className="display section-title">{d.privacy.title}</h2>
            <p className="section-lead">{d.privacy.lead}</p>
          </Reveal>
          <HexArt lines={d.privacy.hexLines} />
          <dl className="facts">
            {d.privacy.facts.map((f) => (
              <div key={f.k} className="fact">
                <dt>{f.k}</dt>
                <dd>{f.v}</dd>
              </div>
            ))}
          </dl>
          <div className="ledger">
            <Reveal className="ledger-col ledger-public">
              <h3>{d.privacy.public}</h3>
              <ul>{d.privacy.publicItems.map((x) => <li key={x}>{x}</li>)}</ul>
            </Reveal>
            <Reveal className="ledger-col ledger-protected">
              <h3>{d.privacy.protected}</h3>
              <ul>{d.privacy.protectedItems.map((x) => <li key={x}>{x}</li>)}</ul>
            </Reveal>
          </div>
          <p className="foundation-k">{d.privacy.foundation}</p>
          <div className="foundation">
            {(['zk', 'audit', 'poi'] as const).map((k) => (
              <Reveal key={k} className="found">
                <h3>{d.privacy.items[k].title}</h3>
                <p>{d.privacy.items[k].body}</p>
              </Reveal>
            ))}
          </div>
          <FeeLine />
          <p className="fee-line fee-muted">{d.privacy.notQuantum}</p>
        </section>

        <section id="agent" className="agent">
          <Reveal className="agent-head">
            <p className="kicker">{d.agentSection.kicker}</p>
            <h2 className="display section-title">
              <span>{d.agentSection.title1}</span>
              <span>{d.agentSection.title2}</span>
            </h2>
            <p className="section-lead">{d.agentSection.lead}</p>
          </Reveal>
          <div className="perm-grid">
            {([['buy', true], ['sell', true], ['withdraw', false], ['limits', false]] as const).map(([k, ok]) => (
              <Reveal key={k} className={`perm ${ok ? 'perm-ok' : 'perm-locked'}`}>
                <h3>{d.agentSection[k]}</h3>
                <div className="toggle" aria-hidden="true"><span /></div>
                <p>{ok ? d.agentSection.allowed : d.agentSection.locked}</p>
              </Reveal>
            ))}
          </div>
          <p className="agent-note">{d.agentSection.note}</p>
        </section>

        <Faq />

        <section className="final">
          <VeilBackdrop />
          <div className="final-row">
            <h2 className="display final-title">
              <span>{d.cta.title1}</span>
              <span className="hero-accent">{d.cta.title2}</span>
            </h2>
            <Link to="/app" className="btn btn-primary">{d.cta.button}</Link>
          </div>
          <div className="final-word display" aria-hidden="true">VEILORA</div>
        </section>
      </main>
      <footer className="lf">
        <Logo size={24} />
        <p>{d.footer.built}</p>
        <p className="lf-risk">{d.footer.risk}</p>
        <div className="lf-links">
          <a href="/docs/SECURITY.md" target="_blank" rel="noreferrer">{d.footer.security}</a>
          <a href="/docs/README.md" target="_blank" rel="noreferrer">{d.footer.docs}</a>
        </div>
      </footer>
    </div>
  );
}
