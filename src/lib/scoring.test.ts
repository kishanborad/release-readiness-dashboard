import { describe, expect, it } from 'vitest';
import { PRESETS, buildChecks, clonePreset, computeScore } from './scoring';
import { noteFilename, noteText } from './releaseNote';

function preset(id: string) {
  const found = PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`missing preset ${id}`);
  return clonePreset(found);
}

describe('sample presets', () => {
  it('Checkout v2.4 scores 94 and calls Go', () => {
    const result = computeScore(preset('checkout'));
    expect(result.score).toBe(94);
    expect(result.call).toBe('Go');
    expect(result.hard).toHaveLength(0);
    expect(result.riskLabel).toBe('Low risk');
  });

  it('Search v1.9 scores 71 and calls Conditional Go', () => {
    const result = computeScore(preset('search'));
    expect(result.score).toBe(71);
    expect(result.call).toBe('Conditional Go');
    expect(result.hard).toHaveLength(0);
  });

  it('Billing v3.1 scores 48 and calls No-Go with both hard blockers', () => {
    const result = computeScore(preset('billing'));
    expect(result.score).toBe(48);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toEqual(['p0', 'rb']);
    expect(result.risk).toBeGreaterThanOrEqual(60);
  });
});

describe('hard blockers override the score', () => {
  it('one open P0 forces No-Go on an otherwise Go release', () => {
    const state = preset('checkout');
    state.defects.p0 = 1;
    const result = computeScore(state);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toContain('p0');
  });

  it('an untested rollback plan forces No-Go on an otherwise Go release', () => {
    const state = preset('checkout');
    state.rbTested = false;
    const result = computeScore(state);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toContain('rb');
  });

  it('defect health floors at zero instead of going negative', () => {
    const state = preset('billing');
    state.defects = { p0: 3, p1: 9, p2: 20, p3: 30 };
    expect(computeScore(state).parts.defects).toBe(0);
  });
});

describe('sign-off gate and waiver', () => {
  it('missing sign-off holds the call at No-Go', () => {
    const state = preset('checkout');
    state.signers[2].ready = false;
    const result = computeScore(state);
    expect(result.signoffBlocked).toBe(true);
    expect(result.call).toBe('No-Go');
  });

  it('a recorded waiver lets the call follow the score again', () => {
    const state = preset('checkout');
    state.signers[2].ready = false;
    state.waiver = true;
    const result = computeScore(state);
    expect(result.signoffBlocked).toBe(false);
    expect(result.call).toBe('Go');
  });

  it('a waiver does not clear hard blockers', () => {
    const state = preset('billing');
    state.waiver = true;
    expect(computeScore(state).call).toBe('No-Go');
  });
});

describe('score bands', () => {
  it('perfect inputs score 100', () => {
    const state = preset('checkout');
    state.coverage = 100;
    state.pass = 100;
    state.defects = { p0: 0, p1: 0, p2: 0, p3: 0 };
    state.perf = 100;
    const result = computeScore(state);
    expect(result.score).toBe(100);
    expect(result.call).toBe('Go');
  });

  it('rollback points split 5 documented, 7 tested, 3 monitoring', () => {
    const state = preset('checkout');
    state.rbDoc = true;
    state.rbTested = false;
    state.monitoring = true;
    expect(computeScore(state).parts.rollback).toBe(8);
  });
});

describe('checks and release note', () => {
  it('Billing checks flag both hard blockers', () => {
    const state = preset('billing');
    const checks = buildChecks(state, computeScore(state));
    expect(checks.filter((c) => c.hard).map((c) => c.title)).toEqual([
      '1 open P0 defect',
      'Rollback plan not tested',
    ]);
  });

  it('note text carries the call, score and blockers', () => {
    const state = preset('billing');
    const result = computeScore(state);
    const text = noteText(state, result, buildChecks(state, result));
    expect(text).toContain('CALL: No-Go');
    expect(text).toContain('Readiness 48/100');
    expect(text).toContain('1 open P0 defect');
  });

  it('note filename slugs the release name and version', () => {
    expect(noteFilename(preset('checkout'))).toBe('release-note-checkout-v2.4.html');
  });
});
