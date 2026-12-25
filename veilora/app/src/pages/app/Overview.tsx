import { useConnection, useReadContracts, useBalance } from 'wagmi';
import { erc20Abi } from 'viem';
import { AccountCard, Card, Gate, PageHead } from '../../components/ui';
import { fmt, locale, useI18n } from '../../i18n';
import { usePrivacy } from '../../state/privacy';
import { Bucket } from '../../railgun/balances';
import { TOKENS, tokenByAddress, type Token } from '../../config/tokens';
import { fmtAmount, timeAgo } from '../../lib/format';
import { getBalancesUpdatedAt } from '../../railgun/balances';

function PublicBalances() {
  const { d, lang } = useI18n();
  const { address, chainId } = useConnection();
  const cid: 56 | 97 = chainId === 97 ? 97 : 56;
  const tokens = TOKENS[cid].filter((t) => !t.native);
  const native = useBalance({ address, chainId: cid, query: { enabled: !!address } });
  const reads = useReadContracts({
    contracts: tokens.map((t) => ({ address: t.address, abi: erc20Abi, functionName: 'balanceOf' as const, args: [address!], chainId: cid })),
    query: { enabled: !!address, refetchInterval: 20_000 },
  });
  if (!address) return <p className="muted">{d.app.overview.connectFirst}</p>;
  const rows: { t: Token; v: bigint | undefined }[] = [
    { t: TOKENS[cid][0], v: native.data?.value },
    ...tokens.map((t, i) => ({ t, v: reads.data?.[i]?.status === 'success' ? (reads.data[i].result as bigint) : undefined })),
  ];
  return (
    <table className="table">
      <thead><tr><th>{d.app.overview.token}</th><th className="num">{d.app.overview.amount}</th></tr></thead>
      <tbody>
        {rows.map(({ t, v }) => (
          <tr key={t.address}><td>{t.symbol}</td><td className="num mono">{v === undefined ? (reads.isLoading ? '…' : d.app.common.unavailable) : fmtAmount(v, t.decimals, locale(lang))}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

function PrivateBalances() {
  const { d, lang } = useI18n();
  const { balances, account, refresh } = usePrivacy();
  if (!account) return null;
  const buckets: [Bucket, string][] = [
    [Bucket.Spendable, d.app.overview.spendable],
    [Bucket.ShieldPending, d.app.overview.pending],
    [Bucket.MissingExternalPOI, d.app.overview.pending],
    [Bucket.MissingInternalPOI, d.app.overview.pending],
    [Bucket.ProofSubmitted, d.app.overview.pending],
    [Bucket.ShieldBlocked, d.app.overview.blocked],
  ];
  const rows = buckets.flatMap(([b, label]) => Object.entries(balances?.[b] ?? {}).filter(([, v]) => v > 0n).map(([addr, v]) => ({ addr, v, label, b })));
  const updated = getBalancesUpdatedAt();
  return (
    <Card title={d.app.overview.private} actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()}>{d.app.overview.refresh}</button>}>
      {rows.length === 0 ? (
        <p className="muted" data-testid="private-empty">{d.app.overview.empty}</p>
      ) : (
        <table className="table">
          <thead><tr><th>{d.app.overview.token}</th><th>{d.app.activity.status}</th><th className="num">{d.app.overview.amount}</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const t = tokenByAddress(56, r.addr);
              return (
                <tr key={r.b + r.addr}>
                  <td>{t?.symbol ?? r.addr.slice(0, 10)}</td>
                  <td><span className={`chip ${r.b === Bucket.Spendable ? 'chip-ok' : r.b === Bucket.ShieldBlocked ? 'chip-bad' : 'chip-warn'}`}>{r.label}</span></td>
                  <td className="num mono">{fmtAmount(r.v, t?.decimals ?? 18, locale(lang))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {updated > 0 && <p className="hint">{fmt(d.app.overview.updated, { time: timeAgo(updated, locale(lang)) })}</p>}
    </Card>
  );
}

export default function Overview() {
  const { d } = useI18n();
  const { status } = useConnection();
  return (
    <>
      <PageHead title={d.app.sections.overview} />
      <div className="grid-2">
        <div className="stack">
          {status === 'connected' ? <AccountCard /> : <Gate><span /></Gate>}
          <PrivateBalances />
        </div>
        <Card title={d.app.overview.public}>
          <PublicBalances />
        </Card>
      </div>
    </>
  );
}
