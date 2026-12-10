import { useEffect, useMemo, useState } from 'react';
import {
  PRESETS,
  SEVERITIES,
  buildChecks,
  callClass,
  clonePreset,
  computeScore,
  formatDate,
  verdictWhy,
  type ReleaseState,
  type SeverityKey,
} from './lib/scoring';
import { noteBodyHTML, noteDocumentHTML, noteFilename, noteText } from './lib/releaseNote';

const EXPECTED_CALL: Record<string, { text: string; cls: string }> = {
  elite: { text: 'Expected call · Go', cls: 'go' },
  medium: { text: 'Expected call · Conditional Go', cls: 'cond' },
  low: { text: 'Expected call · No-Go · hard blockers', cls: 'nogo' },
};

const CIRC = 402.1;

export default function App() {
  const [activePreset, setActivePreset] = useState<string>('elite');
  const [custom, setCustom] = useState(false);
  const [state, setState] = useState<ReleaseState>(() => clonePreset(PRESETS[0]));
  const [noteOpen, setNoteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => computeScore(state), [state]);
  const checks = useMemo(() => buildChecks(state, result), [state, result]);
  const cls = callClass(result.call);
  const basePreset = PRESETS.find((p) => p.id === activePreset);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNoteOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function loadPreset(id: string) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setState(clonePreset(preset));
    setActivePreset(id);
    setCustom(false);
  }

  // Editing a scored input turns the sample into a custom scenario.
  // Editing names, dates and notes does not, matching the preview.
  function editScored(patch: Partial<ReleaseState>) {
    setState((s) => ({ ...s, ...patch }));
    setCustom(true);
  }
  function editMeta(patch: Partial<ReleaseState>) {
    setState((s) => ({ ...s, ...patch }));
  }
  function stepDefect(key: SeverityKey, dir: number) {
    setState((s) => ({
      ...s,
      defects: { ...s.defects, [key]: Math.max(0, Math.min(99, s.defects[key] + dir)) },
    }));
    setCustom(true);
  }
  function setSignerReady(index: number, ready: boolean) {
    setState((s) => ({
      ...s,
      signers: s.signers.map((signer, i) => (i === index ? { ...signer, ready } : signer)),
    }));
    setCustom(true);
  }
  function setSignerName(index: number, name: string) {
    setState((s) => ({
      ...s,
      signers: s.signers.map((signer, i) => (i === index ? { ...signer, name } : signer)),
    }));
  }

  async function copyNote() {
    const text = noteText(state, result, checks);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Clipboard unavailable; the note stays open for manual copy.
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
  }

  function downloadNote() {
    const blob = new Blob([noteDocumentHTML(state, result, checks)], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = noteFilename(state);
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 400);
  }

  const breakdown = [
    { name: 'Test coverage', pts: result.parts.coverage, max: 25, raw: `${state.coverage}%` },
    { name: 'Regression pass rate', pts: result.parts.pass, max: 20, raw: `${state.pass}%` },
    {
      name: 'Defect health',
      pts: result.parts.defects,
      max: 25,
      raw: `P0 ${state.defects.p0} · P1 ${state.defects.p1} · P2 ${state.defects.p2} · P3 ${state.defects.p3}`,
    },
    { name: 'Performance', pts: result.parts.perf, max: 15, raw: `${state.perf} / 100` },
    {
      name: 'Rollback and ops',
      pts: result.parts.rollback,
      max: 15,
      raw: `${state.rbDoc ? 'Plan ' : ''}${state.rbTested ? '· Tested ' : ''}${state.monitoring ? '· Monitored' : ''}`,
    },
  ];

  const groups = [
    { key: 'block', title: 'Blocking', cls: 'rg-block', ico: '✕' },
    { key: 'warn', title: 'Borderline', cls: 'rg-warn', ico: '!' },
    { key: 'pass', title: 'Passing', cls: 'rg-pass', ico: '✓' },
  ] as const;

  const toggles: Array<{
    key: 'rbDoc' | 'rbTested' | 'monitoring';
    title: string;
    sub: string;
    label: string;
  }> = [
    { key: 'rbDoc', title: 'Rollback plan documented', sub: 'Steps, owner and trigger criteria written down', label: 'Rollback plan documented' },
    { key: 'rbTested', title: 'Rollback plan tested', sub: 'Rehearsed end to end in staging', label: 'Rollback plan tested' },
    { key: 'monitoring', title: 'Monitoring and alerts live', sub: 'Dashboards and on-call alerts cover the new code paths', label: 'Monitoring and alerts live' },
  ];

  return (
    <>
      <div className="wrap">
        <header className="top">
          <p className="kicker">Product · Release Decision Tool</p>
          <h1>Release Readiness Dashboard</h1>
          <p className="lede">
            One screen for the ship decision: coverage, defects, performance and rollback readiness
            roll up into a single score and a Go, Conditional Go, or No-Go call, with the reasons on
            the record.
          </p>
        </header>

        <section className="presets" aria-label="Benchmark profiles">
          <h2>Load a benchmark profile</h2>
          <div className="preset-row">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="preset"
                aria-pressed={!custom && activePreset === p.id}
                onClick={() => loadPreset(p.id)}
              >
                <span className="p-name">
                  {p.name} {p.version} <span className="sample-tag">BENCHMARK</span>
                </span>
                <span className="p-sub">{p.tagline}</span>
                <span className={`p-call ${EXPECTED_CALL[p.id].cls}`}>{EXPECTED_CALL[p.id].text}</span>
              </button>
            ))}
          </div>
          {custom && basePreset && (
            <p className="custom-note show">
              You have edited the numbers, so this is now a custom scenario based on{' '}
              <b>
                {basePreset.name} {basePreset.version}
              </b>
              .{' '}
              <button type="button" onClick={() => loadPreset(activePreset)}>
                Reset to benchmark
              </button>
            </p>
          )}
        </section>

        <section className="verdict" aria-live="polite" aria-label="Release verdict">
          <div className="dial" aria-hidden="true">
            <svg width="148" height="148" viewBox="0 0 148 148">
              <circle cx="74" cy="74" r="64" fill="none" stroke="var(--track)" strokeWidth="11" />
              <circle
                cx="74"
                cy="74"
                r="64"
                fill="none"
                stroke={cls === 'go' ? 'var(--go)' : cls === 'cond' ? '#d99a26' : 'var(--nogo)'}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={(CIRC * (1 - result.score / 100)).toFixed(1)}
              />
            </svg>
            <div className="dial-num">
              <b>{result.score}</b>
              <span>
                Readiness
                <br />
                out of 100
              </span>
            </div>
          </div>
          <div className="verdict-main">
            <div className="release-line">
              <span className="rname">
                {state.name || 'Untitled release'} {state.version}
              </span>
              <span className="rmeta">
                Target ship {formatDate(state.date)} · Owner {state.owner || 'not set'}
              </span>
            </div>
            <div>
              <span className={`call-pill ${cls}`}>
                <span className="dot" />
                <span>{result.call}</span>
              </span>
            </div>
            <p className="verdict-why">{verdictWhy(state, result)}</p>
            {result.hard.length > 0 && (
              <div className="hard-alerts show">
                {result.hard.map((h) => (
                  <div className="hard-alert" key={h.key}>
                    <span aria-hidden="true">⛔</span>
                    <span>{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="verdict-side">
            <div className="stat-box">
              <div className="s-label">Risk score</div>
              <div className="s-value">
                {result.risk} <small>{result.riskLabel}</small>
              </div>
            </div>
            <div className="stat-box">
              <div className="s-label">Score-only call</div>
              <div className="s-value" style={{ fontSize: 16, paddingTop: 4 }}>
                {result.scoreCall} ({result.score})
              </div>
            </div>
            <button
              type="button"
              className="export-btn"
              onClick={() => {
                setCopied(false);
                setNoteOpen(true);
              }}
            >
              Export release note
            </button>
          </div>
        </section>

        <div className="grid">
          <div>
            <section className="card" aria-label="Release details">
              <h3>Release details</h3>
              <p className="card-sub">What is shipping, and when.</p>
              <div className="meta-grid">
                <div>
                  <label htmlFor="fName">Release name</label>
                  <input id="fName" type="text" value={state.name} onChange={(e) => editMeta({ name: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="fVersion">Version</label>
                  <input id="fVersion" type="text" value={state.version} onChange={(e) => editMeta({ version: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="fDate">Target ship date</label>
                  <input id="fDate" type="date" value={state.date} onChange={(e) => editMeta({ date: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="fOwner">Release owner</label>
                  <input id="fOwner" type="text" value={state.owner} onChange={(e) => editMeta({ owner: e.target.value })} />
                </div>
              </div>
            </section>

            <section className="card" aria-label="Test quality">
              <h3>Test quality</h3>
              <p className="card-sub">Automated coverage and the latest full regression run.</p>
              <div className="field">
                <div className="field-head">
                  <label htmlFor="inCoverage">Test coverage</label>
                  <span className="val">{state.coverage}%</span>
                </div>
                <input
                  id="inCoverage"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={state.coverage}
                  onChange={(e) => editScored({ coverage: parseInt(e.target.value, 10) })}
                />
                <div className="scale">
                  <span>0%</span>
                  <span>Target 90%</span>
                  <span>100%</span>
                </div>
              </div>
              <div className="field">
                <div className="field-head">
                  <label htmlFor="inPass">Regression pass rate</label>
                  <span className="val">{state.pass}%</span>
                </div>
                <input
                  id="inPass"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={state.pass}
                  onChange={(e) => editScored({ pass: parseInt(e.target.value, 10) })}
                />
                <div className="scale">
                  <span>0%</span>
                  <span>Target 98%</span>
                  <span>100%</span>
                </div>
                <p className="hint">Share of the regression suite passing on the release candidate build.</p>
              </div>
            </section>

            <section className="card" aria-label="Open defects">
              <h3>Open defects by severity</h3>
              <p className="card-sub">
                Counts against the release candidate. Any open P0 is a hard blocker, whatever the score says.
              </p>
              <div className="defects">
                {SEVERITIES.map((sev) => (
                  <div className={`defect${sev.key === 'p0' && state.defects.p0 > 0 ? ' hot' : ''}`} key={sev.key}>
                    <div className="sev">
                      <span className={`sev-dot sev-${sev.key}`} />
                      {sev.label}
                    </div>
                    <div className="d-name">{sev.name}</div>
                    <div className="stepper">
                      <button type="button" aria-label={`Decrease ${sev.label} defects`} onClick={() => stepDefect(sev.key, -1)}>
                        −
                      </button>
                      <span className="count">{state.defects[sev.key]}</span>
                      <button type="button" aria-label={`Increase ${sev.label} defects`} onClick={() => stepDefect(sev.key, 1)}>
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="card" aria-label="Performance">
              <h3>Performance</h3>
              <p className="card-sub">Load-test result against the agreed performance budget.</p>
              <div className="field">
                <div className="field-head">
                  <label htmlFor="inPerf">Performance score</label>
                  <span className="val">{state.perf} / 100</span>
                </div>
                <input
                  id="inPerf"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={state.perf}
                  onChange={(e) => editScored({ perf: parseInt(e.target.value, 10) })}
                />
                <div className="scale">
                  <span>0</span>
                  <span>Budget met at 90</span>
                  <span>100</span>
                </div>
                <p className="hint">
                  Blends p95 latency, error rate and throughput headroom from the latest load test, scored out of 100.
                </p>
              </div>
            </section>

            <section className="card" aria-label="Rollback and operations">
              <h3>Rollback and operations</h3>
              <p className="card-sub">A rollback plan that has not been tested is a hard blocker.</p>
              {toggles.map((t) => (
                <div className="toggle-row" key={t.key}>
                  <div className="t-text">
                    <b>{t.title}</b>
                    <span>{t.sub}</span>
                  </div>
                  <span className={`toggle-state ${state[t.key] ? 'on' : 'off'}`}>{state[t.key] ? 'Yes' : 'No'}</span>
                  <label className="switch">
                    <input
                      type="checkbox"
                      aria-label={t.label}
                      checked={state[t.key]}
                      onChange={(e) => editScored({ [t.key]: e.target.checked })}
                    />
                    <span className="track-ui" />
                  </label>
                </div>
              ))}
              <div className="field" style={{ borderTop: '1px solid var(--line)', marginTop: 6 }}>
                <div className="field-head">
                  <label htmlFor="inRbPlan">Rollback plan</label>
                </div>
                <textarea
                  id="inRbPlan"
                  rows={3}
                  value={state.rbPlan}
                  onChange={(e) => editMeta({ rbPlan: e.target.value })}
                />
              </div>
            </section>
          </div>

          <div>
            <section className="card" aria-label="Score breakdown">
              <h3>How the score is built</h3>
              <p className="card-sub">Five weighted components, 100 points in total. The score updates live as you edit.</p>
              <div>
                {breakdown.map((row) => {
                  const pct = Math.max(0, Math.min(100, (row.pts / row.max) * 100));
                  const barCls = pct >= 75 ? '' : pct >= 45 ? 'warn' : 'bad';
                  return (
                    <div className="bd-row" key={row.name}>
                      <div className="bd-head">
                        <span className="bd-name">
                          {row.name}: {row.raw}
                        </span>
                        <span className="bd-pts">
                          {Math.round(row.pts * 10) / 10} / {row.max}
                        </span>
                      </div>
                      <div className="bar">
                        <i className={barCls} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="bd-total">
                <span>Readiness score</span>
                <span className="mono">{result.score} / 100</span>
              </div>
              <p className="threshold-note">
                85 and above is a Go · 70 to 84 is a Conditional Go · below 70 is a No-Go. Hard blockers and
                missing sign-offs override the score.
              </p>
            </section>

            <section className="card" aria-label="Reasons behind the call">
              <h3>Reasons behind the call</h3>
              <p className="card-sub">Every check, grouped by what it does to the decision.</p>
              <div>
                {groups.map((g) => {
                  const items = checks.filter((c) => c.status === g.key);
                  return (
                    <div className={`reason-group ${g.cls}`} key={g.key}>
                      <h4>
                        {g.title} <span className="n">{items.length}</span>
                      </h4>
                      {items.length === 0 && <p className="none-note">None.</p>}
                      {items.map((c) => (
                        <div className={`reason ${g.key}`} key={c.title}>
                          <span className="r-ico" aria-hidden="true">
                            {g.ico}
                          </span>
                          <div className="r-body">
                            <b>
                              {c.title}
                              {c.hard && <span className="hard-tag">HARD BLOCKER</span>}
                            </b>
                            <span className="r-desc">{c.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        <section className="card" style={{ marginTop: 18 }} aria-label="Sign-off">
          <h3>Sign-off</h3>
          <p className="card-sub">
            The call stays No-Go until QA, engineering and product have all marked ready, or a waiver is recorded.
          </p>
          <div className="signoff-grid">
            {state.signers.map((signer, i) => (
              <div className={`signer${signer.ready ? ' ready' : ''}`} key={signer.role}>
                <div className="s-role">{signer.role} sign-off</div>
                <input
                  type="text"
                  aria-label={`${signer.role} signer name`}
                  value={signer.name}
                  onChange={(e) => setSignerName(i, e.target.value)}
                />
                <div className="seg" role="group" aria-label={`${signer.role} readiness`}>
                  <button type="button" aria-pressed={signer.ready} onClick={() => setSignerReady(i, true)}>
                    Ready
                  </button>
                  <button type="button" aria-pressed={!signer.ready} onClick={() => setSignerReady(i, false)}>
                    Not ready
                  </button>
                </div>
                <div className="s-status">
                  {signer.ready ? '✓ Ready to ship' : '✕ Not ready: blocks the call without a waiver'}
                </div>
              </div>
            ))}
          </div>
          <div
            className={`signoff-banner show ${
              result.missingSigners.length === 0 ? 'clear' : state.waiver ? 'waived' : 'blocked'
            }`}
          >
            {result.missingSigners.length === 0
              ? 'All three functions have signed off. Sign-off is not holding the call.'
              : state.waiver
                ? `Waiver recorded for: ${result.missingSigners.map((s) => s.role).join(', ')}. The call follows the score and hard blockers only.`
                : `Holding the call at No-Go: ${result.missingSigners.map((s) => s.role).join(', ')} not ready, and no waiver is recorded.`}
          </div>
          <div className="waiver-row">
            <div className="toggle-row" style={{ borderTop: 'none', padding: 0 }}>
              <div className="t-text">
                <b>Waiver recorded</b>
                <span>An exception is on file for any sign-off that is not ready</span>
              </div>
              <span className={`toggle-state ${state.waiver ? 'on' : 'off'}`}>{state.waiver ? 'Yes' : 'No'}</span>
              <label className="switch">
                <input
                  type="checkbox"
                  aria-label="Waiver recorded"
                  checked={state.waiver}
                  onChange={(e) => editScored({ waiver: e.target.checked })}
                />
                <span className="track-ui" />
              </label>
            </div>
            {state.waiver && (
              <div className="waiver-fields show">
                <label
                  htmlFor="inWaiverNote"
                  style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', display: 'block', marginBottom: 4 }}
                >
                  Waiver note: who approved it, and what it covers
                </label>
                <input
                  id="inWaiverNote"
                  type="text"
                  placeholder="e.g. Approved by VP Engineering, covers product sign-off only, expires at ship + 7 days"
                  value={state.waiverNote}
                  onChange={(e) => editMeta({ waiverNote: e.target.value })}
                />
              </div>
            )}
          </div>
        </section>

        <footer className="foot">
          Benchmark data: the three presets are modelled on published industry data (DORA 2024 performance levels, Google coverage tiers, Capers Jones defect removal data). Sources and modelled fills are listed in the README.
        </footer>
      </div>

      {noteOpen && (
        <div
          className="overlay open"
          role="dialog"
          aria-modal="true"
          aria-label="Release note"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoteOpen(false);
          }}
        >
          <div className="note-actions">
            {copied && <span className="copy-ok show">Copied to clipboard</span>}
            <button type="button" onClick={copyNote}>
              Copy as text
            </button>
            <button type="button" className="primary" onClick={downloadNote}>
              Download release note (.html)
            </button>
            <button type="button" onClick={() => setNoteOpen(false)}>
              Close
            </button>
          </div>
          <div
            className="note-sheet"
            dangerouslySetInnerHTML={{ __html: noteBodyHTML(state, result, checks) }}
          />
        </div>
      )}
    </>
  );
}
