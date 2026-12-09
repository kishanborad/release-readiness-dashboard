# Release Readiness Dashboard

One screen for the ship decision. Coverage, defects, performance and rollback readiness roll up into a single readiness score out of 100 and a Go, Conditional Go, or No-Go call, with the reasons on the record.

**Live demo:** https://kishanborad.github.io/release-readiness-dashboard/

## How the decision works

Five weighted components make the score:

| Component | Points | Input |
| --- | --- | --- |
| Test coverage | 25 | Automated coverage percent |
| Regression pass rate | 20 | Share of the suite passing on the candidate build |
| Defect health | 25 | Open defects by severity: P0 costs 25, P1 costs 4, P2 costs 1.5, P3 costs 0.25 |
| Performance | 15 | Load-test score out of 100 against the agreed budget |
| Rollback and ops | 15 | Plan documented 5, plan tested 7, monitoring live 3 |

The bands: 85 and above is a Go, 70 to 84 is a Conditional Go, below 70 is a No-Go.

Three things override the score and force No-Go whatever the number says:

- Any open P0 defect (hard blocker)
- A rollback plan that has not been tested (hard blocker)
- Incomplete sign-off from QA, engineering and product, unless a waiver is recorded

Every input edits live. The verdict, score breakdown, reasons list and sign-off banner update as you type, slide and toggle. The export button produces a release note you can copy as text or download as a standalone HTML file, so the decision and its reasons can go on the record.

## Sample releases

Three presets show the model at work. They are illustrative data, not real releases.

- **Checkout v2.4** scores 94, call Go. Healthy across the board.
- **Search v1.9** scores 71, call Conditional Go. Solid but not clean.
- **Billing v3.1** scores 48, call No-Go. Blocked on an open P0 and an untested rollback plan.

Editing any scored input turns the sample into a custom scenario, with a reset back to the sample.

## Requirements

- Node.js 22 or newer (CI runs Node 22)
- npm 10 or newer

## Getting started

```bash
npm ci
npm run dev
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type check, then build for production into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the Vitest suite |
| `npm run typecheck` | Run the TypeScript compiler with no emit |
| `npm run deploy` | Build and publish `dist/` to GitHub Pages |

## Tech stack

- React 19 and TypeScript 6
- Vite 8
- Vitest 4 with Testing Library and jsdom
- Plain CSS with custom properties, light and dark via `prefers-color-scheme`
- IBM Plex Sans, Serif and Mono from Google Fonts

## Project layout

```
src/
  App.tsx            Dashboard UI and state
  index.css          All styling
  lib/
    scoring.ts       Presets, score model, checks, verdict text
    releaseNote.ts   Release note as text and standalone HTML
    scoring.test.ts  Score model tests
  App.test.tsx       UI behaviour tests
```

## License

MIT. See [LICENSE](LICENSE).
