# Learner-First Experience Implementation Plan

## Decision

BitScope does not need a visual redesign. It needs a calmer first decision, journey-oriented information architecture, progressive disclosure, and one flagship learning flow that unifies capabilities already implemented.

The product promise for the interface should be:

> **See how Bitcoin works through your own Bitcoin Core node.**

The release identity remains:

> **BitScope is a reproducible Bitcoin protocol laboratory that constructs, executes, attacks and verifies Bitcoin transactions against a real Bitcoin Core node.**

The first sentence explains the learner benefit; the second defines the technical product. Neither implies production custody or security approval.

Do not create the `v0.1.0` tag until the mandatory release scope below is implemented, validated, demonstrated, and photographed against a clean disposable Core 28.1 node.

## Implementation Status

Workstreams 1–4 were implemented locally on 2026-07-27:

- `/` is now the learner Home and the full node dashboard is preserved at `/node` with progressive disclosure.
- Navigation is organized as Home, Learn, Explore, Build, and Developer, while existing routes remain available.
- `/learn/first-transaction` presents the registered backend-owned `transaction-lifecycle` run as a guided prepare, execute, inspect, expected-failure, proof, and cleanup journey.
- Shared learning components provide question-first headers, environment checks, visible step state, one dominant action, result explanations, collapsed technical evidence, and deliberate next steps.
- Multisig, PSBT, timelocks, and fee bumping use the shared question-first and progressive-disclosure pattern.

Local verification passed frontend type-check, lint with three pre-existing non-blocking warnings, production build, all seven changed page HTTP/heading/active-navigation checks, and the 12 focused reviewer/lifecycle backend tests.

A protected functional walkthrough also completed the same `transaction-lifecycle` path used by the learner UI against the configured local regtest node:

- terminal state `verified`, revision 5;
- four passed assertions;
- one expected overspend rejection and zero unexpected failures;
- nine evidence records and nine lifecycle events;
- proof report HTTP 200;
- two proof-bundle downloads with matching SHA-256 `bf687c5d79c8bcd9b08f4849a234951462bdeb76daec5dcc4c429aa4f08ede95`; and
- cleanup `completed`, lab `cleaned`, with the session wallet no longer loaded.

The configured node identified itself as `/Satoshi:28.0.0/`, so this first functional walkthrough is not the pinned Core 28.1 release evidence.

A second isolated functional walkthrough was then run against a checksum-verified Bitcoin Core 28.1 Windows distribution on a fresh height-0 regtest datadir and non-conflicting ports:

- Core identified itself as `/Satoshi:28.1.0/`;
- run `8ddb04df-3a15-41b6-b1ac-d8b3e90eb136` reached `verified`, revision 5;
- four assertions passed with one expected overspend rejection and zero unexpected failures;
- nine evidence records and nine lifecycle events were persisted;
- the report returned HTTP 200;
- two 18-entry proof bundles had matching SHA-256 `7adbbd79cf54132a1d91575ce0b3c969271a1f21eede3211d92c6fd65e2c53cf`; and
- cleanup completed, the lab was marked cleaned, and its session wallet was no longer loaded.

The isolated backend and Core processes were stopped after verification. Their disposable datadir, database, artifacts, and logs remain under `C:\tmp\bitscope-release-core281-20260727` for local inspection.

A rendered learner walkthrough then used another fresh Core 28.1 regtest node:

- browser-created run `d371632e-56db-442b-acb1-574b5983511c` reached `verified`, revision 5;
- four assertions passed with one expected overspend rejection and zero unexpected failures;
- nine evidence records and nine lifecycle events were rendered;
- two proof-bundle downloads matched at SHA-256 `b611d3b2b0094b3919536e9511d8b7565d888a4ec145a27590379a9ef9466cd6`;
- cleanup completed and the session-owned wallet was unloaded; and
- desktop and narrow-viewport captures covered active navigation, Core 28.1 readiness, lifecycle stages, expected failure, progressive disclosure, and export.

Keyboard accessibility was checked deterministically. The journey uses native links, buttons, and `details`/`summary`, exposes navigation state through `aria-current`, `aria-expanded`, and `aria-controls`, and provides a global high-contrast `:focus-visible` outline. This closes the rendered walkthrough, responsive, screenshot, and keyboard-accessibility gates. The two-person participant-usability gate remains open.

## Evidence from the Current Product

- `frontend/app/page.tsx` is a node-status dashboard with eight equal-weight cards, best block hash, RPC commands, and raw details.
- `SidebarNavigation` offers Dashboard, Demo, Learning Path, and Concept Library as four competing starting points.
- The grouped sidebar is an improvement over a flat list, but its labels still expose implementation modules before learner intent.
- `DemoMode` already creates a wallet, mines maturity, sends, decodes, and exports a command trail, but it is a separate one-shot product area.
- `transaction-lifecycle` already proves UTXO selection, construction, signing, preflight, mempool, confirmation, decoding, expected rejection, lifecycle evidence, and cleanup.
- Curriculum, Challenge Mode, lifecycle timelines, command cards, scenario assertions, policy comparison, and Reviewer Mode can be reused rather than rebuilt.
- The dark theme, green accent, typography, card system, active navigation state, and responsive foundation should remain.

## Goals

1. Give a first-time learner one obvious next action.
2. Organize navigation by intent: Home, Learn, Explore, Build, Developer.
3. Keep technical depth without presenting it all at once.
4. Make “Your first Bitcoin transaction” the product's center.
5. Use a consistent learning-page structure and one visually dominant action.
6. Preserve direct links, keyboard access, mobile behavior, Core provenance, and safety guards.
7. Keep backend-owned scenario/evidence truth; browser progress must never manufacture verification.

## Non-goals

- No new visual brand, component library, analytics vendor, hosted API, or remote account system.
- No deletion of existing specialist tools.
- No arbitrary Bitcoin Script execution trace. Core decoding and BitScope interpretation must remain separately labelled.
- No mainnet mutation, production wallet, custody, treasury-coordination, or policy-safety claim.
- No CPFP or OP_RETURN Verified Scenario in this UX project.

## Mandatory Scope Before v0.1.0

### Workstream 1 — Home and Node Progressive Disclosure

Move the existing full dashboard to `/node` and keep `/` as a learner-oriented Home page.

Home must contain:

1. heading: “See how Bitcoin works”;
2. short explanation that work uses the learner's own Core node safely on regtest;
3. compact environment summary: Core connection, chain, readiness, height, wallet/funds readiness when known;
4. one primary action: **Start your first transaction**;
5. two secondary actions: **Explore something** and **View node details**;
6. one contextual continuation card when a non-authoritative local learning pointer exists; and
7. honest unavailable states when backend, Core, regtest, wallet, or funds are not ready.

The Home summary may reuse `fetchNodeStatus`. Wallet/funds readiness must come from an explicit bounded backend response or remain “not checked”; it must not be inferred from stale browser state.

`/node` must show:

- first: connection, chain, readiness, sync, height, peers, and mempool count;
- `<details>` “More node details”: headers, mempool memory, relay fee, chain size, best block hash;
- `<details>` “Under the hood”: CLI, RPC methods, parameters, raw JSON, and developer notes.

Acceptance criteria:

- `/` has one visually dominant green action.
- Essential status is understandable without opening technical details.
- Every old dashboard datum remains available on `/node`.
- Backend unavailable, wrong network, syncing, and warning states are visible and accessible.
- Existing root bookmarks intentionally land on the new Home; `/node` is linked from Home and navigation.

Primary files:

- `frontend/app/page.tsx`
- new `frontend/app/node/page.tsx`
- new `frontend/components/LearnerHome.tsx`
- new or extracted `frontend/components/NodeStatusDashboard.tsx`
- `frontend/lib/api.ts` only if an explicit readiness response is needed

### Workstream 2 — Intent-Oriented Navigation

Replace “Start Here” plus architecture-oriented groups with:

| Group | Destinations |
| --- | --- |
| Home | `/` |
| Learn | first transaction, `/curriculum`, `/learn`, `/scenarios`, `/capstone-demo` |
| Explore | `/transactions`, `/blocks`, `/address`, `/script`, `/node`, `/mempool`, `/live`, `/peers`, `/fees` |
| Build | `/wallet`, `/regtest`, `/tx-control`, `/multisig`, `/psbt`, `/timelocks`, `/data-tx`, `/script-lab`, `/taproot`, `/policies/compare` |
| Developer | `/rpc`, `/descriptors`, `/keys`, `/integrations`, `/indexer` |

Labels should describe intent or a question before abbreviations. Technical names remain in descriptions and “Under the hood.”

Rules:

- Home and Learn are immediately visible.
- Only the active group auto-expands.
- Mobile navigation remains horizontally usable and keyboard accessible.
- Active page highlight and `aria-current` remain unambiguous.
- Do not add decorative icons to every item; add a group icon only if it materially improves recognition.
- Reduce uppercase category typography; use title case for primary navigation.

Compatibility:

- Keep all current routes.
- `/demo` may redirect to or explain the first-transaction journey only after feature parity is established.
- Do not break documented deep links.

Primary file:

- `frontend/components/SidebarNavigation.tsx`

### Workstream 3 — “Your First Bitcoin Transaction”

Create `/learn/first-transaction` as the flagship guided journey.

The learner-visible sequence:

1. **Prepare** — verify backend, Core, regtest, isolated lab, wallet, and spendable maturity.
2. **Create an address** — explain ownership and scriptPubKey.
3. **Fund the wallet** — mine regtest blocks and explain 101-block coinbase maturity.
4. **Choose a UTXO** — show outpoint, amount, confirmations, and why it is spendable.
5. **Build the transaction** — show destination, input, output, change, fee, version, locktime, and sequence.
6. **Sign and preflight** — distinguish wallet authorization from Core mempool policy.
7. **Broadcast and confirm** — show mempool then block inclusion.
8. **Inspect what changed** — compare spent input, new outputs/change, fee, scripts/witness, raw transaction, and relevant RPC calls.
9. **Try the expected failure** — reuse the one-satoshi overspend evidence and explain why rejection is useful.
10. **Finish safely** — show evidence export and cleanup; recommend the next lesson.

Implementation decision:

- Reuse `LabSessionService`, wallet/regtest/transaction primitives, the registered `transaction-lifecycle` definition/executor, attack classification, lifecycle recorder, evidence service, and proof exporter.
- Do not implement a second transaction validator in the frontend.
- Prefer a guided presentation adapter over duplicating the scenario's Bitcoin logic. The adapter may expose bounded stage metadata and persisted evidence, while scenario execution remains backend-owned.
- If the current executor cannot pause safely at learner stages, first deliver a guided “prepare → execute → inspect recorded stages” flow. A later version may add resumable per-stage execution only by extending the shared state machine and cleanup contract.
- Store only a convenience progress pointer locally. Completion, assertions, evidence, and cleanup remain backend-owned.

Script explanation:

- For the known transaction template, display locking condition, witness/unlocking data, and an educational stack explanation derived from typed persisted evidence.
- Label this as **BitScope explanation**.
- Do not claim Bitcoin Core returned an instruction-by-instruction execution trace unless a real reviewed Core trace source is added.

Acceptance criteria:

- A new learner can complete the flow from one primary Home action without visiting Wallet, Regtest, or Transactions separately.
- Every displayed txid, address, UTXO, fee, script, Core result, and lifecycle state comes from the current backend-owned run.
- Wrong-network and token failures stop before mutation with actionable language.
- Refresh/recovery does not create a false completed state.
- Success and failure paths clean only session-owned wallets.
- The final screen links to UTXOs, fees/mempool, multisig/PSBT, and timelock lessons in a deliberate order.

Likely files:

- new `frontend/app/learn/first-transaction/page.tsx`
- new `frontend/components/FirstTransactionJourney.tsx`
- shared learning components from Workstream 4
- a narrow backend presentation model/route if current scenario responses do not expose the required staged data
- tests beside scenario/reviewer/curriculum route tests

### Workstream 4 — Shared Learning Page Pattern

Create shared components:

- `LabHeader`: learner question, short objective, concepts, estimated scope;
- `EnvironmentChecklist`: backend/Core/network/wallet/funds checks;
- `StepProgress`: ordered current/completed/upcoming steps;
- `PrimaryActionCard`: exactly one dominant action;
- `ResultExplanation`: what happened and why;
- `UnderTheHood`: collapsed CLI/RPC/parameters/raw/hex/developer material;
- `NextStepCard`: one recommended continuation plus optional alternatives.

Apply them before release to:

1. first transaction;
2. multisig;
3. PSBT;
4. timelocks; and
5. fee bumping.

Question-first headings:

- Multisig: “How can several keys control the same bitcoin?”
- PSBT: “How do people sign a transaction separately?”
- Timelocks: “How can Bitcoin delay when funds are spent?”
- Fee bumping: “What can I do when a transaction confirms too slowly?”

Do not rewrite backend behavior merely to adopt the layout.

Acceptance criteria:

- One primary action per visible stage.
- Technical material is reachable but collapsed by default.
- Native semantic controls, visible focus, heading hierarchy, alert/live-region behavior, and narrow layouts pass.
- Shared components do not hide safety warnings or expected-failure evidence.

## Post-v0.1.0 Follow-up

### Workstream 5 — Apply the Pattern Across Remaining Labs

Migrate wallet/funding, Script Lab, Taproot, OP_RETURN, policy comparison, explorers, and developer pages. Use the same question/objective/prepare/action/result/under-the-hood/next structure where it fits; do not force step progress onto read-only search pages.

### Workstream 6 — Local Launcher

Design one local launcher that:

- checks Python, Node, Docker/Compose, Bitcoin Core, ports, and configuration;
- generates a random local mutation token only with explicit operator confirmation;
- prepares matching backend/frontend ignored environment files;
- starts the chosen native or Compose stack;
- waits for health; and
- opens Home.

Safety constraints:

- never overwrite existing credentials or datadirs silently;
- never start against mainnet for guided mutation;
- show exact files/processes it will create;
- offer dry-run and readiness-only modes; and
- keep the current `check-local.ps1` and Compose wrapper as reusable primitives.

### Workstream 7 — Usability Study

Test with at least:

1. someone new to Bitcoin Core;
2. an LBCLI learner; and
3. a Bitcoin developer.

Use the same neutral task: “Use BitScope to create and understand one Bitcoin transaction.” Do not explain navigation first.

Record:

- first click;
- time to start the journey;
- points of hesitation;
- terminology questions;
- whether they complete the transaction;
- whether they can explain input, output, change, fee, script condition, preflight, broadcast, and confirmation;
- whether they discover technical details intentionally; and
- whether experts can still reach RPC/raw evidence quickly.

Do not add third-party analytics. Use an anonymized observation template and obtain participant consent.

## Testing Strategy

### Backend

- readiness/presentation model parsing and bounds;
- network/token/origin failure;
- owner-scoped progress and evidence;
- refresh/interruption recovery;
- no duplicate execution;
- exact lifecycle/evidence mapping;
- cleanup after success/failure;
- redaction and deterministic export.

### Frontend

- TypeScript, ESLint, and production build.
- Component tests only if they can reuse a lightweight repository-supported setup; do not introduce a large E2E framework solely for this redesign.
- Browser walkthrough at desktop and mobile widths:
  - Home primary action;
  - navigation group/active states;
  - first-transaction prepare, execute, inspect, failure, export, and cleanup;
  - keyboard-only path;
  - backend offline and wrong-network states;
  - collapsed technical details.

### Live Core

Keep the two clean Core 28.1 matrix passes. Add one live test through the exact guided presentation service/route if the new journey introduces a backend adapter. Never duplicate the expensive scenario merely for a different UI.

## Release Gates

Before `v0.1.0`:

- [x] Workstreams 1–4 implemented.
- [x] All existing routes retained or intentionally redirected.
- [x] Backend, frontend, Compose, security, cleanup, redaction, proof, and both Core 28.1 matrix runs green.
- [x] Clean `/learn/first-transaction` walkthrough completed at desktop and mobile widths.
- [x] New Home, compact node summary, first transaction stages, expected failure, under-the-hood details, and final cleanup screenshots captured without secrets.
- [ ] At least one novice and one Bitcoin-experienced reviewer complete the journey without navigation coaching; record findings and resolve release-blocking confusion.
- [x] README, demo script, curriculum, architecture, screenshots, release notes, migration notes, and release checklist updated to match the implemented experience.
- [ ] Manual `workflow_dispatch` release-readiness gate green.
- [ ] PR merged before tag creation.

Workstreams 5–7 can continue after `v0.1.0`, except the two-person pre-release usability check above.

## Recommended Implementation Sequence

1. Extract the current dashboard into `/node`; build static/real-data Home states.
2. Replace sidebar taxonomy while preserving routes and active accessibility.
3. Define the first-transaction presentation contract from existing scenario evidence.
4. Build shared learning components and the guided journey.
5. Apply the pattern to multisig, PSBT, timelocks, and fee bumping.
6. Add tests and clean live presentation coverage.
7. Perform browser/mobile/accessibility verification and capture screenshots.
8. Run the small pre-release usability check; fix release-blocking confusion.
9. Update release documents, dispatch release readiness, merge, then tag.

## Deferred Decisions

- Whether `/demo` redirects to the first transaction or remains a named “Quick Demo.”
- Whether learning progress stays as a local convenience pointer or gains a backend profile model. No account system should be introduced for v0.1.0.
- Whether per-stage scenario execution is worth the state-machine complexity. The first release may use one safe execution followed by staged inspection.
- Whether group icons improve recognition after typography and hierarchy changes; validate rather than decorate by default.
