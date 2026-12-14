import clsx from 'clsx';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type MouseEvent, memo, type PointerEvent as ReactPointerEvent, useLayoutEffect, useRef } from 'react';
import NodeIcon from '@/components/app/node-icon';
import NodeTag from '@/components/app/node-tag';
import { contextMenuAtom } from '@/stores/context-menu';
import {
  forgetNodeActionAtom,
  pendingConnectionAtom,
  selectedNodeIdsAtom,
  setNodeSizeActionAtom,
  toggleNodeSelectionActionAtom,
} from '@/stores/diagram';
import {
  addedInstancesAtom,
  effectiveHealthAtom,
  failedInstancesAtom,
  forgetSimNodeActionAtom,
  simulationResultAtom,
} from '@/stores/simulation';
import type { DiagramNode, Port } from '@/types';
import { nodeBadge } from '@/utils/node-badge';
import type { StartDrag } from '../../hooks/node-drag';
import NodePort from '../node-port';
import styles from './index.module.css';

interface NodeItemProps {
  node: DiagramNode;
  startDrag: StartDrag;
}

const PORTS = ['top', 'right', 'bottom', 'left'] as const satisfies ReadonlyArray<Port>;

function NodeItem({ node, startDrag }: NodeItemProps) {
  const [selectedNodeIds, setSelectedNodeIds] = useAtom(selectedNodeIdsAtom);
  const toggleSelection = useSetAtom(toggleNodeSelectionActionAtom);
  const pendingConnection = useAtomValue(pendingConnectionAtom);
  const setContextMenu = useSetAtom(contextMenuAtom);
  const simResult = useAtomValue(simulationResultAtom);
  const sim = simResult?.nodes.get(node.id);
  const health = useAtomValue(effectiveHealthAtom).get(node.id);
  const failedInstances = useAtomValue(failedInstancesAtom).get(node.id);
  const added = useAtomValue(addedInstancesAtom).get(node.id) ?? 0;
  const setNodeSize = useSetAtom(setNodeSizeActionAtom);
  const forgetNode = useSetAtom(forgetNodeActionAtom);
  const forgetSimNode = useSetAtom(forgetSimNodeActionAtom);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const report = () => setNodeSize({ nodeId: node.id, width: el.offsetWidth, height: el.offsetHeight });
    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => {
      observer.disconnect();
      forgetNode(node.id);
      forgetSimNode(node.id);
    };
  }, [node.id, setNodeSize, forgetNode, forgetSimNode]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) {
      return;
    }
    if (e.shiftKey || e.metaKey) {
      // Kept from the canvas, which would clear the selection or start a pan.
      e.stopPropagation();
      e.preventDefault();
      setContextMenu(null);
      toggleSelection(node.id);
      return;
    }
    startDrag(e.nativeEvent, node);
  };

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!selectedNodeIds.has(node.id)) {
      setSelectedNodeIds(new Set([node.id]));
    }
    setContextMenu({ x: event.clientX, y: event.clientY, nodeId: node.id });
  };

  const connectingNode = pendingConnection?.nodeId === node.id;
  const className = clsx(
    styles['node-item'],
    selectedNodeIds.has(node.id) && styles['node-item--selected'],
    connectingNode && styles['node-item--connection-source'],
    sim && styles[`node-item--sim-${sim.status}`],
    health === 'degraded' && styles['node-item--degraded'],
  );
  const style = { left: node.x, top: node.y };
  const badge = nodeBadge({ ...node, replicas: (node.replicas ?? 1) + added }, failedInstances);

  return (
    <div ref={ref} className={className} style={style} onPointerDown={handlePointerDown} onContextMenu={onContextMenu}>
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
