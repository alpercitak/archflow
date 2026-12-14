import { MAX_RETRIES } from '@/stores/simulation/constants';
import type { DiagramEdge, DiagramNode, LoadProfileKind, NodeHealth, NodeTemplate, NodeType, Port } from '@/types';
import { NODE_TYPES } from '@/utils/node-tag';

const PORTS: ReadonlyArray<Port> = ['top', 'right', 'bottom', 'left'];

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isAmount = (value: unknown): boolean => Number.isFinite(value) && Number(value) >= 0;

const isOptionalAmount = (value: unknown): boolean => value === undefined || isAmount(value);

const isOptionalPercent = (value: unknown): boolean =>
  value === undefined || (Number.isFinite(value) && Number(value) >= 0 && Number(value) <= 100);

const isOptionalReplicas = (value: unknown): boolean =>
  value === undefined || (Number.isInteger(value) && Number(value) >= 1);

const isOptionalRetries = (value: unknown): boolean =>
  value === undefined || (Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_RETRIES);

const isOptionalTimeout = (value: unknown): boolean => value === undefined || (isAmount(value) && Number(value) > 0);

const LOAD_PROFILE_KINDS: ReadonlyArray<LoadProfileKind> = ['ramp', 'spike', 'wave'];

const isOptionalProfile = (value: unknown): boolean =>
  value === undefined ||
  (isObject(value) &&
    LOAD_PROFILE_KINDS.includes(value.kind as LoadProfileKind) &&
    isAmount(value.peak) &&
    isAmount(value.startS) &&
    isAmount(value.durationS));

const NODE_HEALTHS: ReadonlyArray<NodeHealth> = ['down', 'degraded'];

const isOptionalFault = (value: unknown): boolean =>
  value === undefined ||
  (isObject(value) &&
    NODE_HEALTHS.includes(value.health as NodeHealth) &&
    isAmount(value.startS) &&
    isAmount(value.durationS));

export const isNodeTemplate = (value: unknown): value is NodeTemplate =>
  isObject(value) &&
  NODE_TYPES.includes(value.type as NodeType) &&
  typeof value.label === 'string' &&
  typeof value.meta === 'string';

export const isNode = (value: unknown): value is DiagramNode =>
  isObject(value) &&
  Number.isFinite(value.id) &&
  Number.isFinite(value.x) &&
  Number.isFinite(value.y) &&
  typeof value.label === 'string' &&
  typeof value.meta === 'string' &&
  typeof value.tag === 'string' &&
  NODE_TYPES.includes(value.type as NodeType) &&
  isOptionalAmount(value.load) &&
  isOptionalAmount(value.capacity) &&
  isOptionalReplicas(value.replicas) &&
  isOptionalReplicas(value.maxReplicas) &&
  isOptionalPercent(value.hitPct) &&
  isOptionalAmount(value.latencyMs) &&
  isOptionalProfile(value.profile) &&
  isOptionalFault(value.fault) &&
  isOptionalAmount(value.width) &&
  isOptionalAmount(value.height);

export const isEdge = (value: unknown): value is DiagramEdge =>
  isObject(value) &&
  Number.isFinite(value.id) &&
  Number.isFinite(value.from) &&
  Number.isFinite(value.to) &&
  typeof value.label === 'string' &&
  PORTS.includes(value.fromPort as Port) &&
  PORTS.includes(value.toPort as Port) &&
  isOptionalPercent(value.sharePct) &&
  isOptionalRetries(value.retries) &&
  isOptionalTimeout(value.timeoutMs) &&
  (value.breaker === undefined || typeof value.breaker === 'boolean');

export const hasUniqueIds = (items: Array<{ id: number }>): boolean =>
  new Set(items.map((item) => item.id)).size === items.length;
