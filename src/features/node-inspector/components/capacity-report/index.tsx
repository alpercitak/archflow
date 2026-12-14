import clsx from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { nodesAtom, selectedNodeIdAtom } from '@/stores/diagram';
import { WARN_UTILIZATION } from '@/stores/simulation/constants';
import type { CapacityReport as Report } from '@/utils/analyze-capacity';
import { MAX_REPORT_ROWS } from '../../constants';
import styles from './index.module.css';

interface Props {
  report: Report;
}

export default function CapacityReport({ report }: Props) {
  const nodes = useAtomValue(nodesAtom);
  const selectNode = useSetAtom(selectedNodeIdAtom);
  const labelOf = (nodeId: number) => nodes.find((node) => node.id === nodeId)?.label;
  const { loadRps, maxLoadRps, downNodeIds } = report;

  return (
    <div className={styles['capacity-report']}>
      <div className={styles['capacity-report__title']}>Capacity</div>
      {maxLoadRps === null ? (
        <p className={styles['capacity-report__note']}>Connect a client to see where the system breaks.</p>
      ) : (
        <>
          <div className={styles['capacity-report__max']}>{`${Math.floor(maxLoadRps)} rps`}</div>
          <p className={styles['capacity-report__note']}>
            {`is the most it takes before a node is over capacity. Load is ${Math.round(loadRps)} rps.`}
          </p>
        </>
      )}
      {downNodeIds.map((nodeId) => (
        <button
          key={nodeId}
          type="button"
          className={clsx(styles['capacity-report__row'], styles['capacity-report__row--over'])}
          onClick={() => selectNode(nodeId)}
        >
          <span className={styles['capacity-report__name']}>{labelOf(nodeId)}</span>
          <span>down</span>
        </button>
      ))}
      {report.nodes.slice(0, MAX_REPORT_ROWS).map((node) => (
        <button
          key={node.nodeId}
          type="button"
          className={clsx(
            styles['capacity-report__row'],
            node.utilization > WARN_UTILIZATION && styles['capacity-report__row--warn'],
            node.utilization > 1 && styles['capacity-report__row--over'],
          )}
          onClick={() => selectNode(node.nodeId)}
        >
          <span className={styles['capacity-report__name']}>{labelOf(node.nodeId)}</span>
          <span>{Number.isFinite(node.utilization) ? `${Math.round(node.utilization * 100)}%` : 'no capacity'}</span>
          {node.instancesNeeded !== null && node.instancesNeeded > node.instances ? (
            <span className={styles['capacity-report__hint']}>
              {`needs ${node.instancesNeeded} instances, has ${node.instances}`}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
