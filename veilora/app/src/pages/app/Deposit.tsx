import { useMemo, useState } from 'react';
import { erc20Abi, formatUnits, maxUint256 } from 'viem';
import { useBalance, useConnection, useReadContract, useSendTransaction, useSignMessage, useWriteContract } from 'wagmi';
import { AmountField, Card, Gate, KV, PageHead, TokenSelect } from '../../components/ui';
import { fmt, locale, useI18n } from '../../i18n';
import { TOKENS } from '../../config/tokens';
import { fmtAmount, parseAmount } from '../../lib/format';
import { bpsToPct } from '../../lib/railgunFees';
import { usePrivacy } from '../../state/privacy';
import { errorText, isUserRejection, useTxs } from '../../state/txs';
import { RAILGUN_PROXY, buildShieldBNB, buildShieldToken, railgunFee, shieldKey } from '../../railgun/transact';

// Amounts many people deposit. Using one of them makes a deposit look like many others.
const COMMON: Record<string, string[]> = { BNB: ['0.1', '0.5', '1', '5'], USDT: ['100', '500', '1000'], USDC: ['100', '500', '1000'] };
const GAS_RESERVE = 2_000_000_000_000_000n; // 0.002 BNB kept back by Max

function DepositForm() {
  const { d, lang } = useI18n();
  const l = locale(lang);
  const { address } = useConnection();
  const { account, engine } = usePrivacy();
  const { track } = useTxs();
  const { signMessageAsync } = useSignMessage();
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();
  const tokens = TOKENS[56].filter((t) => t.symbol !== 'WBNB');
  const [tokenAddr, setTokenAddr] = useState(tokens[0].address as string);
  const token = tokens.find((t) => t.address === tokenAddr)!;
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState<'' | 'approve' | 'sign' | 'shield'>('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  const native = useBalance({ address, chainId: 56, query: { enabled: !!address && !!token.native, refetchInterval: 15_000 } });
  const erc = useReadContract({ address: token.native ? undefined : token.address, abi: erc20Abi, functionName: 'balanceOf', args: [address!], chainId: 56, query: { enabled: !!address && !token.native, refetchInterval: 15_000 } });
  const allowance = useReadContract({ address: token.native ? undefined : token.address, abi: erc20Abi, functionName: 'allowance', args: [address!, RAILGUN_PROXY], chainId: 56, query: { enabled: !!address && !token.native } });
  const balance = (token.native ? native.data?.value : (erc.data as bigint | undefined)) ?? 0n;

  const amount = parseAmount(input, token.decimals);
  const feeBps = engine.state === 'ready' ? engine.feesBps.shield : null;
  const fee = amount && feeBps !== null ? railgunFee(amount, feeBps) : null;
  const invalid = useMemo(() => {
    if (!input) return undefined;
    if (amount === null || amount === 0n) return d.app.errors.amount;
    if (amount > balance) return fmt(d.app.deposit.insufficient, { token: token.symbol });
    return undefined;
  }, [input, amount, balance, token.symbol, d]);
  const needsApproval = !token.native && amount !== null && ((allowance.data as bigint | undefined) ?? 0n) < amount;

  const approve = async () => {
    setMsg(null);
    setBusy('approve');
    try {
      // Exact amount, not unlimited: an approval left behind is a standing risk.
      const hash = await writeContractAsync({ address: token.address, abi: erc20Abi, functionName: 'approve', args: [RAILGUN_PROXY, amount ?? maxUint256], chainId: 56 });
      await track({ hash, chainId: 56, kind: 'approve', label: fmt(d.app.deposit.approve, { token: token.symbol }) });
      await allowance.refetch();
    } catch (e) {
      setMsg({ kind: 'bad', text: isUserRejection(e) ? d.app.tx.rejected : fmt(d.app.errors.generic, { message: errorText(e) }) });
    } finally {
      setBusy('');
    }
  };

  const shield = async () => {
    if (!account || !amount) return;
    setMsg(null);
    try {
      setBusy('sign');
      const key = await shieldKey((m) => signMessageAsync({ message: m }));
      setBusy('shield');
      const tx = token.native ? await buildShieldBNB(account.railgunAddress, key, amount) : await buildShieldToken(account.railgunAddress, key, token.address, amount);
      const hash = await sendTransactionAsync({ ...tx, chainId: 56 });
      const status = await track({ hash, chainId: 56, kind: 'shield', label: `${d.app.deposit.shield} ${input} ${token.symbol}` });
      setMsg(status === 'success' ? { kind: 'ok', text: d.app.deposit.waitPoi } : { kind: 'bad', text: d.app.tx.failed });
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
        <TokenSelect id="dep-token" label={d.app.deposit.token} tokens={tokens} value={tokenAddr} onChange={(a) => { setTokenAddr(a); setInput(''); }} />
        <AmountField
          id="dep-amount"
          label={d.app.deposit.amount}
          value={input}
          onChange={setInput}
          suffix={token.symbol}
          invalid={invalid}
          onMax={() => {
            const max = token.native ? (balance > GAS_RESERVE ? balance - GAS_RESERVE : 0n) : balance;
            setInput(formatUnits(max, token.decimals));
          }}
          hint={`${d.app.wallet.balance}: ${fmtAmount(balance, token.decimals, l)} ${token.symbol}${token.native ? ` · ${d.app.deposit.gasReserve}` : ''}`}
        />
        {COMMON[token.symbol] && (
          <div className="presets">
            <span className="hint">{d.app.deposit.suggested}</span>
            <div className="row-gap">
              {COMMON[token.symbol].map((v) => (
                <button key={v} type="button" className={`btn btn-ghost btn-sm ${input === v ? 'is-on' : ''}`} onClick={() => setInput(v)}>{v}</button>
              ))}
            </div>
          </div>
        )}
        <div className="summary">
          <KV k={fmt(d.app.deposit.fee, { bps: feeBps === null ? '…' : bpsToPct(feeBps, l) })} v={fee === null ? '—' : `${fmtAmount(fee, token.decimals, l)} ${token.symbol}`} />
          <KV strong k={d.app.deposit.receive} v={amount && fee !== null ? `${fmtAmount(amount - fee, token.decimals, l)} ${token.native ? 'WBNB' : token.symbol}` : '—'} />
        </div>
        <p className="note note-warn">{d.app.deposit.lead}</p>
        {needsApproval ? (
          <button type="button" className="btn btn-primary btn-block" disabled={!!invalid || !amount || !!busy} onClick={approve}>
            {busy === 'approve' ? d.app.deposit.approving : fmt(d.app.deposit.approve, { token: token.symbol })}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" disabled={!!invalid || !amount || !!busy || engine.state !== 'ready'} onClick={shield} data-testid="shield">
            {busy === 'sign' ? d.app.deposit.signKey : busy === 'shield' ? d.app.deposit.shielding : d.app.deposit.shield}
          </button>
        )}
        {msg && <p className={msg.kind === 'ok' ? 'note' : 'err'} role="status">{msg.text}</p>}
      </div>
    </Card>
  );
}

export default function Deposit() {
  const { d } = useI18n();
  return (
    <>
      <PageHead title={d.app.deposit.title} lead={d.app.deposit.lead} />
      <div className="narrow">
        <Gate chain={56} privateAccount>
          <DepositForm />
        </Gate>
      </div>
    </>
  );
}
