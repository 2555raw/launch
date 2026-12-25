import { txUrl } from '../config/chains';
import { useI18n } from '../i18n';
import { useTxs } from '../state/txs';

export function Toasts() {
  const { d } = useI18n();
  const { txs, dismiss } = useTxs();
  const recent = txs.filter((t) => !t.seen && Date.now() - t.at < 10 * 60_000).slice(0, 3);
  if (!recent.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {recent.map((t) => (
        <div key={t.hash} className={`toast toast-${t.status}`}>
          <div>
            <strong>{t.status === 'pending' ? d.app.tx.pending : t.status === 'success' ? d.app.tx.confirmed : d.app.tx.failed}</strong>
            <span>{t.label}</span>
          </div>
          <div className="toast-actions">
            <a href={txUrl(t.chainId, t.hash)} target="_blank" rel="noreferrer">{d.app.tx.view}</a>
            <button type="button" onClick={() => dismiss(t.hash)} aria-label={d.app.tx.dismiss}>×</button>
          </div>
        </div>
      ))}
    </div>
  );
}
