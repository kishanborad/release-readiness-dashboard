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

## Benchmark presets

Three presets show the model at work. They are not real releases: each one is modelled on published industry data, with the sourced figures and the modelled fills listed under Data sources below.

- **Elite performer** scores 93, call Go. Modelled on the DORA 2024 elite cluster.
- **Medium performer** scores 71, call Conditional Go. Modelled on the DORA 2024 medium cluster.
- **Low performer** scores 47, call No-Go. Modelled on the DORA 2024 low cluster, blocked on an open P0 and an untested rollback plan.

Editing any scored input turns the preset into a custom scenario, with a reset back to the benchmark.

## Data sources

Every preset value traces to a published source or is a modelled fill between sourced anchors. Modelled fills are labelled as such here and in the preset code comments.

- **DORA, Accelerate State of DevOps Report 2024** (https://dora.dev/research/2024/dora-report/): the performance level table on page 13 anchors the three presets. Elite cluster: on-demand deploys, 5 percent change fail rate, failed deployment recovery in less than one hour, 19 percent of respondents. Medium cluster: deploys between once per week and once per month, 10 percent change fail rate, recovery in less than one day, 35 percent of respondents. Low cluster: deploys between once per month and once every six months, 40 percent change fail rate, recovery between one week and one month, 25 percent of respondents. These figures drive the preset names, taglines, rollback plans, and the documented, tested, and monitoring toggles.
- **Google Testing Blog, Code Coverage Best Practices** (https://testing.googleblog.com/2020/08/code-coverage-best-practices.html) and the Chromium testing guide (https://chromium.googlesource.com/chromium/src/+/9c982208b29f2c849f94d4c85880e2880a1feec1/docs/testing/testing_in_chromium.md): coverage tiers of 60 percent acceptable, 75 percent commendable, and 90 percent exemplary anchor the three coverage values (low 60, medium 75, elite 90).
- **Google, The State of Continuous Integration Testing at Google** (https://static.googleusercontent.com/media/research.google.com/de//pubs/archive/45880.pdf): 99 percent of test executions pass anchors the elite pass rate of 99. The medium pass rate of 95 and the low pass rate of 88 are modelled fills below that anchor.
- **Capers Jones, Software Defect Removal Efficiency** (2011 data from more than 13,000 United States projects, https://www.academia.edu/56742144/Software_defect_removal_efficiency): defect removal efficiency averages about 85 percent, best in class projects top 95 to 99 percent, and the weakest fall below 80 percent. Open defect counts by severity are modelled fills consistent with those bands: near-zero major defects at the elite end, a moderate backlog at the average, and an open P0 plus a heavy backlog at the weak end.
- **Performance scores** (elite 95, medium 80, low 65) are modelled fills. No public benchmark maps cleanly onto this dashboard load-test score, so the values simply descend with the performance level.
- **Signer names** are role labels (QA Lead, Engineering Manager, Product Owner), not real people. Dates and the release owner field are editable placeholders.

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
