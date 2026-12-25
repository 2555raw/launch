import { useQuery } from '@tanstack/react-query';
import { useConnection } from 'wagmi';
import { formatEther } from 'viem';
import { Card, Gate, PageHead } from '../../components/ui';
import { locale, useI18n } from '../../i18n';
import { env } from '../../config/env';
import { txUrl } from '../../config/chains';
import { short, timeAgo } from '../../lib/format';
import { useTxs } from '../../state/txs';

type Row = { hash: string; timeStamp: string; to: string; from: string; value: string; isError: string; functionName?: string };
type Resp = { configured: boolean; result?: Row[]; error?: string };

function History() {
  const { d, lang } = useI18n();
  const l = locale(lang);
  const { address, chainId } = useConnection();
  const cid = chainId === 97 ? 97 : 56;
  const { txs } = useTxs();
  const q = useQuery({
    queryKey: ['history', cid, address],
    enabled: !!address,
    queryFn: async (): Promise<Resp> => {
      const r = await fetch(`${env.apiBase}/history?chainId=${cid}&address=${address}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    },
  });
  const local = txs.filter((t) => t.chainId === cid);
  return (
    <>
      {local.length > 0 && (
        <Card title={d.app.activity.local}>
          <table className="table">
            <thead><tr><th>{d.app.activity.hash}</th><th>{d.app.activity.type}</th><th>{d.app.activity.status}</th><th className="num">{d.app.activity.when}</th></tr></thead>
            <tbody>
              {local.map((t) => (
                <tr key={t.hash}>
                  <td><a className="mono" href={txUrl(t.chainId, t.hash)} target="_blank" rel="noreferrer">{short(t.hash, 6)}</a></td>
                  <td>{t.label}</td>
                  <td><span className={`chip ${t.status === 'success' ? 'chip-ok' : t.status === 'failed' ? 'chip-bad' : 'chip-warn'}`}>{t.status === 'success' ? d.app.activity.success : t.status === 'failed' ? d.app.activity.failed : d.app.activity.pending}</span></td>
                  <td className="num">{timeAgo(t.at, l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Card title={d.app.activity.title}>
        {q.isLoading ? (
          <p className="muted">{d.app.common.loading}</p>
        ) : q.isError ? (
          <p className="err">{d.app.errors.network}</p>
        ) : !q.data?.configured ? (
          <p className="muted" data-testid="history-unavailable">{d.app.activity.unavailable}</p>
        ) : !q.data.result?.length ? (
          <p className="muted">{d.app.activity.empty}</p>
        ) : (
          <table className="table">
            <thead><tr><th>{d.app.activity.hash}</th><th>{d.app.activity.type}</th><th className="num">{d.app.activity.value}</th><th>{d.app.activity.status}</th><th className="num">{d.app.activity.when}</th></tr></thead>
            <tbody>
              {q.data.result.map((r) => (
                <tr key={r.hash}>
                  <td><a className="mono" href={txUrl(cid, r.hash)} target="_blank" rel="noreferrer">{short(r.hash, 6)}</a></td>
                  <td className="mono">{r.functionName?.split('(')[0] || (r.to ? short(r.to) : '—')}</td>
                  <td className="num mono">{formatEther(BigInt(r.value || '0'))}</td>
                  <td><span className={`chip ${r.isError === '0' ? 'chip-ok' : 'chip-bad'}`}>{r.isError === '0' ? d.app.activity.success : d.app.activity.failed}</span></td>
                  <td className="num">{timeAgo(Number(r.timeStamp) * 1000, l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

export default function Activity() {
  const { d } = useI18n();
  return (
    <>
      <PageHead title={d.app.activity.title} lead={d.app.activity.lead} />
      <Gate><History /></Gate>
    </>
  );
}
