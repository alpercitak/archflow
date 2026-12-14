import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { Circle, Diamond } from 'lucide-react';
import { useMemo } from 'react';
import NodeActions from '@/components/app/node-actions';
import { edgesAtom, nodesAtom, selectedNodeIdAtom, selectedNodesAtom } from '@/stores/diagram';
import {
  addedInstancesAtom,
  capacityReportAtom,
  effectiveHealthAtom,
  failedInstancesAtom,
  simulationResultAtom,
} from '@/stores/simulation';
import { CACHING_TYPES, SIM_DEFAULTS } from '@/stores/simulation/constants';
import { isBlockType } from '@/utils/is-block';
import { runningInstances } from '@/utils/running-instances';
import CapacityReport from './components/capacity-report';
import FaultFields from './components/fault-fields';
import InputField from './components/input-field';
import NumberField from './components/number-field';
import ProfileFields from './components/profile-fields';
import styles from './index.module.css';

export default function NodeInspector() {
  const nodes = useAtomValue(nodesAtom);
  const edges = useAtomValue(edgesAtom);
  const selectedNodeId = useAtomValue(selectedNodeIdAtom);
  const simResult = useAtomValue(simulationResultAtom);
  const health = useAtomValue(effectiveHealthAtom);
  const report = useAtomValue(capacityReportAtom);
  const failedInstances = useAtomValue(failedInstancesAtom);
  const addedInstances = useAtomValue(addedInstancesAtom);
  const selection = useAtomValue(selectedNodesAtom);

  const selectedNode = useMemo(() => nodes.find((node) => node.id === selectedNodeId) ?? null, [nodes, selectedNodeId]);

  const selectedNodeConnections = useMemo(() => {
    if (!selectedNodeId) {
      return 0;
    }
    return edges.filter((edge) => edge.from === selectedNodeId || edge.to === selectedNodeId).length;
  }, [edges, selectedNodeId]);

  const [first, second] = selection;
  if (first && second) {
    return (
      <div className={styles['node-inspector']}>
        <div className={styles['node-inspector__header']}>
          <div className={styles['node-inspector__title']}>selection</div>
          <div className={styles['node-inspector__name']}>{`${selection.length} nodes`}</div>
        </div>
        <div className={styles['node-inspector__section']}>
          <div className={styles['node-inspector__section-title']}>Actions</div>
          <NodeActions nodeId={first.id} />
        </div>
      </div>
    );
  }

  if (!selectedNode) {
    return (
      <div className={clsx(styles['node-inspector'], !report && styles['node-inspector--empty'])}>
        {report ? (
          <CapacityReport report={report} />
        ) : (
          <div className={styles['node-inspector__empty']}>
            <Diamond />
            <div className={styles['node-inspector__empty-title']}>Select a node to inspect its properties</div>
          </div>
        )}
      </div>
    );
  }

  const sim = simResult?.nodes.get(selectedNode.id);
  const nodeHealth = health.get(selectedNode.id);
  const failed = failedInstances.get(selectedNode.id);
  const added = addedInstances.get(selectedNode.id);
  const instances = (selectedNode.replicas ?? 1) + (added ?? 0);

  return (
    <div className={styles['node-inspector']}>
      <div className={styles['node-inspector__header']}>
        <div className={styles['node-inspector__title']}>{selectedNode.type}</div>
        <div className={styles['node-inspector__name']}>{selectedNode.label}</div>
      </div>
      <div className={styles['node-inspector__section']}>
        <div className={styles['node-inspector__section-title']}>Properties</div>
        <InputField node={selectedNode} label="Label" field="label" />
        {selectedNode.type !== 'group' ? (
          <>
            <InputField node={selectedNode} label="Sublabel" field="meta" />
            <InputField node={selectedNode} label="Protocol" field="tag" />
          </>
        ) : null}
        {selectedNode.type === 'client' ? (
          <>
            <NumberField node={selectedNode} label="Load rps" field="load" placeholder={SIM_DEFAULTS.client.load} />
            <ProfileFields node={selectedNode} />
          </>
        ) : null}
        {selectedNode.type !== 'client' && isBlockType(selectedNode.type) ? (
          <>
            <NumberField
              node={selectedNode}
              label="Rps each"
              field="capacity"
              placeholder={SIM_DEFAULTS[selectedNode.type].capacity}
            />
            <NumberField node={selectedNode} label="Instances" field="replicas" placeholder={1} count />
            <NumberField
              node={selectedNode}
              label="Max instances"
              field="maxReplicas"
              placeholder={selectedNode.replicas ?? 1}
              count
            />
            {CACHING_TYPES.has(selectedNode.type) ? (
              <NumberField node={selectedNode} label="Hit ratio %" field="hitPct" placeholder={0} max={100} />
            ) : null}
            <NumberField
              node={selectedNode}
              label="Latency ms"
              field="latencyMs"
              placeholder={SIM_DEFAULTS[selectedNode.type].latencyMs}
            />
          </>
        ) : null}
        {isBlockType(selectedNode.type) ? <FaultFields node={selectedNode} /> : null}
      </div>
      {selectedNode.type !== 'group' ? (
        <div className={styles['node-inspector__section']}>
          <div className={styles['node-inspector__section-title']}>Status</div>
          {sim ? (
            <>
              <div className={styles['node-inspector__property']}>
                <span className={styles['node-inspector__property-label']}>state</span>
                <span className={styles['node-inspector__property-value']}>
                  <Circle fill="currentColor" size={6} />
                  {sim.status}
                </span>
              </div>
              <div className={styles['node-inspector__property']}>
                <span className={styles['node-inspector__property-label']}>load</span>
                <span className={styles['node-inspector__property-value']}>{`${Math.round(sim.inRps)} rps`}</span>
              </div>
              {selectedNode.type !== 'client' ? (
                <div className={styles['node-inspector__property']}>
                  <span className={styles['node-inspector__property-label']}>utilization</span>
                  <span className={styles['node-inspector__property-value']}>
                    {`${Math.round(sim.utilization * 100)}%`}
                  </span>
                </div>
              ) : null}
              <div className={styles['node-inspector__property']}>
                <span className={styles['node-inspector__property-label']}>latency</span>
                <span className={styles['node-inspector__property-value']}>{`${Math.round(sim.latencyMs)} ms`}</span>
              </div>
            </>
          ) : null}
          {nodeHealth ? (
            <div className={styles['node-inspector__property']}>
              <span className={styles['node-inspector__property-label']}>health</span>
              <span className={styles['node-inspector__property-value']}>{nodeHealth}</span>
            </div>
          ) : null}
          {failed || added ? (
            <div className={styles['node-inspector__property']}>
              <span className={styles['node-inspector__property-label']}>instances up</span>
              <span className={styles['node-inspector__property-value']}>
                {`${runningInstances({ ...selectedNode, replicas: instances }, failed)} of ${instances}`}
              </span>
            </div>
          ) : null}
          <div className={styles['node-inspector__property']}>
            <span className={styles['node-inspector__property-label']}>connections</span>
            <span className={styles['node-inspector__property-value']}>{selectedNodeConnections}</span>
          </div>
        </div>
      ) : null}
      <div className={styles['node-inspector__section']}>
        <div className={styles['node-inspector__section-title']}>Actions</div>
        <NodeActions nodeId={selectedNode.id} />
      </div>
    </div>
  );
}
