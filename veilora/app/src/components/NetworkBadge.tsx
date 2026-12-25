import { useBlockNumber, useConnection, useSwitchChain } from 'wagmi';
import { fmt, useI18n } from '../i18n';

export const chainName = (id: number | undefined, d: ReturnType<typeof useI18n>['d']) =>
  id === 56 ? d.app.network.bsc : id === 97 ? d.app.network.bscTestnet : `Chain ${id ?? '?'}`;

/** Shows the wallet's chain, the latest block from our RPC, and offers a switch when it is wrong. */
export function NetworkBadge({ want }: { want?: 56 | 97 }) {
  const { d } = useI18n();
  const { chainId, status } = useConnection();
  const target = want ?? (chainId === 97 ? 97 : 56);
  const block = useBlockNumber({ chainId: target, watch: true, query: { refetchInterval: 6000 } });
  const { switchChain, isPending } = useSwitchChain();
  const wrong = status === 'connected' && chainId !== target && (want !== undefined || (chainId !== 56 && chainId !== 97));

  return (
    <div className="net" data-testid="network-badge">
      {wrong ? (
        <button type="button" className="chip chip-warn net-switch" onClick={() => switchChain({ chainId: target })} disabled={isPending}>
          {isPending ? d.app.network.switching : fmt(d.app.network.switch, { name: chainName(target, d) })}
        </button>
      ) : (
        <span className={`chip ${block.isError ? 'chip-bad' : 'chip-ok'}`}>
          <span className="dot" />
          {chainName(status === 'connected' ? chainId : target, d)}
        </span>
      )}
      <span className="net-block mono" aria-live="polite">
        {block.isError ? d.app.network.rpcDown : block.data ? fmt(d.app.network.block, { n: block.data.toString() }) : '…'}
      </span>
    </div>
  );
}
