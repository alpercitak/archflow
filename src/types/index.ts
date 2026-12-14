export type NodeType =
  | 'client'
  | 'gateway'
  | 'service'
  | 'db'
  | 'cache'
  | 'storage'
  | 'queue'
  | 'cdn'
  | 'lb'
  | 'ext'
  | 'note';

export type Port = 'top' | 'right' | 'bottom' | 'left';

export type LoadProfileKind = 'ramp' | 'spike' | 'wave';

export interface LoadProfile {
  kind: LoadProfileKind;
  peak: number;
  startS: number;
  durationS: number;
}

export interface NodeFault {
  health: NodeHealth;
  startS: number;
  durationS: number;
}

export interface DiagramNode extends Position {
  id: number;
  type: NodeType;
  label: string;
  meta: string;
  tag: string;
  load?: number;
  capacity?: number;
  // Identical instances sharing the node's traffic; capacity is per instance. Absent means one.
  replicas?: number;
  // Caches and CDNs: percent of requests answered without calling onward. Absent means 0.
  hitPct?: number;
  latencyMs?: number;
  profile?: LoadProfile;
  fault?: NodeFault;
}

export type NodeTemplate = Pick<DiagramNode, 'type' | 'label' | 'meta'>;

export type DiagramEdge = {
  id: number;
  label: string;
  from: number;
  to: number;
  fromPort: Port;
  toPort: Port;
  // Percent of the source's requests sent here; a relative weight on load balancers and gateways. Absent means 100.
  sharePct?: number;
  // Times the source sends a failed request again. Absent means 0.
  retries?: number;
  // How long the source waits for an answer before counting the attempt as failed. Absent means forever.
  timeoutMs?: number;
};

export type ConnectingState = {
  nodeId: number;
  port: Port;
};

export interface Position {
  x: number;
  y: number;
}

export type SimStatus = 'idle' | 'ok' | 'warn' | 'overloaded' | 'down';

export type NodeHealth = 'down' | 'degraded';

// A share of requests that all have the same chance of succeeding. Requests differ in what they need (a cache miss,
// an optional call), and a retry is the same request again, so it needs the same things.
export interface RequestClass {
  weight: number;
  ok: number;
  // Mean time to an answer; only tracked when some connection has a timeout.
  ms: number;
}

export interface SimNodeResult {
  inRps: number;
  utilization: number;
  status: SimStatus;
  latencyMs: number;
}

export interface SimSample {
  t: number;
  throughputRps: number;
  droppedRps: number;
  latencyMs: number;
}

export interface SimEvent {
  t: number;
  nodeId: number;
  health: NodeHealth | 'recovered';
}

export interface SimResult {
  nodes: Map<number, SimNodeResult>;
  edges: Map<number, number>;
  clientLatencyMs: Map<number, number>;
  throughputRps: number;
  droppedRps: number;
  ignoredEdgeIds: Array<number>;
}
