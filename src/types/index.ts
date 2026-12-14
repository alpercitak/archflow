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
  | 'note'
  | 'group';

// Types that carry traffic; notes and groups only annotate the diagram.
export type BlockType = Exclude<NodeType, 'note' | 'group'>;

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
  // Autoscaling adds instances up to this many while simulating. Absent, or not above replicas, means it is off.
  maxReplicas?: number;
  // Caches and CDNs: percent of requests answered without calling onward. Absent means 0.
  hitPct?: number;
  latencyMs?: number;
  profile?: LoadProfile;
  fault?: NodeFault;
  // Size of a group box; other nodes size themselves to their content.
  width?: number;
  height?: number;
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
  // Stops calling a target that keeps failing, then probes it before resuming.
  breaker?: boolean;
};

export interface BreakerState {
  phase: 'closed' | 'open' | 'half-open';
  // When an open or half-open phase ends.
  untilS: number;
  // How long a closed breaker has seen too many failures.
  failingS: number;
  // The connection's ends, so that a reused edge id doesn't inherit another breaker's state.
  route: string;
}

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

export interface AutoscaleState {
  // Instances in service beyond the node's replicas.
  added: number;
  // When each booting instance starts serving.
  readyAtS: Array<number>;
  // How long the node has had more instances than it needs.
  surplusS: number;
}

export interface NodeEvent {
  t: number;
  nodeId: number;
  health: NodeHealth | 'recovered' | 'instance-down' | 'scaled';
  // How many of the node's instances are failed, on 'instance-down' events.
  instancesDown?: number;
  // How many instances the node has, on 'scaled' events.
  instances?: number;
}

export interface BreakerEvent {
  t: number;
  edgeId: number;
  // The connection's ends.
  from: number;
  to: number;
  health: `breaker-${BreakerState['phase']}`;
}

export type SimEvent = NodeEvent | BreakerEvent;

export interface SimResult {
  nodes: Map<number, SimNodeResult>;
  edges: Map<number, number>;
  clientLatencyMs: Map<number, number>;
  throughputRps: number;
  droppedRps: number;
  // Share of attempts failing on each connection that was called.
  edgeFailures: Map<number, number>;
  ignoredEdgeIds: Array<number>;
}
