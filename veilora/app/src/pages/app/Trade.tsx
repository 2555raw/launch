import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { useSendTransaction } from 'wagmi';
import { AmountField, Card, Gate, KV, PageHead, TokenSelect } from '../../components/ui';
import { fmt, locale, useI18n } from '../../i18n';
import { TOKENS } from '../../config/tokens';
import { fmtAmount, parseAmount } from '../../lib/format';
import { usePrivacy } from '../../state/privacy';
import { spendable } from '../../railgun/balances';
import { provePrivateSwap, quotePrivateSwap, type SwapPlan } from '../../railgun/transact';
import { errorText, isUserRejection, useTxs } from '../../state/txs';
import { getDefaultSlippage } from './Settings';

// Inside the pool native BNB is held as WBNB, so the private side trades BEP-20 tokens only.
const POOL_TOKENS = TOKENS[56].filter((t) => !t.native);
const QUOTE_TTL = 30_000;

function TradeForm() {
  const { d, lang } = useI18n();
  const l = locale(lang);
  const { account, balances } = usePrivacy();
  const { track } = useTxs();
  const { sendTransactionAsync } = useSendTransaction();
  const [sell, setSell] = useState<string>(POOL_TOKENS[0].address);
  const [buy, setBuy] = useState<string>(POOL_TOKENS[1].address);
  const [input, setInput] = useState('');
  const [slippage, setSlippage] = useState(getDefaultSlippage());
  const [plan, setPlan] = useState<{ plan: SwapPlan; at: number } | null>(null);
  const [busy, setBusy] = useState<'' | 'quote' | 'prove' | 'send'>('');
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const sellT = POOL_TOKENS.find((t) => t.address === sell)!;
  const buyT = POOL_TOKENS.find((t) => t.address === buy)!;
  const have = spendable(account?.walletId, sell);
  void balances; // re-render on balance updates
  const amount = parseAmount(input, sellT.decimals);
  const invalid = !input ? undefined : amount === null || amount === 0n ? d.app.errors.amount : amount > have ? d.app.errors.tooMuch : undefined;
  const same = sell === buy;
  const stale = plan && now - plan.at > QUOTE_TTL;

  useEffect(() => setPlan(null), [sell, buy, input, slippage]);

  const quote = async () => {
    if (!account || !amount) return;
    setMsg(null);
    setBusy('quote');
    try {
      const p = await quotePrivateSwap(account.railgunAddress, { token: sell, decimals: sellT.decimals, amount }, { token: buy, decimals: buyT.decimals }, Math.round(slippage * 100));
      setPlan({ plan: p, at: Date.now() });
    } catch (e) {
      const t = errorText(e);
      setMsg({ kind: 'bad', text: /liquidity/i.test(t) ? d.app.trade.noLiquidity : /network|5\d\d|fetch|ECONN|timeout/i.test(t) ? d.app.trade.apiDown : fmt(d.app.errors.generic, { message: t }) });
    } finally {
      setBusy('');
    }
  };

  const swap = async () => {
    if (!account || !plan) return;
    setMsg(null);
    setBusy('prove');
    setPct(0);
    try {
      const { tx } = await provePrivateSwap(account.walletId, account.encryptionKey, plan.plan, true, (f) => setPct(f));
      setBusy('send');
      const hash = await sendTransactionAsync({ ...tx, chainId: 56 });
      const status = await track({ hash, chainId: 56, kind: 'swap', label: `${input} ${sellT.symbol} → ${buyT.symbol}` });
      setMsg(status === 'success' ? { kind: 'ok', text: d.app.trade.done } : { kind: 'bad', text: d.app.tx.failed });
      if (status === 'success') { setInput(''); setPlan(null); }
    } catch (e) {
      setMsg({ kind: 'bad', text: isUserRejection(e) ? d.app.tx.rejected : fmt(d.app.errors.generic, { message: errorText(e) }) });
    } finally {
      setBusy('');
    }
  };

  return (
    <Card>
      <div className="form">
        <div className="grid-2 tight">
          <TokenSelect id="sw-sell" label={d.app.trade.pay} tokens={POOL_TOKENS} value={sell} onChange={setSell} />
          <TokenSelect id="sw-buy" label={d.app.trade.receive} tokens={POOL_TOKENS} value={buy} onChange={setBuy} />
        </div>
        <AmountField id="sw-amount" label={d.app.trade.pay} value={input} onChange={setInput} suffix={sellT.symbol} invalid={same ? d.app.trade.sameToken : invalid}
          onMax={() => setInput(formatUnits(have, sellT.decimals))}
          hint={have === 0n ? fmt(d.app.trade.noSpendable, { token: sellT.symbol }) : `${d.app.overview.spendable}: ${fmtAmount(have, sellT.decimals, l)} ${sellT.symbol}`} />
        <div className="field">
          <span className="label" id="slip-l">{d.app.trade.slippage}</span>
          <div className="row-gap" role="group" aria-labelledby="slip-l">
            {[0.5, 1, 2].map((s) => (
              <button key={s} type="button" className={`btn btn-ghost btn-sm ${slippage === s ? 'is-on' : ''}`} aria-pressed={slippage === s} onClick={() => setSlippage(s)}>{new Intl.NumberFormat(l, { style: 'percent', maximumFractionDigits: 1 }).format(s / 100)}</button>
            ))}
          </div>
        </div>
        <div className="summary">
          <KV k={d.app.trade.route} v={d.app.trade.routeValue} />
          <KV strong k={d.app.trade.receive} v={plan ? `${fmtAmount(plan.plan.expectedOut, buyT.decimals, l)} ${buyT.symbol}` : '—'} />
          <KV k={d.app.trade.min} v={plan ? `${fmtAmount(plan.plan.minOut, buyT.decimals, l)} ${buyT.symbol}` : '—'} />
        </div>
        <fieldset className="submit-with">
          <legend className="label">{d.app.trade.submitWith}</legend>
          <label className="radio is-disabled"><input type="radio" name="via" disabled /><span><strong>{d.app.trade.broadcaster}</strong><small>{d.app.trade.broadcasterOff}</small></span></label>
          <label className="radio"><input type="radio" name="via" defaultChecked /><span><strong>{d.app.trade.ownWallet}</strong><small>{d.app.trade.ownWalletHint}</small></span></label>
        </fieldset>
        {stale && <p className="note note-warn">{d.app.trade.quoteExpired}</p>}
        {!plan || stale ? (
          <button type="button" className="btn btn-primary btn-block" disabled={!amount || !!invalid || same || !!busy} onClick={quote} data-testid="quote">
            {busy === 'quote' ? d.app.trade.quoting : stale ? d.app.trade.requote : d.app.trade.quote}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" disabled={!!busy} onClick={swap} data-testid="swap">
            {busy === 'prove' ? fmt(d.app.trade.proving, { pct: `${Math.round(pct * 100)}%` }) : busy === 'send' ? d.app.trade.sending : d.app.trade.swap}
          </button>
        )}
        {busy === 'prove' && <div className="progress" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct * 100}%` }} /></div>}
        {msg && <p className={msg.kind === 'ok' ? 'note' : 'err'} role="status">{msg.text}</p>}
      </div>
    </Card>
  );
}

export default function Trade() {
  const { d } = useI18n();
  return (
    <>
      <PageHead title={d.app.trade.title} lead={d.app.trade.lead} />
      <div className="narrow">
        <Gate chain={56} privateAccount>
          <TradeForm />
        </Gate>
      </div>
    </>
  );
}
