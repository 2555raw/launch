import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { Logo } from '../../components/Logo';
import { LangMenu } from '../../components/LangMenu';
import { WalletButton } from '../../components/WalletButton';
import { NetworkBadge } from '../../components/NetworkBadge';
import { Toasts } from '../../components/Toasts';
import { useI18n } from '../../i18n';
import { PrivacyProvider, usePrivacy } from '../../state/privacy';
import { TxProvider } from '../../state/txs';
import Overview from './Overview';
import Deposit from './Deposit';
import Trade from './Trade';
import Withdraw from './Withdraw';
import Activity from './Activity';
import Agent from './Agent';
import Settings from './Settings';
import '../../styles/app.css';

const NAV = [
  ['', 'overview', 'M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-11h6V4h-6z'],
  ['deposit', 'deposit', 'M12 4v12m0 0l-5-5m5 5l5-5M5 20h14'],
  ['trade', 'trade', 'M7 7h11l-3-3m3 13H6l3 3'],
  ['withdraw', 'withdraw', 'M12 20V8m0 0l-5 5m5-5l5 5M5 4h14'],
  ['activity', 'activity', 'M4 12h4l3 7 4-14 3 7h2'],
  ['agent', 'agent', 'M9 3h6v4H9zM5 9h14v10H5zm4 4h.01M15 13h.01M9 17h6'],
  ['settings', 'settings', 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14.5 3h-5l-.4 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2l.4 2.6h5l.4-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'],
] as const;

function EngineBar() {
  const { d } = useI18n();
  const { engine, scan, startEngine } = usePrivacy();
  useEffect(() => {
    void startEngine();
  }, [startEngine]);
  if (engine.state === 'ready') {
    const syncing = scan && scan.progress < 1 && scan.status !== 'Complete';
    return (
      <span className={`chip ${syncing ? 'chip-blue' : 'chip-ok'}`} data-testid="engine-status" data-state="ready">
        <span className="dot" />
        {syncing ? d.app.engine.scanning.replace('{pct}', `${Math.round(scan.progress * 100)}%`) : d.app.engine.ready}
      </span>
    );
  }
  if (engine.state === 'error')
    return (
      <button type="button" className="chip chip-bad" onClick={() => void startEngine()} title={engine.message} data-testid="engine-status" data-state="error">
        {d.app.engine.retry}
      </button>
    );
  return <span className="chip chip-blue" data-testid="engine-status" data-state="starting"><span className="dot" />{d.app.engine.starting}</span>;
}

function Shell() {
  const { d } = useI18n();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [loc.pathname]);
  return (
    <div className="app">
      <aside className={`side ${menu ? 'is-open' : ''}`}>
        <Link to="/" className="side-logo" aria-label={d.nav.home}><Logo size={28} /></Link>
        <nav aria-label={d.app.title}>
          {NAV.map(([path, key, icon]) => (
            <NavLink key={key} to={`/app${path ? `/${path}` : ''}`} end={!path} className="side-link" data-testid={`nav-${key}`}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
              <span>{d.app.sections[key]}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot"><NetworkBadge /></div>
      </aside>
      <div className="main">
        <header className="top">
          <button type="button" className="icon-btn top-menu" data-testid="menu" aria-expanded={menu} aria-label={menu ? d.nav.close : d.nav.menu} onClick={() => setMenu((m) => !m)}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={menu ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
          </button>
          <EngineBar />
          <div className="top-right">
            <LangMenu />
            <WalletButton />
          </div>
        </header>
        <main className="content">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="deposit" element={<Deposit />} />
            <Route path="trade" element={<Trade />} />
            <Route path="withdraw" element={<Withdraw />} />
            <Route path="activity" element={<Activity />} />
            <Route path="agent" element={<Agent />} />
            <Route path="settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
      <Toasts />
    </div>
  );
}

export default function AppShell() {
  return (
    <TxProvider>
      <PrivacyProvider>
        <Shell />
      </PrivacyProvider>
    </TxProvider>
  );
}
