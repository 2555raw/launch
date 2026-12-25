import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { erc20Abi, formatUnits, isAddress, parseEther, zeroAddress, type Address } from 'viem';
import { useConnection, usePublicClient, useReadContract, useReadContracts, useSendTransaction, useSignMessage, useWriteContract } from 'wagmi';
import { AmountField, Card, Gate, KV, PageHead } from '../../components/ui';
import { fmt, locale, useI18n } from '../../i18n';
import { env } from '../../config/env';
import { addressUrl, txUrl } from '../../config/chains';
import { CHAINLINK_FEEDS, TOKENS, erc20Tokens } from '../../config/tokens';
import { AgentVaultAbi } from '../../abi/AgentVault';
import { AgentVaultFactoryAbi } from '../../abi/AgentVaultFactory';
import { fmtAmount, parseAmount, short, timeAgo } from '../../lib/format';
import { errorText, isUserRejection, useTxs, type TxKind } from '../../state/txs';

const CHAIN = 56 as const; // internal review only, no independent audit: the UI says so
const TOKENS_T = erc20Tokens(CHAIN);

function useAct() {
  const { d } = useI18n();
  const { writeContractAsync } = useWriteContract();
  const { track } = useTxs();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const run = async (key: string, kind: TxKind, label: string, call: () => Promise<`0x${string}`>, after?: () => unknown) => {
    setErr('');
    setBusy(key);
    try {
      const hash = await call();
      const s = await track({ hash, chainId: CHAIN, kind, label });
      if (s !== 'success') setErr(d.app.tx.failed);
      await after?.();
    } catch (e) {
      setErr(isUserRejection(e) ? d.app.tx.rejected : fmt(d.app.errors.generic, { message: errorText(e) }));
    } finally {
      setBusy('');
    }
  };
  return { run, busy, err, writeContractAsync };
}

function CreateVault({ factory, onCreated }: { factory: Address; onCreated: () => void }) {
  const { d } = useI18n();
  const { run, busy, err, writeContractAsync } = useAct();
  return (
    <Card title={d.app.agent.title}>
      <p>{d.app.agent.lead}</p>
      <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => run('create', 'vault', d.app.agent.create, () => writeContractAsync({ address: factory, abi: AgentVaultFactoryAbi, functionName: 'createVault', args: [100n], chainId: CHAIN }), onCreated)}>
        {busy ? d.app.agent.creating : d.app.agent.create}
      </button>
      {err && <p className="err" role="alert">{err}</p>}
    </Card>
  );
}

type RunnerStatus = { configured: boolean; agentAddress?: Address; strategies?: { id: string; vault: string; sell: string; buy: string; amount: string; intervalMin: number; lastRunAt?: number; lastError?: string; lastTx?: string }[] };

function Strategy({ vault, agent }: { vault: Address; agent: Address | undefined }) {
  const { d, lang } = useI18n();
  const { address } = useConnection();
  const { signMessageAsync } = useSignMessage();
  const status = useQuery({ queryKey: ['runner', vault], queryFn: async (): Promise<RunnerStatus> => (await fetch(`${env.apiBase}/agent/status?vault=${vault}`)).json(), refetchInterval: 20_000 });
  const [sell, setSell] = useState<string>(TOKENS_T[0].address);
  const [buy, setBuy] = useState<string>(TOKENS_T[1].address);
  const [amount, setAmount] = useState('');
  const [interval, setIntervalMin] = useState('60');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (status.isLoading) return <Card title={d.app.agent.strategy}><p className="muted">{d.app.common.loading}</p></Card>;
  if (!status.data?.configured) return <Card title={d.app.agent.strategy}><p className="muted" data-testid="runner-off">{d.app.agent.runnerOff}</p></Card>;
  const runner = status.data.agentAddress!;
  const authorised = agent?.toLowerCase() === runner.toLowerCase();
  const mine = status.data.strategies ?? [];

  // The owner signs the exact request; the server checks the signer owns the vault on-chain.
  const send = async (body: Record<string, unknown>) => {
    setErr('');
    setBusy(true);
    try {
      const payload = JSON.stringify({ ...body, vault, chainId: CHAIN, ts: Date.now() });
      const signature = await signMessageAsync({ message: `VEILORA agent request\n${payload}` });
      const r = await fetch(`${env.apiBase}/agent/strategies`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload, signature, owner: address }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
      await status.refetch();
    } catch (e) {
      setErr(isUserRejection(e) ? d.app.tx.rejected : fmt(d.app.errors.generic, { message: errorText(e) }));
    } finally {
      setBusy(false);
    }
  };

  const sellT = TOKENS_T.find((t) => t.address === sell)!;
  const parsed = parseAmount(amount, sellT.decimals);
  return (
    <Card title={d.app.agent.strategy}>
      <p className="hint">{d.app.agent.strategyLead}</p>
      <KV k={d.app.agent.agentAddress} v={<a href={addressUrl(CHAIN, runner)} target="_blank" rel="noreferrer">{short(runner)}</a>} />
      {!authorised && <p className="note note-warn">{d.app.agent.setAgent}: {short(runner)}</p>}
      {mine.map((s) => (
        <div key={s.id} className="strategy-row">
          <span>{d.app.agent.dca}: {formatUnits(BigInt(s.amount), 18)} {TOKENS[CHAIN].find((t) => t.address.toLowerCase() === s.sell.toLowerCase())?.symbol} → {TOKENS[CHAIN].find((t) => t.address.toLowerCase() === s.buy.toLowerCase())?.symbol} · {s.intervalMin} min</span>
          {s.lastRunAt && <span className="hint">{timeAgo(s.lastRunAt, locale(lang))}{s.lastTx && <> · <a href={txUrl(CHAIN, s.lastTx)} target="_blank" rel="noreferrer">{short(s.lastTx, 6)}</a></>}{s.lastError && <span className="err"> · {s.lastError}</span>}</span>}
          <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => send({ action: 'delete', id: s.id })}>{d.app.agent.disable}</button>
        </div>
      ))}
      <div className="form">
        <div className="grid-2 tight">
          <div className="field"><label className="label" htmlFor="st-sell">{d.app.agent.from}</label><select id="st-sell" className="select" value={sell} onChange={(e) => setSell(e.target.value)}>{TOKENS_T.map((t) => <option key={t.address} value={t.address}>{t.symbol}</option>)}</select></div>
          <div className="field"><label className="label" htmlFor="st-buy">{d.app.agent.to}</label><select id="st-buy" className="select" value={buy} onChange={(e) => setBuy(e.target.value)}>{TOKENS_T.map((t) => <option key={t.address} value={t.address}>{t.symbol}</option>)}</select></div>
        </div>
        <div className="grid-2 tight">
          <AmountField id="st-size" label={d.app.agent.size} value={amount} onChange={setAmount} suffix={sellT.symbol} />
          <div className="field"><label className="label" htmlFor="st-int">{d.app.agent.interval}</label><input id="st-int" className="input mono" inputMode="numeric" value={interval} onChange={(e) => setIntervalMin(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <button type="button" className="btn btn-primary" disabled={busy || !parsed || sell === buy || Number(interval) < 5} onClick={() => send({ action: 'create', sell, buy, amount: parsed!.toString(), intervalMin: Number(interval) })}>{d.app.agent.enable}</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </Card>
  );
}

function History({ vault }: { vault: Address }) {
  const { d, lang } = useI18n();
  const client = usePublicClient({ chainId: CHAIN });
  const q = useQuery({
    queryKey: ['swaps', vault],
    refetchInterval: 30_000,
    queryFn: async () => {
      const latest = await client!.getBlockNumber();
      const logs = await client!.getContractEvents({ address: vault, abi: AgentVaultAbi, eventName: 'Swapped', fromBlock: latest > 49_000n ? latest - 49_000n : 0n, toBlock: latest });
      return logs.reverse();
    },
  });
  const sym = (a: string) => TOKENS[CHAIN].find((t) => t.address.toLowerCase() === a.toLowerCase())?.symbol ?? short(a);
  return (
    <Card title={d.app.agent.history}>
      {q.isLoading ? <p className="muted">{d.app.common.loading}</p> : q.isError ? <p className="err">{d.app.errors.network}</p> : !q.data?.length ? <p className="muted">{d.app.agent.noHistory}</p> : (
        <table className="table">
          <tbody>
            {q.data.map((l) => (
              <tr key={l.transactionHash + l.logIndex}>
                <td><a className="mono" href={txUrl(CHAIN, l.transactionHash)} target="_blank" rel="noreferrer">{short(l.transactionHash, 6)}</a></td>
                <td className="mono">{fmtAmount(l.args.amountIn!, 18, locale(lang))} {sym(l.args.tokenIn!)} → {fmtAmount(l.args.amountOut!, 18, locale(lang))} {sym(l.args.tokenOut!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function Vault({ vault }: { vault: Address }) {
  const { d, lang } = useI18n();
  const l = locale(lang);
  const { run, busy, err, writeContractAsync } = useAct();
  const { sendTransactionAsync } = useSendTransaction();
  // Withdrawals always go to the connected owner: the contract only lets the owner call them anyway.
  const { address: owner } = useConnection();
  const base = { address: vault, abi: AgentVaultAbi, chainId: CHAIN } as const;
  const scalars = useReadContracts({
    contracts: [
      { ...base, functionName: 'agent' },
      { ...base, functionName: 'agentExpiry' },
      { ...base, functionName: 'paused' },
      { ...base, functionName: 'maxSlippageBps' },
      { ...base, functionName: 'agentActive' },
    ],
    query: { refetchInterval: 15_000 },
  });
  const configs = useReadContracts({ contracts: TOKENS_T.map((t) => ({ ...base, functionName: 'tokenConfig' as const, args: [t.address] as const })), query: { refetchInterval: 15_000 } });
  const remaining = useReadContracts({ contracts: TOKENS_T.map((t) => ({ ...base, functionName: 'remainingDaily' as const, args: [t.address] as const })), query: { refetchInterval: 15_000 } });
  const feeds = useReadContracts({ contracts: TOKENS_T.map((t) => ({ ...base, functionName: 'priceFeed' as const, args: [t.address] as const })), query: { refetchInterval: 15_000 } });
  const balances = useReadContracts({ contracts: TOKENS_T.map((t) => ({ address: t.address, abi: erc20Abi, functionName: 'balanceOf' as const, args: [vault] as const, chainId: CHAIN })), query: { refetchInterval: 15_000 } });
  const r = configs.data;
  const sc = scalars.data;
  const agent = sc?.[0]?.result as Address | undefined;
  const expiry = Number((sc?.[1]?.result as bigint | undefined) ?? 0n);
  const paused = sc?.[2]?.result as boolean | undefined;
  const slip = Number((sc?.[3]?.result as bigint | undefined) ?? 0n);
  const active = sc?.[4]?.result as boolean | undefined;
  const cfg = (i: number) => r?.[i]?.result as readonly [boolean, bigint, bigint, bigint, bigint] | undefined;
  const left = (i: number) => remaining.data?.[i]?.result as bigint | undefined;
  const bal = (i: number) => balances.data?.[i]?.result as bigint | undefined;
  const feedOf = (i: number) => (feeds.data?.[i]?.result as readonly [Address, number] | undefined)?.[0];

  const [agentIn, setAgentIn] = useState('');
  const [days, setDays] = useState('7');
  const [fund, setFund] = useState('');
  const [limits, setLimits] = useState<Record<string, { allowed: boolean; maxTrade: string; maxDaily: string }>>({});
  const [slipIn, setSlipIn] = useState('');
  useEffect(() => {
    if (!r) return;
    setLimits((cur) => {
      const next = { ...cur };
      TOKENS_T.forEach((t, i) => {
        const c = cfg(i);
        if (c && !next[t.address]) next[t.address] = { allowed: c[0], maxTrade: formatUnits(c[1], 18), maxDaily: formatUnits(c[2], 18) };
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);

  const refetch = () => Promise.all([scalars.refetch(), configs.refetch(), remaining.refetch(), balances.refetch(), feeds.refetch()]);
  const hasAgent = agent && agent !== zeroAddress;

  return (
    <div className="stack">
      <Card title={d.app.agent.yourVault} actions={<a className="btn btn-ghost btn-sm" href={addressUrl(CHAIN, vault)} target="_blank" rel="noreferrer">{d.app.wallet.viewExplorer}</a>}>
        <KV k={d.app.agent.yourVault} v={short(vault, 6)} />
        <KV k={d.app.agent.status} v={<span className={`chip ${paused ? 'chip-warn' : active ? 'chip-ok' : 'chip-bad'}`}>{paused ? d.app.agent.paused : active ? d.app.agent.active : d.app.agent.inactive}</span>} />
        <KV k={d.app.agent.agentAddress} v={hasAgent ? short(agent) : '—'} />
        <KV k={d.app.agent.expiry} v={hasAgent && expiry ? new Date(expiry * 1000).toLocaleString(l) : '—'} />
        <KV k={d.app.agent.slippage} v={new Intl.NumberFormat(l, { style: 'percent', maximumFractionDigits: 2 }).format(slip / 10_000)} />
        <div className="row-gap">
          {paused ? (
            <button type="button" className="btn btn-light btn-sm" disabled={!!busy} onClick={() => run('unpause', 'agent', d.app.agent.unpause, () => writeContractAsync({ ...base, functionName: 'unpause' }), refetch)}>{d.app.agent.unpause}</button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => run('pause', 'agent', d.app.agent.pause, () => writeContractAsync({ ...base, functionName: 'pause' }), refetch)}>{d.app.agent.pause}</button>
          )}
          {hasAgent && <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={() => run('revoke', 'agent', d.app.agent.revoke, () => writeContractAsync({ ...base, functionName: 'revokeAgent' }), refetch)}>{d.app.agent.revoke}</button>}
        </div>
      </Card>

      <Card title={d.app.agent.setAgent}>
        <div className="grid-2 tight">
          <div className="field"><label className="label" htmlFor="ag-addr">{d.app.agent.agentAddress}</label><input id="ag-addr" className="input mono" placeholder="0x…" value={agentIn} onChange={(e) => setAgentIn(e.target.value.trim())} aria-invalid={!!agentIn && !isAddress(agentIn)} /></div>
          <div className="field"><label className="label" htmlFor="ag-days">{d.app.agent.days}</label><input id="ag-days" className="input mono" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <button type="button" className="btn btn-primary" disabled={!!busy || !isAddress(agentIn) || !Number(days)} onClick={() => run('agent', 'agent', d.app.agent.setAgent, () => writeContractAsync({ ...base, functionName: 'setAgent', args: [agentIn as Address, BigInt(Math.floor(Date.now() / 1000) + Number(days) * 86400)] }), refetch)}>{d.app.agent.setAgent}</button>
      </Card>

      <Card title={d.app.agent.limits}>
        <p className="hint">{d.app.agent.feedHint}</p>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{d.app.overview.token}</th><th>{d.app.agent.allowedCol}</th><th>{d.app.agent.maxTrade}</th><th>{d.app.agent.maxDaily}</th><th className="num">{d.app.agent.remaining}</th><th>{d.app.agent.feed}</th><th /></tr></thead>
            <tbody>
              {TOKENS_T.map((t, i) => {
                const v = limits[t.address] ?? { allowed: false, maxTrade: '0', maxDaily: '0' };
                const set = (p: Partial<typeof v>) => setLimits((cur) => ({ ...cur, [t.address]: { ...v, ...p } }));
                const mt = parseAmount(v.maxTrade, 18);
                const md = parseAmount(v.maxDaily, 18);
                return (
                  <tr key={t.address}>
                    <td>{t.symbol}</td>
                    <td><input type="checkbox" checked={v.allowed} onChange={(e) => set({ allowed: e.target.checked })} aria-label={`${d.app.agent.allowedCol} ${t.symbol}`} /></td>
                    <td><input className="input input-sm mono" value={v.maxTrade} onChange={(e) => set({ maxTrade: e.target.value })} aria-label={`${d.app.agent.maxTrade} ${t.symbol}`} /></td>
                    <td><input className="input input-sm mono" value={v.maxDaily} onChange={(e) => set({ maxDaily: e.target.value })} aria-label={`${d.app.agent.maxDaily} ${t.symbol}`} /></td>
                    <td className="num mono">{left(i) === undefined ? '…' : fmtAmount(left(i)!, 18, l)}</td>
                    <td>
                      {(() => {
                        const known = CHAINLINK_FEEDS[t.address.toLowerCase()];
                        const cur = feedOf(i);
                        const on = !!cur && cur !== zeroAddress;
                        if (on) return <span className="chip chip-ok" title={cur}>{known && cur!.toLowerCase() === known.feed.toLowerCase() ? known.pair : d.app.agent.feedOn}</span>;
                        if (!known) return <span className="chip chip-bad">{d.app.agent.noFeedKnown}</span>;
                        return (
                          <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} title={known.feed}
                            onClick={() => run(`feed${i}`, 'agent', `${d.app.agent.useFeed} ${t.symbol}`, () => writeContractAsync({ ...base, functionName: 'setPriceFeed', args: [t.address, known.feed, known.maxAge] }), refetch)}>
                            {d.app.agent.useFeed}
                          </button>
                        );
                      })()}
                    </td>
                    <td><button type="button" className="btn btn-ghost btn-sm" disabled={!!busy || mt === null || md === null} onClick={() => run(`cfg${i}`, 'agent', `${d.app.agent.limits} ${t.symbol}`, () => writeContractAsync({ ...base, functionName: 'configureToken', args: [t.address, v.allowed, mt!, md!] }), refetch)}>{d.app.agent.save}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="row-gap">
          <input className="input input-sm mono" style={{ maxWidth: 120 }} placeholder="1.0" value={slipIn} onChange={(e) => setSlipIn(e.target.value)} aria-label={`${d.app.agent.slippage} %`} />
          <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy || !(Number(slipIn) >= 0 && Number(slipIn) <= 10) || slipIn === ''} onClick={() => run('slip', 'agent', d.app.agent.slippage, () => writeContractAsync({ ...base, functionName: 'setMaxSlippageBps', args: [BigInt(Math.round(Number(slipIn) * 100))] }), refetch)}>{d.app.agent.save} {d.app.agent.slippage}</button>
        </div>
      </Card>

      <Card title={d.app.agent.fund}>
        <AmountField id="ag-fund" label={TOKENS[CHAIN][0].symbol} value={fund} onChange={setFund} suffix={TOKENS[CHAIN][0].symbol} hint={d.app.agent.fundHint} />
        <button type="button" className="btn btn-primary" disabled={!!busy || !parseAmount(fund, 18)} onClick={() => run('fund', 'fund', `${d.app.agent.fund} ${fund}`, () => sendTransactionAsync({ to: vault, value: parseEther(fund.replace(',', '.')), chainId: CHAIN }), refetch)}>{d.app.agent.fund}</button>
        <table className="table">
          <tbody>
            {TOKENS_T.map((t, i) => (
              <tr key={t.address}>
                <td>{t.symbol}</td>
                <td className="num mono">{bal(i) === undefined ? '…' : fmtAmount(bal(i)!, 18, l)}</td>
                <td className="num">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy || !bal(i) || !owner} onClick={() => run(`wd${i}`, 'withdraw', `${d.app.agent.withdrawAll} ${t.symbol}`, () => (t.symbol === 'WBNB' ? writeContractAsync({ ...base, functionName: 'withdrawBNB', args: [bal(i)!, owner!] }) : writeContractAsync({ ...base, functionName: 'withdraw', args: [t.address, bal(i)!, owner!] })), refetch)}>{d.app.agent.withdrawAll}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {err && <p className="err" role="alert">{err}</p>}
      <Strategy vault={vault} agent={hasAgent ? agent : undefined} />
      <History vault={vault} />
    </div>
  );
}

function AgentInner() {
  const { d } = useI18n();
  const { address } = useConnection();
  const factory = env.agentFactory[CHAIN];
  const vaults = useReadContract({ address: factory || undefined, abi: AgentVaultFactoryAbi, functionName: 'vaultsOf', args: [address!], chainId: CHAIN, query: { enabled: !!factory && !!address } });
  if (!factory) return <Card><p className="muted" data-testid="agent-not-deployed">{fmt(d.app.agent.notDeployed, { network: d.app.network.bsc })}</p></Card>;
  const list = (vaults.data as Address[] | undefined) ?? [];
  if (vaults.isLoading) return <Card><p className="muted">{d.app.common.loading}</p></Card>;
  if (!list.length) return <CreateVault factory={factory} onCreated={() => vaults.refetch()} />;
  return <Vault vault={list[list.length - 1]} />;
}

export default function Agent() {
  const { d } = useI18n();
  return (
    <>
      <PageHead title={d.app.agent.title} lead={d.app.agent.lead} />
      <div className="grid-side">
        <div className="stack">
          <p className="note note-warn">{d.app.agent.notPrivate}</p>
          <p className="note">{d.app.agent.testnetOnly}</p>
          <Gate chain={CHAIN}><AgentInner /></Gate>
        </div>
        <Card title={d.app.agent.permissions} className="perms-card">
          <h3 className="ok-title">{d.app.agent.can}</h3>
          <ul className="plain ticks">{d.app.agent.canItems.map((x) => <li key={x}>{x}</li>)}</ul>
          <h3 className="bad-title">{d.app.agent.cannot}</h3>
          <ul className="plain crosses">{d.app.agent.cannotItems.map((x) => <li key={x}>{x}</li>)}</ul>
        </Card>
      </div>
    </>
  );
}
