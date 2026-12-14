import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { memo } from 'react';
import NodeIcon from '@/components/app/node-icon';
import NodeTag from '@/components/app/node-tag';
import { pendingConnectionAtom } from '@/stores/diagram';
import {
  addedInstancesAtom,
  effectiveHealthAtom,
  failedInstancesAtom,
  simulationResultAtom,
} from '@/stores/simulation';
import type { DiagramNode, Port } from '@/types';
import { nodeBadge } from '@/utils/node-badge';
import type { StartDrag } from '../../hooks/node-drag';
import { useNodeElement } from '../../hooks/node-element';
import NodePort from '../node-port';
import styles from './index.module.css';

interface NodeItemProps {
  node: DiagramNode;
  startDrag: StartDrag;
}

const PORTS = ['top', 'right', 'bottom', 'left'] as const satisfies ReadonlyArray<Port>;

function NodeItem({ node, startDrag }: NodeItemProps) {
  const { ref, selected, onPointerDown, onContextMenu, onFocus, onKeyDown } = useNodeElement(node, startDrag);
  const pendingConnection = useAtomValue(pendingConnectionAtom);
  const simResult = useAtomValue(simulationResultAtom);
  const sim = simResult?.nodes.get(node.id);
  const health = useAtomValue(effectiveHealthAtom).get(node.id);
  const failedInstances = useAtomValue(failedInstancesAtom).get(node.id);
  const added = useAtomValue(addedInstancesAtom).get(node.id) ?? 0;

  const connectingNode = pendingConnection?.nodeId === node.id;
  const className = clsx(
    styles['node-item'],
    selected && styles['node-item--selected'],
    connectingNode && styles['node-item--connection-source'],
    sim && styles[`node-item--sim-${sim.status}`],
    health === 'degraded' && styles['node-item--degraded'],
  );
  const style = { left: node.x, top: node.y };
  const badge = nodeBadge({ ...node, replicas: (node.replicas ?? 1) + added }, failedInstances);

  return (
    // biome-ignore lint/a11y/useSemanticElements: holds port divs and block content, which a button may not.
    <div
      ref={ref}
      className={className}
      style={style}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onPointerDown={onPointerDown}
      onContextMenu={onContextMenu}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
    >
      {PORTS.map((port) => (
        <NodePort key={`${node.id}-${port}`} nodeId={node.id} port={port} active={connectingNode} />
      ))}
      {sim ? (
        <span className={styles['node-item__sim']}>
          {sim.status === 'down'
            ? 'down'
            : node.type === 'client'
              ? `${Math.round(sim.inRps)} rps`
              : `${Math.round(sim.utilization * 100)}%`}
        </span>
      ) : null}
      <div className={styles['node-item__header']}>
        <NodeIcon type={node.type} />
        <div className={styles['node-item__header-title']}>{node.label}</div>
        {badge ? <span className={styles['node-item__badge']}>{badge}</span> : null}
      </div>
      <div className={styles['node-item__body']}>
        <div className={styles['node-item__body-meta']}>{node.meta}</div>
        <NodeTag type={node.type} tag={node.tag} />
      </div>
    </div>
  );
}

// Memoized so dragging one node doesn't re-render the others.
export default memo(NodeItem);
