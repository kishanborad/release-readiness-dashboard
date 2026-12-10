export type Call = 'Go' | 'Conditional Go' | 'No-Go';

export interface Signer {
  role: string;
  name: string;
  ready: boolean;
}

export interface ReleaseState {
  id: string;
  name: string;
  version: string;
  date: string;
  owner: string;
  tagline: string;
  coverage: number;
  pass: number;
  defects: { p0: number; p1: number; p2: number; p3: number };
  perf: number;
  rbDoc: boolean;
  rbTested: boolean;
  monitoring: boolean;
  rbPlan: string;
  signers: Signer[];
  waiver: boolean;
  waiverNote: string;
}

/**
 * Benchmark presets grounded in published industry data, not real releases.
 * Delivery figures come from the DORA 2024 Accelerate State of DevOps
 * Report performance levels (elite, medium and low clusters). Coverage
 * anchors are the Google Testing Blog tiers: 60 percent acceptable,
 * 75 percent commendable, 90 percent exemplary. Defect counts are
 * modelled fills consistent with Capers Jones defect removal efficiency
 * data (United States average about 85 percent, best in class above
 * 95 percent, weakest below 80 percent). Performance scores and the
 * medium and low pass rates are modelled fills between the sourced
 * anchors. Sources are cited in the README Data sources section.
 */
export const PRESETS: ReleaseState[] = [
  {
    id: 'elite',
    name: 'Elite performer',
    version: 'DORA 2024',
    date: '2026-11-28',
    owner: 'Product Owner',
    tagline: 'DORA 2024 elite cluster: on-demand deploys, 5 percent change fail rate, recovery under one hour',
    coverage: 90,
    pass: 99,
    defects: { p0: 0, p1: 0, p2: 2, p3: 4 },
    perf: 95,
    rbDoc: true,
    rbTested: true,
    monitoring: true,
    rbPlan:
      'Automated rollback behind a feature flag, rehearsed in staging. Elite performers in the DORA 2024 report recover from a failed deployment in less than one hour and hold a 5 percent change fail rate, so recovery is a routine operation, not an event.',
    signers: [
      { role: 'QA', name: 'QA Lead', ready: true },
      { role: 'Engineering', name: 'Engineering Manager', ready: true },
      { role: 'Product', name: 'Product Owner', ready: true },
    ],
    waiver: false,
    waiverNote: '',
  },
  {
    id: 'medium',
    name: 'Medium performer',
    version: 'DORA 2024',
    date: '2026-12-02',
    owner: 'Product Owner',
    tagline: 'DORA 2024 medium cluster: weekly to monthly deploys, 10 percent change fail rate, recovery under one day',
    coverage: 75,
    pass: 95,
    defects: { p0: 0, p1: 2, p2: 6, p3: 9 },
    perf: 80,
    rbDoc: true,
    rbTested: true,
    monitoring: true,
    rbPlan:
      'Restore the previous release from the artifact registry and purge caches, rehearsed in staging. Medium performers in the DORA 2024 report recover from a failed deployment in less than one day, with a 10 percent change fail rate.',
    signers: [
      { role: 'QA', name: 'QA Lead', ready: true },
      { role: 'Engineering', name: 'Engineering Manager', ready: true },
      { role: 'Product', name: 'Product Owner', ready: true },
    ],
    waiver: false,
    waiverNote: '',
  },
  {
    id: 'low',
    name: 'Low performer',
    version: 'DORA 2024',
    date: '2026-12-05',
    owner: 'Product Owner',
    tagline: 'DORA 2024 low cluster: monthly to six-monthly deploys, 40 percent change fail rate, recovery one week to one month',
    coverage: 60,
    pass: 88,
    defects: { p0: 1, p1: 4, p2: 8, p3: 12 },
    perf: 65,
    rbDoc: true,
    rbTested: false,
    monitoring: false,
    rbPlan:
      'Plan drafted: restore the database from the pre-release snapshot and redeploy the previous version. Not yet rehearsed, and the snapshot restore time is unmeasured. Low performers in the DORA 2024 report take between one week and one month to recover from a failed deployment, with a 40 percent change fail rate. That is one of the blockers.',
    signers: [
      { role: 'QA', name: 'QA Lead', ready: false },
      { role: 'Engineering', name: 'Engineering Manager', ready: true },
      { role: 'Product', name: 'Product Owner', ready: false },
    ],
    waiver: false,
    waiverNote: '',
  },
];

export const SEVERITIES = [
  { key: 'p0', label: 'P0', name: 'Blocker' },
  { key: 'p1', label: 'P1', name: 'Major' },
  { key: 'p2', label: 'P2', name: 'Minor' },
  { key: 'p3', label: 'P3', name: 'Trivial' },
] as const;

export type SeverityKey = (typeof SEVERITIES)[number]['key'];

export interface ScoreParts {
  coverage: number;
  pass: number;
  defects: number;
  perf: number;
  rollback: number;
}

export interface HardBlocker {
  key: 'p0' | 'rb';
  text: string;
}

export interface ScoreResult {
  parts: ScoreParts;
  score: number;
  scoreCall: Call;
  hard: HardBlocker[];
  missingSigners: Signer[];
  signoffBlocked: boolean;
  call: Call;
  risk: number;
  riskLabel: string;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Five weighted components, 100 points in total:
 * coverage 25, regression pass rate 20, defect health 25,
 * performance 15, rollback and operations 15.
 * 85 and above is a Go, 70 to 84 a Conditional Go, below 70 a No-Go.
 * An open P0, an untested rollback plan, or incomplete sign-off without
 * a waiver forces No-Go whatever the score says.
 */
export function computeScore(state: ReleaseState): ScoreResult {
  const d = state.defects;
  const parts: ScoreParts = {
    coverage: round1(state.coverage * 0.25),
    pass: round1(state.pass * 0.2),
    defects: round1(Math.max(0, 25 - d.p0 * 25 - d.p1 * 4 - d.p2 * 1.5 - d.p3 * 0.25)),
    perf: round1(state.perf * 0.15),
    rollback: (state.rbDoc ? 5 : 0) + (state.rbTested ? 7 : 0) + (state.monitoring ? 3 : 0),
  };
  const score = Math.round(parts.coverage + parts.pass + parts.defects + parts.perf + parts.rollback);
  const scoreCall: Call = score >= 85 ? 'Go' : score >= 70 ? 'Conditional Go' : 'No-Go';

  const hard: HardBlocker[] = [];
  if (d.p0 > 0) {
    hard.push({
      key: 'p0',
      text: `Hard blocker: ${d.p0} open P0 defect${d.p0 > 1 ? 's' : ''}. A P0 blocks release whatever the score says.`,
    });
  }
  if (!state.rbTested) {
    hard.push({
      key: 'rb',
      text: 'Hard blocker: the rollback plan has not been tested. An untested rollback blocks release whatever the score says.',
    });
  }

  const missingSigners = state.signers.filter((s) => !s.ready);
  const signoffBlocked = missingSigners.length > 0 && !state.waiver;
  const call: Call = hard.length > 0 || signoffBlocked ? 'No-Go' : scoreCall;

  let risk = 100 - score;
  if (hard.length > 0 || signoffBlocked) risk = Math.max(risk, 60);
  const riskLabel = call === 'Go' ? 'Low risk' : call === 'Conditional Go' ? 'Medium risk' : 'High risk';

  return { parts, score, scoreCall, hard, missingSigners, signoffBlocked, call, risk, riskLabel };
}

export interface Check {
  status: 'pass' | 'warn' | 'block';
  hard?: boolean;
  title: string;
  detail: string;
}

export function buildChecks(state: ReleaseState, result: ScoreResult): Check[] {
  const d = state.defects;
  const checks: Check[] = [];

  if (state.coverage >= 90)
    checks.push({ status: 'pass', title: `Test coverage ${state.coverage}%`, detail: 'Meets the 90% target for release.' });
  else if (state.coverage >= 80)
    checks.push({ status: 'warn', title: `Test coverage ${state.coverage}%`, detail: 'Below the 90% target. Uncovered paths are untested risk.' });
  else
    checks.push({ status: 'block', title: `Test coverage ${state.coverage}%`, detail: 'Well below the 90% target. Too much of the change is untested to ship with confidence.' });

  if (state.pass >= 98)
    checks.push({ status: 'pass', title: `Regression pass rate ${state.pass}%`, detail: 'Meets the 98% target on the release candidate.' });
  else if (state.pass >= 90)
    checks.push({ status: 'warn', title: `Regression pass rate ${state.pass}%`, detail: 'Below the 98% target. Each failure needs a triage note before ship.' });
  else
    checks.push({ status: 'block', title: `Regression pass rate ${state.pass}%`, detail: 'Below 90%. The suite is signalling real instability in the candidate build.' });

  if (d.p0 === 0)
    checks.push({ status: 'pass', title: 'No open P0 defects', detail: 'No blocker-severity defects against the candidate.' });
  else
    checks.push({ status: 'block', hard: true, title: `${d.p0} open P0 defect${d.p0 > 1 ? 's' : ''}`, detail: 'Hard blocker. Release cannot proceed until every P0 is fixed and verified.' });

  if (d.p1 <= 1)
    checks.push({ status: 'pass', title: `${d.p1} open P1 defect${d.p1 === 1 ? '' : 's'}`, detail: 'Within tolerance, with a fix or deferral note on file.' });
  else if (d.p1 <= 3)
    checks.push({ status: 'warn', title: `${d.p1} open P1 defects`, detail: 'Major defects still open. Ship only with named owners and fix dates.' });
  else
    checks.push({ status: 'block', title: `${d.p1} open P1 defects`, detail: 'Too many major defects open. This volume points to a quality problem, not bad luck.' });

  const minor = d.p2 + d.p3;
  if (minor <= 8)
    checks.push({ status: 'pass', title: `${minor} open P2/P3 defects`, detail: 'Minor backlog is at a normal level for this codebase.' });
  else if (minor <= 16)
    checks.push({ status: 'warn', title: `${minor} open P2/P3 defects`, detail: 'Minor backlog is growing. Acceptable only with a cleanup commitment.' });
  else
    checks.push({ status: 'block', title: `${minor} open P2/P3 defects`, detail: 'Minor backlog is out of hand and dragging the defect score to the floor.' });

  if (state.perf >= 90)
    checks.push({ status: 'pass', title: `Performance score ${state.perf} / 100`, detail: 'Load test is inside the agreed budget with headroom.' });
  else if (state.perf >= 75)
    checks.push({ status: 'warn', title: `Performance score ${state.perf} / 100`, detail: 'Inside budget but short on headroom. Watch latency closely after launch.' });
  else
    checks.push({ status: 'block', title: `Performance score ${state.perf} / 100`, detail: 'Outside the agreed performance budget under load.' });

  if (state.rbDoc)
    checks.push({ status: 'pass', title: 'Rollback plan documented', detail: 'Steps, owner and trigger criteria are written down.' });
  else
    checks.push({ status: 'block', title: 'No rollback plan documented', detail: 'There is no written way back if this release goes wrong.' });

  if (state.rbTested)
    checks.push({ status: 'pass', title: 'Rollback plan tested', detail: 'Rehearsed end to end in staging.' });
  else
    checks.push({ status: 'block', hard: true, title: 'Rollback plan not tested', detail: 'Hard blocker. An unrehearsed rollback is a hope, not a plan.' });

  if (state.monitoring)
    checks.push({ status: 'pass', title: 'Monitoring and alerts live', detail: 'Dashboards and on-call alerts cover the new code paths.' });
  else
    checks.push({ status: 'warn', title: 'Monitoring and alerts not live', detail: 'You would be shipping partly blind. Detection would rely on user reports.' });

  if (result.missingSigners.length === 0)
    checks.push({ status: 'pass', title: 'All three sign-offs ready', detail: 'QA, engineering and product have all marked ready.' });
  else if (state.waiver)
    checks.push({
      status: 'warn',
      title: 'Sign-off covered by waiver',
      detail: `Not ready: ${result.missingSigners.map((s) => s.role).join(', ')}. A waiver is recorded, so the call follows the score.`,
    });
  else
    checks.push({
      status: 'block',
      title: 'Sign-off incomplete',
      detail: `Not ready: ${result.missingSigners.map((s) => `${s.role} (${s.name || 'unnamed'})`).join(', ')}. The call stays No-Go until all three are ready or a waiver is recorded.`,
    });

  return checks;
}

export function verdictWhy(state: ReleaseState, result: ScoreResult): string {
  if (result.hard.length > 0)
    return `The score alone would say ${result.scoreCall}, but hard blockers override it. Clear the blockers below and the call follows the score.`;
  if (result.signoffBlocked)
    return `The score alone would say ${result.scoreCall}, but sign-off is incomplete. The call stays No-Go until all three functions are ready or a waiver is recorded.`;
  if (result.call === 'Go')
    return `Score is in Go territory, there are no hard blockers, and sign-off is complete${state.waiver && result.missingSigners.length ? ' under a recorded waiver' : ''}. Clear to ship on the target date.`;
  if (result.call === 'Conditional Go')
    return 'Score is in the conditional band. Ship only with the borderline items below owned, dated, and watched after launch.';
  return 'Score is below the No-Go line. The blocking and borderline items below are the path back to a shippable release.';
}

export function callClass(call: Call): 'go' | 'cond' | 'nogo' {
  return call === 'Go' ? 'go' : call === 'Conditional Go' ? 'cond' : 'nogo';
}

export function formatDate(iso: string): string {
  if (!iso) return 'date not set';
  const dt = new Date(`${iso}T12:00:00`);
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function clonePreset(preset: ReleaseState): ReleaseState {
  return JSON.parse(JSON.stringify(preset)) as ReleaseState;
}
