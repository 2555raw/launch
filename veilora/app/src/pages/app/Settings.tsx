import { useState } from 'react';
import localforage from 'localforage';
import { Card, PageHead } from '../../components/ui';
import { LANG_ORDER, fmt, locale, useI18n } from '../../i18n';
import { env } from '../../config/env';
import { usePrivacy } from '../../state/privacy';
import { shutdownEngine } from '../../railgun/engine';

const SLIP_KEY = 'veilora:slippage';
export const getDefaultSlippage = () => {
  const v = Number(localStorage.getItem(SLIP_KEY));
  return [0.5, 1, 2].includes(v) ? v : 1;
};

export default function Settings() {
  const { d, lang, setLang } = useI18n();
  const { lock } = usePrivacy();
  const [slip, setSlip] = useState(getDefaultSlippage());
  const [cleared, setCleared] = useState(false);

  const forget = async () => {
    lock();
    await shutdownEngine().catch(() => undefined);
    await localforage.clear().catch(() => undefined);
    await new Promise<void>((res) => {
      const r = indexedDB.deleteDatabase('veilora-railgun');
      r.onsuccess = r.onerror = r.onblocked = () => res();
    });
    for (const k of Object.keys(localStorage)) if (k.startsWith('veilora:railgun:') || k === 'veilora:txs') localStorage.removeItem(k);
    setCleared(true);
  };

  return (
    <>
      <PageHead title={d.app.settings.title} />
      <div className="narrow stack">
        <Card title={d.app.settings.language}>
          <div className="row-gap" role="group" aria-label={d.app.settings.language}>
            {LANG_ORDER.map((l) => (
              <button key={l} type="button" className={`btn btn-ghost btn-sm ${lang === l ? 'is-on' : ''}`} aria-pressed={lang === l} onClick={() => setLang(l)}>{d.lang[l]}</button>
            ))}
          </div>
        </Card>
        <Card title={d.app.settings.slippage}>
          <div className="row-gap" role="group" aria-label={d.app.settings.slippage}>
            {[0.5, 1, 2].map((s) => (
              <button key={s} type="button" className={`btn btn-ghost btn-sm ${slip === s ? 'is-on' : ''}`} aria-pressed={slip === s} onClick={() => { setSlip(s); localStorage.setItem(SLIP_KEY, String(s)); }}>
                {new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 }).format(s / 100)}
              </button>
            ))}
          </div>
        </Card>
        <Card title={d.app.settings.rpc}>
          <ul className="plain mono small">{[...env.bscRpc, ...env.bscTestnetRpc].map((u) => <li key={u}>{u}</li>)}</ul>
        </Card>
        <Card title={d.app.settings.poi}>
          <ul className="plain mono small">{env.poiNodes.map((u) => <li key={u}>{u}</li>)}</ul>
        </Card>
        <Card title={d.app.settings.clear}>
          <p className="hint">{d.app.settings.clearHint}</p>
          <button type="button" className="btn btn-danger" onClick={forget}>{d.app.settings.clear}</button>
          {cleared && <p className="note" role="status">{d.app.settings.cleared}</p>}
        </Card>
        <Card title={d.app.settings.about}>
          <p className="hint">{fmt(d.app.settings.version, { v: __APP_VERSION__ })}</p>
        </Card>
      </div>
    </>
  );
}
