import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowRightFromLine, Copy, Gauge, Power, PowerOff, RotateCcw, X } from 'lucide-react';
import Button from '@/components/ui/button';
import Icon from '@/components/ui/icon';
import {
  deleteNodesActionAtom,
  duplicateNodesActionAtom,
  nodesAtom,
  selectedNodesAtom,
  startConnectingActionAtom,
} from '@/stores/diagram';
import {
  addedInstancesAtom,
  failInstanceActionAtom,
  setNodeHealthActionAtom,
  simFailedInstancesAtom,
  simHealthAtom,
  simulationEnabledAtom,
} from '@/stores/simulation';
import { isBlockType } from '@/utils/is-block';
import { runningInstances } from '@/utils/running-instances';
import styles from './index.module.css';

interface Props {
  nodeId: number;
}

export default function NodeActions({ nodeId }: Props) {
  const duplicateNodes = useSetAtom(duplicateNodesActionAtom);
  const startConnecting = useSetAtom(startConnectingActionAtom);
  const deleteNodes = useSetAtom(deleteNodesActionAtom);
  const selected = useAtomValue(selectedNodesAtom);
  const simulating = useAtomValue(simulationEnabledAtom);
  const node = useAtomValue(nodesAtom).find((n) => n.id === nodeId);
  const health = useAtomValue(simHealthAtom).get(nodeId);
  const setNodeHealth = useSetAtom(setNodeHealthActionAtom);
  const failedInstances = useAtomValue(simFailedInstancesAtom).get(nodeId) ?? 0;
  const failInstance = useSetAtom(failInstanceActionAtom);
  const added = useAtomValue(addedInstancesAtom).get(nodeId) ?? 0;

  const isGroup = node?.type === 'group';
  const noun = isGroup ? 'group' : 'node';

  // On a node that is part of a larger selection, the actions apply to all of it.
  if (selected.length > 1 && selected.some((n) => n.id === nodeId)) {
    const ids = selected.map((n) => n.id);
    return (
      <div>
        <Button onClick={() => duplicateNodes(ids)}>
          <Icon icon={Copy} />
          {`Duplicate ${ids.length} nodes`}
        </Button>
        <Button onClick={() => deleteNodes(ids)}>
          <Icon icon={X} />
          {`Delete ${ids.length} nodes`}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Button onClick={() => duplicateNodes([nodeId])}>
        <Icon icon={Copy} />
        {`Duplicate ${noun}`}
      </Button>
      {isGroup ? null : (
        <Button onClick={() => startConnecting({ nodeId: nodeId, port: 'right' })}>
          <Icon icon={ArrowRightFromLine} />
          Start connection
        </Button>
      )}
      {simulating && node && isBlockType(node.type) ? (
        <>
          <div className={styles['node-actions__divider']} />
          {health !== 'down' &&
          node.type !== 'client' &&
          runningInstances({ ...node, replicas: (node.replicas ?? 1) + added }, failedInstances) > 1 ? (
            <Button onClick={() => failInstance(nodeId)}>
              <Icon icon={PowerOff} />
              Fail one instance
            </Button>
          ) : null}
          {health !== 'down' ? (
            <Button onClick={() => setNodeHealth({ nodeId, health: 'down' })}>
              <Icon icon={Power} />
              Fail node
            </Button>
          ) : null}
          {health !== 'degraded' ? (
            <Button onClick={() => setNodeHealth({ nodeId, health: 'degraded' })}>
              <Icon icon={Gauge} />
              Degrade node
            </Button>
          ) : null}
          {health !== undefined || failedInstances > 0 ? (
            <Button onClick={() => setNodeHealth({ nodeId, health: null })}>
              <Icon icon={RotateCcw} />
              Recover node
            </Button>
          ) : null}
        </>
      ) : null}
      <div className={styles['node-actions__divider']} />
      <Button onClick={() => deleteNodes([nodeId])}>
        <Icon icon={X} />
        {`Delete ${noun}`}
      </Button>
    </div>
  );
}
