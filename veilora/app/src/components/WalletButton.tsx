import { useState } from 'react';
import { useBalance, useConnect, useConnection, useConnectors, useDisconnect } from 'wagmi';
import { useI18n, locale } from '../i18n';
import { Modal } from './Modal';
import { fmtAmount, short } from '../lib/format';
import { addressUrl } from '../config/chains';
import { errorText, isUserRejection } from '../state/txs';

export function WalletButton() {
  const { d, lang } = useI18n();
  const { address, chainId, status } = useConnection();
  const connectors = useConnectors();
  const { connectAsync, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const bal = useBalance({ address, chainId: chainId === 97 ? 97 : 56, query: { enabled: !!address, refetchInterval: 15_000 } });
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  const hasInjected = typeof window !== 'undefined' && 'ethereum' in window;
  const injected = connectors.find((c) => c.type === 'injected');
  const wc = connectors.find((c) => c.type === 'walletConnect');

  const connect = async (c: (typeof connectors)[number] | undefined) => {
    setErr('');
    if (!c) return;
    try {
      await connectAsync({ connector: c });
      setOpen(false);
    } catch (e) {
      setErr(isUserRejection(e) ? d.app.tx.rejected : errorText(e));
    }
  };

  if (status === 'connected' && address) {
    return (
      <>
        <button type="button" className="wallet-btn is-on" onClick={() => setOpen(true)} data-testid="wallet-connected">
          <span className="wallet-dot" />
          <span className="mono">{short(address)}</span>
        </button>
        {open && (
          <Modal title={d.app.wallet.balance} onClose={() => setOpen(false)}>
            <div className="wallet-sheet">
              <div className="mono wallet-addr">{address}</div>
              <div className="wallet-bal">
                {bal.data ? `${fmtAmount(bal.data.value, bal.data.decimals, locale(lang))} ${bal.data.symbol}` : d.app.common.loading}
              </div>
              <div className="row-gap">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void navigator.clipboard?.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                  {copied ? d.app.wallet.copied : d.app.wallet.copy}
                </button>
                <a className="btn btn-ghost btn-sm" href={addressUrl(chainId ?? 56, address)} target="_blank" rel="noreferrer">{d.app.wallet.viewExplorer}</a>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => { disconnect(); setOpen(false); }}>{d.app.wallet.disconnect}</button>
              </div>
            </div>
          </Modal>
        )}
      </>
    );
  }

  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)} disabled={isPending} data-testid="wallet-connect">
        {isPending ? d.app.wallet.connecting : d.app.wallet.connect}
      </button>
      {open && (
        <Modal title={d.app.wallet.choose} onClose={() => setOpen(false)}>
          <div className="wallet-options">
            <button type="button" className="wallet-opt" onClick={() => connect(injected)} disabled={!hasInjected || isPending} data-testid="connect-injected">
              <strong>{d.app.wallet.injected}</strong>
              <span>{hasInjected ? d.app.wallet.injectedHint : d.app.wallet.noInjected}</span>
            </button>
            <button type="button" className="wallet-opt" onClick={() => connect(wc)} disabled={!wc || isPending}>
              <strong>{d.app.wallet.walletConnect}</strong>
              <span>{wc ? d.app.wallet.walletConnectHint : d.app.wallet.walletConnectMissing}</span>
            </button>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <p className="hint">{d.app.wallet.never}</p>
        </Modal>
      )}
    </>
  );
}
