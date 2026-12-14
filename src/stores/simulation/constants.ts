import type { NodeType } from '@/types';

export const SIM_DEFAULTS: Record<Exclude<NodeType, 'note'>, { load: number; capacity: number; latencyMs: number }> = {
  client: { load: 100, capacity: Number.POSITIVE_INFINITY, latencyMs: 0 },
  gateway: { load: 0, capacity: 2000, latencyMs: 5 },
  lb: { load: 0, capacity: 5000, latencyMs: 1 },
  cdn: { load: 0, capacity: 10000, latencyMs: 2 },
  service: { load: 0, capacity: 300, latencyMs: 20 },
  db: { load: 0, capacity: 500, latencyMs: 10 },
  cache: { load: 0, capacity: 5000, latencyMs: 1 },
  queue: { load: 0, capacity: 2000, latencyMs: 2 },
  storage: { load: 0, capacity: 200, latencyMs: 30 },
  ext: { load: 0, capacity: 100, latencyMs: 100 },
};

export const ROUTING_TYPES: ReadonlySet<NodeType> = new Set<NodeType>(['lb', 'gateway']);
export const CACHING_TYPES: ReadonlySet<NodeType> = new Set<NodeType>(['cache', 'cdn']);
export const ASYNC_TYPES: ReadonlySet<NodeType> = new Set<NodeType>(['queue']);

// Capacity it costs to turn one request away, as a fraction of serving it. This is why an overloaded node gets slower
// rather than holding at its limit: at 2x capacity it serves 75%, and at 5x nothing.
export const REJECTION_COST = 0.2;

export const WARN_UTILIZATION = 0.7;
export const MAX_QUEUE_FACTOR = 20;
export const DEGRADED_CAPACITY_FACTOR = 0.5;
export const DEGRADED_LATENCY_FACTOR = 2;

export const MAX_RETRIES = 5;
// Retries add load, which causes more failures and more retries; the simulation repeats until this settles.
export const RETRY_MAX_PASSES = 500;
export const RETRY_TOLERANCE = 1e-6;
// A collapsing node sends less downstream, so full steps can bounce between two answers; after this many passes, take
// smaller ones.
export const RETRY_FULL_STEP_PASSES = 100;
export const RETRY_DAMPING = 0.25;
// Kinds of request tracked per node; beyond this, the most alike are merged.
export const MAX_REQUEST_CLASSES = 8;

// A circuit breaker opens after failures stay above the threshold, rejects everything for a while, then lets a few
// probes through: it closes if they mostly succeed and opens again if not.
export const BREAKER_FAILURE_THRESHOLD = 0.5;
export const BREAKER_TRIP_S = 2;
export const BREAKER_OPEN_S = 10;
export const BREAKER_PROBE_SHARE = 0.1;
export const BREAKER_PROBE_S = 2;

// Autoscaling adds instances to keep each near the target utilization. They take time to boot, and are removed only
// after a lull, so a short dip doesn't undo them.
export const AUTOSCALE_TARGET_UTILIZATION = WARN_UTILIZATION;
export const AUTOSCALE_BOOT_S = 3;
export const AUTOSCALE_IN_AFTER_S = 10;

export const SIM_TICK_MS = 100;
export const SIM_SPEEDS = [1, 2, 5, 10] as const;
export const SIM_HISTORY_SIZE = 300;
export const SIM_PROFILE_DEFAULTS = { peakFactor: 5, startS: 5, durationS: 30 } as const;
export const CRASH_AFTER_S = 5;
export const RECOVER_AFTER_S = 15;
export const SIM_FAULT_DEFAULTS = { startS: 10, durationS: 20 } as const;
