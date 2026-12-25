import { useState } from 'react';
import { formatUnits, isAddress } from 'viem';
import { useConnection, useSendTransaction } from 'wagmi';
import { AmountField, Card, Gate, KV, PageHead, TokenSelect } from '../../components/ui';
import { fmt, locale, useI18n } from '../../i18n';
import { TOKENS } from '../../config/tokens';
import { fmtAmount, parseAmount } from '../../lib/format';
import { bpsToPct } from '../../lib/railgunFees';
import { usePrivacy } from '../../state/privacy';
import { spendable } from '../../railgun/balances';
import { WBNB, proveUnshield, railgunFee } from '../../railgun/transact';
import { errorText, isUserRejection, useTxs } from '../../state/txs';

// "BNB" here means: unshield WBNB and receive native BNB. WBNB itself can also be withdrawn as is.
const OUT_TOKENS = TOKENS[56];

function WithdrawForm() {
  const { d, lang } = useI18n();
  const l = locale(lang);
  const { address } = useConnection();
  const { account, engine, balances } = usePrivacy();
  const { track, txs } = useTxs();
  const { sendTransactionAsync } = useSendTransaction();
  const [to, setTo] = useState('');
  const [tokenAddr, setTokenAddr] = useState<string>(OUT_TOKENS[0].address);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState<'' | 'prove' | 'send'>('');
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  void balances;

  const token = OUT_TOKENS.find((t) => t.address === tokenAddr)!;
  const poolAddr = token.native ? WBNB : token.address;
  const have = spendable(account?.walletId, poolAddr);
  const amount = parseAmount(input, token.decimals);
  const feeBps = engine.state === 'ready' ? engine.feesBps.unshield : null;
  const fee = amount && feeBps !== null ? railgunFee(amount, feeBps) : null;
  const toValid = isAddress(to, { strict: false });
  const toInvalid = to && !toValid ? d.app.withdraw.invalidAddress : undefined;
  const amountInvalid = !input ? undefined : amount === null || amount === 0n ? d.app.errors.amount : amount > have ? d.app.errors.tooMuch : undefined;
  const toConnected = toValid && address && to.toLowerCase() === address.toLowerCase();
  // Deposits from this browser, to warn when a withdrawal mirrors one of them.
  const mirrors = !!amount && txs.some((t) => t.kind === 'shield' && t.label.includes(` ${input} `));

  const withdraw = async () => {
    if (!account || !amount || !toValid) return;
    setMsg(null);
    setBusy('prove');
    setPct(0);
    try {
      const { tx } = await proveUnshield(account.walletId, account.encryptionKey, to, { address: poolAddr, native: !!token.native }, amount, true, setPct);
      setBusy('send');
      const hash = await sendTransactionAsync({ ...tx, chainId: 56 });
      const status = await track({ hash, chainId: 56, kind: 'unshield', label: `${d.app.withdraw.withdraw} ${input} ${token.symbol}` });
      setMsg(status === 'success' ? { kind: 'ok', text: d.app.withdraw.done } : { kind: 'bad', text: d.app.tx.failed });
      if (status === 'success') setInput('');
    } catch (e) {
      setMsg({ kind: 'bad', text: isUserRejection(e) ? d.app.tx.rejected : fmt(d.app.errors.generic, { message: errorText(e) }) });
    } finally {
      setBusy('');
    }
  };

  return (
    <Card>
      <div className="form">
        <div className="field">
          <label className="label" htmlFor="wd-to">{d.app.withdraw.to}</label>
          <input id="wd-to" className="input mono" placeholder="0x…" value={to} onChange={(e) => setTo(e.target.value.trim())} aria-invalid={!!toInvalid} spellCheck={false} autoComplete="off" />
          {toInvalid ? <span className="err" role="alert">{toInvalid}</span> : <span className="hint">{d.app.withdraw.toHint}</span>}
          {address && <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setTo(address)}>{d.app.withdraw.useConnected}</button>}
        </div>
        {toConnected && <p className="note note-warn">{d.app.withdraw.connectedWarn}</p>}
        <TokenSelect id="wd-token" label={d.app.withdraw.token} tokens={OUT_TOKENS} value={tokenAddr} onChange={(a) => { setTokenAddr(a); setInput(''); }} />
        <AmountField id="wd-amount" label={d.app.withdraw.amount} value={input} onChange={setInput} suffix={token.symbol} invalid={amountInvalid}
          onMax={() => setInput(formatUnits(have, token.decimals))}
          hint={`${d.app.overview.spendable}: ${fmtAmount(have, token.decimals, l)} ${token.native ? 'WBNB' : token.symbol}`} />
        {mirrors && <p className="note note-warn">{d.app.withdraw.sameAmountWarn}</p>}
        <div className="summary">
          <KV k={fmt(d.app.withdraw.fee, { bps: feeBps === null ? '…' : bpsToPct(feeBps, l) })} v={fee === null ? '—' : `${fmtAmount(fee, token.decimals, l)} ${token.symbol}`} />
          <KV strong k={d.app.withdraw.receive} v={amount && fee !== null ? `${fmtAmount(amount - fee, token.decimals, l)} ${token.symbol}` : '—'} />
        </div>
        <p className="note note-warn">{d.app.withdraw.lead}</p>
        <p className="hint">{d.app.trade.ownWalletHint}</p>
        <button type="button" className="btn btn-primary btn-block" disabled={!amount || !!amountInvalid || !toValid || !!busy} onClick={withdraw} data-testid="withdraw">
          {busy === 'prove' ? fmt(d.app.withdraw.proving, { pct: `${Math.round(pct * 100)}%` }) : busy === 'send' ? d.app.trade.sending : d.app.withdraw.withdraw}
        </button>
        {busy === 'prove' && <div className="progress" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct * 100}%` }} /></div>}
        {msg && <p className={msg.kind === 'ok' ? 'note' : 'err'} role="status">{msg.text}</p>}
      </div>
    </Card>
  );
}

export default function Withdraw() {
  const { d } = useI18n();
  return (
    <>
      <PageHead title={d.app.withdraw.title} lead={d.app.withdraw.lead} />
      <div className="narrow">
        <Gate chain={56} privateAccount>
          <WithdrawForm />
        </Gate>
      </div>
    </>
  );
}
