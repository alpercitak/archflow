import { createStore } from 'jotai';
import {
  loadDiagramActionAtom,
  simAutoFailAtom,
  simHistoryAtom,
  simulationEnabledAtom,
  tickSimulationActionAtom,
} from '@/stores/simulation';
import { SIM_TICK_MS } from '@/stores/simulation/constants';
import { describe, expect, it } from 'bun:test';
import { SCENARIOS, type Scenario } from './constants';

// Share of requests succeeding at each tick of a scenario.
const play = (id: string, seconds: number, change: (s: Scenario) => Scenario = (s) => s): Array<number> => {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`no scenario ${id}`);
  }
  const scenario = change(found);
  const store = createStore();
  store.set(loadDiagramActionAtom, scenario);
  store.set(simulationEnabledAtom, true);
  store.set(simAutoFailAtom, scenario.autoFail ?? true);
  for (let i = 0; i < (seconds * 1000) / SIM_TICK_MS; i++) {
    store.set(tickSimulationActionAtom, SIM_TICK_MS / 1000);
  }
  return store.get(simHistoryAtom).map((s) => s.throughputRps / (s.throughputRps + s.droppedRps));
};

const mean = (values: Array<number>): number => values.reduce((sum, v) => sum + v, 0) / values.length;

const without =
  (setting: 'retries' | 'breaker') =>
  (scenario: Scenario): Scenario => ({
    ...scenario,
    edges: scenario.edges.map((edge) => ({ ...edge, [setting]: undefined })),
  });

describe('retry storm', () => {
  it('is an outage during the spike, and only because of the retries', () => {
    // t = 10s, inside the spike.
    expect(play('retry-storm', 10).at(-1)).toBeLessThan(0.05);
    expect(play('retry-storm', 10, without('retries')).at(-1)).toBeGreaterThan(0.85);
  });
});

describe('bad instance', () => {
  it('succeeds about half the time without circuit breakers and about 90% with them', () => {
    expect(mean(play('bad-instance', 30, without('breaker')))).toBeCloseTo(0.5, 1);
    expect(mean(play('bad-instance', 30).slice(50))).toBeGreaterThan(0.85);
  });
});
