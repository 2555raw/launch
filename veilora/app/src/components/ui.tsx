import { useState, type ReactNode } from 'react';
import { NonDeterministicSignatureError } from '../railgun/account';
import { errorText, isUserRejection } from '../state/txs';
import { short } from '../lib/format';
import { useConnection, useSwitchChain } from 'wagmi';
import { fmt, useI18n } from '../i18n';
import type { Token } from '../config/tokens';
import { usePrivacy } from '../state/privacy';
import { chainName } from './NetworkBadge';
import { WalletButton } from './WalletButton';

export function Card({ title, children, actions, className = '', ...rest }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string; 'data-testid'?: string }) {
  return (
    <section className={`card ${className}`} {...rest}>
      {(title || actions) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div className="card-actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1 className="display">{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </header>
  );
}

export function TokenSelect({ id, tokens, value, onChange, label }: { id: string; tokens: Token[]; value: string; onChange: (a: string) => void; label: string }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {tokens.map((t) => (
          <option key={t.address} value={t.address}>{t.symbol} · {t.name}</option>
        ))}
      </select>
    </div>
  );
}

export function AmountField({ id, label, value, onChange, onMax, invalid, hint, suffix }: { id: string; label: string; value: string; onChange: (v: string) => void; onMax?: () => void; invalid?: string; hint?: ReactNode; suffix?: string }) {
  const { d } = useI18n();
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <div className="amount">
        <input id={id} className="input mono amount-input" inputMode="decimal" autoComplete="off" placeholder="0.0" value={value} aria-invalid={!!invalid} aria-describedby={invalid ? `${id}-err` : undefined} onChange={(e) => onChange(e.target.value)} />
        {suffix && <span className="amount-suffix">{suffix}</span>}
        {onMax && <button type="button" className="btn btn-ghost btn-sm" onClick={onMax}>{d.app.deposit.max}</button>}
      </div>
      {invalid ? <span id={`${id}-err`} className="err" role="alert">{invalid}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function KV({ k, v, strong }: { k: ReactNode; v: ReactNode; strong?: boolean }) {
  return (
    <div className={`kv ${strong ? 'kv-strong' : ''}`}>
      <span>{k}</span>
      <span className="mono">{v}</span>
    </div>
  );
}

/** Shows what is missing before a page can work: a wallet, the right chain, the private account. */
export function Gate({ chain, privateAccount, children }: { chain?: 56 | 97; privateAccount?: boolean; children: ReactNode }) {
  const { d } = useI18n();
  const { status, chainId } = useConnection();
  const { switchChain, isPending } = useSwitchChain();
  const { account } = usePrivacy();
  if (status !== 'connected')
    return (
      <Card className="gate" data-testid="gate-connect">
        <p>{d.app.overview.connectFirst}</p>
        <WalletButton />
        <p className="hint">{d.app.wallet.never}</p>
      </Card>
    );
  if (chain && chainId !== chain)
    return (
      <Card className="gate">
        <p>{fmt(d.app.errors.wrongChain, { name: chainName(chain, d) })}</p>
        <button type="button" className="btn btn-primary" onClick={() => switchChain({ chainId: chain })} disabled={isPending} data-testid="gate-switch">
          {isPending ? d.app.network.switching : fmt(d.app.network.switch, { name: chainName(chain, d) })}
        </button>
        {chain === 56 && <p className="hint">{d.app.network.privateOnlyMainnet}</p>}
      </Card>
    );
  if (privateAccount && !account) return <AccountCard />;
  return <>{children}</>;
}


export function AccountCard() {
  const { d } = useI18n();
  const { account, known, open, engine, lock } = usePrivacy();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [mode, setMode] = useState<'new' | 'restore' | null>(known ? 'new' : null);

  if (account)
    return (
      <Card title={d.app.account.title} actions={<button type="button" className="btn btn-ghost btn-sm" onClick={lock}>{d.app.account.lock}</button>}>
        <KV k={d.app.account.address} v={<span title={account.railgunAddress} data-testid="railgun-address">{short(account.railgunAddress, 8)}</span>} />
      </Card>
    );

  const go = async (m: 'new' | 'restore') => {
    setErr('');
    setBusy(true);
    try {
      await open(m);
    } catch (e) {
      if (e instanceof NonDeterministicSignatureError) setErr(d.app.account.nondeterministic);
      else if (isUserRejection(e)) setErr(d.app.tx.rejected);
      else setErr(fmt(d.app.errors.generic, { message: errorText(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={d.app.account.title} className="account-card">
      <p>{d.app.account.intro}</p>
      {engine.state === 'error' && <p className="note note-bad">{fmt(d.app.engine.error, { message: engine.message })}</p>}
      {!known && mode === null ? (
        <div className="stack">
          <p className="strong">{d.app.account.restoreQ}</p>
          <div className="row-gap">
            <button type="button" className="btn btn-light" onClick={() => setMode('restore')} data-testid="account-restore">{d.app.account.restoreYes}</button>
            <button type="button" className="btn btn-light" onClick={() => setMode('new')} data-testid="account-new">{d.app.account.restoreNo}</button>
          </div>
        </div>
      ) : (
        <div className="stack">
          {mode === 'restore' && <p className="hint">{d.app.account.restoreNote}</p>}
          {!known && <p className="hint">{d.app.account.signTwice}</p>}
          <button type="button" className="btn btn-primary" onClick={() => go(mode ?? 'new')} disabled={busy} data-testid="open-account">
            {busy ? d.app.account.signing : d.app.account.sign}
          </button>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <p className="hint">{d.app.wallet.never}</p>
    </Card>
  );
}
