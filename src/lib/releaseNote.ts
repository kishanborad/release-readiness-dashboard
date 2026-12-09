import { formatDate, type Check, type ReleaseState, type ScoreResult } from './scoring';

function esc(s: string): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

export function noteText(state: ReleaseState, result: ScoreResult, checks: Check[]): string {
  const blockers = checks.filter((c) => c.status === 'block');
  const borderline = checks.filter((c) => c.status === 'warn');
  const lines: string[] = [];
  lines.push(`RELEASE NOTE: ${state.name} ${state.version}`);
  lines.push(`Target ship: ${formatDate(state.date)} · Owner: ${state.owner}`);
  lines.push(`CALL: ${result.call} · Readiness ${result.score}/100 (score-only call: ${result.scoreCall})`);
  lines.push('');
  lines.push('KEY METRICS');
  lines.push(`- Test coverage: ${state.coverage}%`);
  lines.push(`- Regression pass rate: ${state.pass}%`);
  lines.push(`- Open defects P0/P1/P2/P3: ${state.defects.p0}/${state.defects.p1}/${state.defects.p2}/${state.defects.p3}`);
  lines.push(`- Performance score: ${state.perf}/100`);
  lines.push(`- Rollback documented/tested: ${state.rbDoc ? 'Yes' : 'No'}/${state.rbTested ? 'Yes' : 'No'}`);
  lines.push(`- Monitoring live: ${state.monitoring ? 'Yes' : 'No'}`);
  lines.push('');
  lines.push('BLOCKERS');
  if (blockers.length) blockers.forEach((c) => lines.push(`- ${c.title}: ${c.detail}`));
  else lines.push('- None.');
  lines.push('');
  lines.push('BORDERLINE');
  if (borderline.length) borderline.forEach((c) => lines.push(`- ${c.title}: ${c.detail}`));
  else lines.push('- None.');
  lines.push('');
  lines.push('SIGN-OFF');
  state.signers.forEach((s) => lines.push(`- ${s.role} (${s.name}): ${s.ready ? 'Ready' : 'Not ready'}`));
  if (state.waiver) lines.push(`Waiver: ${state.waiverNote || 'recorded, no note'}`);
  lines.push('');
  lines.push('ROLLBACK PLAN');
  lines.push(state.rbPlan || 'No rollback plan recorded.');
  return lines.join('\n');
}

export function noteBodyHTML(state: ReleaseState, result: ScoreResult, checks: Check[]): string {
  const blockers = checks.filter((c) => c.status === 'block');
  const borderline = checks.filter((c) => c.status === 'warn');
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const verdictBg = result.call === 'Go' ? '#e2f1e6' : result.call === 'Conditional Go' ? '#fbeecd' : '#fbe7e3';
  const verdictFg = result.call === 'Go' ? '#177245' : result.call === 'Conditional Go' ? '#9a6206' : '#b3352b';
  const li = (items: Check[], empty: string) =>
    items.length
      ? `<ul>${items.map((c) => `<li><b>${esc(c.title)}</b>: ${esc(c.detail)}</li>`).join('')}</ul>`
      : `<p>${empty}</p>`;
  return (
    `<p style="font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#0a4f43;margin:0 0 6px">Release note · Decision record</p>` +
    `<h2>${esc(state.name)} ${esc(state.version)}</h2>` +
    `<p class="n-sub">Target ship ${esc(formatDate(state.date))} · Release owner ${esc(state.owner)} · Generated ${today}</p>` +
    `<div class="note-verdict" style="background:${verdictBg};border-color:transparent">` +
    `<span class="nv-call" style="color:${verdictFg}">${esc(result.call)}</span>` +
    `<span class="nv-score">Readiness ${result.score} / 100 · Score-only call ${esc(result.scoreCall)}</span>` +
    `</div>` +
    `<h3>Key metrics</h3><table>` +
    `<tr><td>Test coverage</td><td>${state.coverage}%</td></tr>` +
    `<tr><td>Regression pass rate</td><td>${state.pass}%</td></tr>` +
    `<tr><td>Open defects (P0 / P1 / P2 / P3)</td><td>${state.defects.p0} / ${state.defects.p1} / ${state.defects.p2} / ${state.defects.p3}</td></tr>` +
    `<tr><td>Performance score</td><td>${state.perf} / 100</td></tr>` +
    `<tr><td>Rollback documented / tested</td><td>${state.rbDoc ? 'Yes' : 'No'} / ${state.rbTested ? 'Yes' : 'No'}</td></tr>` +
    `<tr><td>Monitoring and alerts live</td><td>${state.monitoring ? 'Yes' : 'No'}</td></tr>` +
    `</table>` +
    `<h3>Blockers</h3>${li(blockers, 'No blockers. Nothing is holding this release.')}` +
    `<h3>Borderline items to watch</h3>${li(borderline, 'No borderline items.')}` +
    `<h3>Sign-off</h3><table>` +
    state.signers
      .map((s) => `<tr><td>${esc(s.role)}: ${esc(s.name)}</td><td>${s.ready ? 'Ready' : 'Not ready'}</td></tr>`)
      .join('') +
    `</table>` +
    (state.waiver ? `<h3>Waiver</h3><p>${esc(state.waiverNote || 'Waiver recorded (no note provided).')}</p>` : '') +
    `<h3>Rollback plan</h3><p>${esc(state.rbPlan || 'No rollback plan recorded.')}</p>` +
    `<p class="note-foot">Decision rule: 85+ Go, 70 to 84 Conditional Go, below 70 No-Go. An open P0 defect, an untested rollback plan, or incomplete sign-off without a waiver forces No-Go regardless of score.</p>`
  );
}

export function noteDocumentHTML(state: ReleaseState, result: ScoreResult, checks: Check[]): string {
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Release note: ${esc(state.name)} ${esc(state.version)}</title>` +
    `<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Serif:wght@700&display=swap" rel="stylesheet">` +
    `<style>body{font-family:'IBM Plex Sans',sans-serif;color:#1c2321;max-width:760px;margin:32px auto;padding:0 20px;font-size:14px;line-height:1.5}` +
    `h2{font-family:'IBM Plex Serif',serif;font-size:26px;margin:0}.n-sub{color:#5a655f;font-size:13px;font-family:'IBM Plex Mono',monospace}` +
    `.note-verdict{display:flex;gap:14px;align-items:center;margin:18px 0;padding:14px 16px;border-radius:10px;flex-wrap:wrap}` +
    `.nv-call{font-size:21px;font-weight:700}.nv-score{font-family:'IBM Plex Mono',monospace;font-size:15px;color:#4c5751}` +
    `h3{font-size:12px;letter-spacing:.11em;text-transform:uppercase;font-family:'IBM Plex Mono',monospace;color:#5a655f;margin:20px 0 8px}` +
    `table{width:100%;border-collapse:collapse;font-size:13.5px}td{border-top:1px solid #e3e6e1;padding:7px 6px}td:last-child{text-align:right;font-family:'IBM Plex Mono',monospace}` +
    `ul{margin:6px 0;padding-left:20px}li{margin:4px 0}p{margin:6px 0}.note-foot{margin-top:22px;border-top:1px solid #e3e6e1;padding-top:10px;color:#7c8781;font-size:12px}</style></head><body>` +
    noteBodyHTML(state, result, checks) +
    `</body></html>`
  );
}

export function noteFilename(state: ReleaseState): string {
  const slug = (state.name || 'release').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `release-note-${slug}-${(state.version || '').toLowerCase()}.html`;
}
