import { describe, expect, it } from 'vitest';
import { PRESETS, buildChecks, clonePreset, computeScore } from './scoring';
import { noteFilename, noteText } from './releaseNote';

function preset(id: string) {
  const found = PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`missing preset ${id}`);
  return clonePreset(found);
}

describe('benchmark presets', () => {
  it('Elite performer scores 93 and calls Go', () => {
    const result = computeScore(preset('elite'));
    expect(result.score).toBe(93);
    expect(result.call).toBe('Go');
    expect(result.hard).toHaveLength(0);
    expect(result.riskLabel).toBe('Low risk');
  });

  it('Medium performer scores 71 and calls Conditional Go', () => {
    const result = computeScore(preset('medium'));
    expect(result.score).toBe(71);
    expect(result.call).toBe('Conditional Go');
    expect(result.hard).toHaveLength(0);
  });

  it('Low performer scores 47 and calls No-Go with both hard blockers', () => {
    const result = computeScore(preset('low'));
    expect(result.score).toBe(47);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toEqual(['p0', 'rb']);
    expect(result.risk).toBeGreaterThanOrEqual(60);
  });
});

describe('hard blockers override the score', () => {
  it('one open P0 forces No-Go on an otherwise Go release', () => {
    const state = preset('elite');
    state.defects.p0 = 1;
    const result = computeScore(state);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toContain('p0');
  });

  it('an untested rollback plan forces No-Go on an otherwise Go release', () => {
    const state = preset('elite');
    state.rbTested = false;
    const result = computeScore(state);
    expect(result.call).toBe('No-Go');
    expect(result.hard.map((h) => h.key)).toContain('rb');
  });

  it('defect health floors at zero instead of going negative', () => {
    const state = preset('low');
    state.defects = { p0: 3, p1: 9, p2: 20, p3: 30 };
    expect(computeScore(state).parts.defects).toBe(0);
  });
});

describe('sign-off gate and waiver', () => {
  it('missing sign-off holds the call at No-Go', () => {
    const state = preset('elite');
    state.signers[2].ready = false;
    const result = computeScore(state);
    expect(result.signoffBlocked).toBe(true);
    expect(result.call).toBe('No-Go');
  });

  it('a recorded waiver lets the call follow the score again', () => {
    const state = preset('elite');
    state.signers[2].ready = false;
    state.waiver = true;
    const result = computeScore(state);
    expect(result.signoffBlocked).toBe(false);
    expect(result.call).toBe('Go');
  });

  it('a waiver does not clear hard blockers', () => {
    const state = preset('low');
    state.waiver = true;
    expect(computeScore(state).call).toBe('No-Go');
  });
});

describe('score bands', () => {
  it('perfect inputs score 100', () => {
    const state = preset('elite');
    state.coverage = 100;
    state.pass = 100;
    state.defects = { p0: 0, p1: 0, p2: 0, p3: 0 };
    state.perf = 100;
    const result = computeScore(state);
    expect(result.score).toBe(100);
    expect(result.call).toBe('Go');
  });

  it('rollback points split 5 documented, 7 tested, 3 monitoring', () => {
    const state = preset('elite');
    state.rbDoc = true;
    state.rbTested = false;
    state.monitoring = true;
    expect(computeScore(state).parts.rollback).toBe(8);
  });
});

describe('checks and release note', () => {
  it('Low performer checks flag both hard blockers', () => {
    const state = preset('low');
    const checks = buildChecks(state, computeScore(state));
    expect(checks.filter((c) => c.hard).map((c) => c.title)).toEqual([
      '1 open P0 defect',
      'Rollback plan not tested',
    ]);
  });

  it('note text carries the call, score and blockers', () => {
    const state = preset('low');
    const result = computeScore(state);
    const text = noteText(state, result, buildChecks(state, result));
    expect(text).toContain('CALL: No-Go');
    expect(text).toContain('Readiness 47/100');
    expect(text).toContain('1 open P0 defect');
  });

  it('note filename slugs the release name and version', () => {
    expect(noteFilename(preset('elite'))).toBe('release-note-elite-performer-dora 2024.html');
  });
});
