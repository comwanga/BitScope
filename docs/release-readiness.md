# v0.1.0 Release Readiness

## Version Decision

- Local tags: none.
- Remote tags: none.
- GitHub releases: none.
- Existing backend and frontend version: `0.1.0`.
- Selected first release candidate: `v0.1.0`.

No tag or GitHub release should be created until the Phase 11 documentation is merged, the manual Reviewer Mode screenshot/walkthrough item below is resolved, and the mandatory pre-release scope in [Learner-First Experience Implementation Plan](learner-first-experience-plan.md) is complete.

## Blocking Checklist

- [x] README uses the reproducible Bitcoin protocol laboratory identity and rejects unsupported product claims.
- [x] Architecture, limitations, demo, live testing, supported Core, Verified Scenarios, authoring, proof bundles, threat model, curriculum, and contribution guidance are present.
- [x] Release notes and migration notes are prepared.
- [x] Backend unit/service suite passes.
- [x] Security, network, interruption, cleanup, redaction, manifest, report, and export gates pass.
- [x] Frontend type-check, ESLint, and production build pass.
- [x] Docker Compose configuration validates.
- [x] Community Treasury Recovery and the full live suite pass twice against separate disposable Core 28.1 datadirs in PR #15.
- [x] Existing screenshots are real local-node UI captures and contain no intentional credentials or private key material.
- [x] Implement Workstreams 1–4 in the [Learner-First Experience Implementation Plan](learner-first-experience-plan.md), including the guided backend-owned first-transaction journey.
- [x] Complete the protected learner transaction-lifecycle, deterministic export, and cleanup gate against a fresh checksum-verified Core 28.1 regtest datadir.
- [x] Complete the rendered Core 28.1 learner walkthrough, responsive review, screenshot capture, and deterministic keyboard-accessibility audit in the learner-first plan.
- [ ] Complete the pre-release participant-usability gate in the learner-first plan.
- [ ] Complete one manual `/capstone-demo` browser walkthrough against a clean disposable Core 28.1 node and capture the reviewer states listed in [Demo Script](demo-script.md). The current automation environment exposes no browser, so this item is not represented as complete.
- [ ] Run the `workflow_dispatch` release-readiness job from the final Phase 11 commit so the documentation-presence gate and all blocking jobs execute together.
- [x] Merge PR #15 before tagging.

## Verification Commands

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest --ignore=tests/live_node
```

Focused hardening gate:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_security.py tests/test_mutation_route_security.py tests/test_network_safety.py tests/test_scenario_models.py tests/test_scenario_service.py tests/test_transaction_lifecycle_scenario.py tests/test_attack_verification_service.py tests/test_evidence_service.py tests/test_reviewer_demo_service.py
```

Frontend and Compose:

```powershell
cd frontend
npm run typecheck
npm run lint
npm run build
cd ..
docker compose config --quiet
```

Pinned live node:

```powershell
cd backend
$env:BITSCOPE_LIVE_RPC_TESTS = "1"
$env:BITCOIN_NETWORK = "regtest"
$env:BITCOIN_RPC_HOST = "127.0.0.1"
$env:BITCOIN_RPC_PORT = "18443"
$env:BITCOIN_RPC_USER = "<disposable-rpc-user>"
$env:BITCOIN_RPC_PASSWORD = "<disposable-rpc-password>"
.\.venv\Scripts\python.exe -m pytest tests/live_node -v
```

Use only a disposable Core 28.1 regtest node. CI is the authoritative recorded execution for the two-clean-datadir gate.

## Recorded Results

PR #15 run `30221071976`:

- Backend tests: passed.
- Bitcoin Core 28.1 integration, first clean datadir: passed.
- Bitcoin Core 28.1 integration, second clean datadir: passed.
- Frontend build job, including type-check and lint: passed.
- Docker staging configuration: passed.

The tag/manual-only release-readiness job was correctly skipped for the pull-request event and must be dispatched after the final documentation commit.

Local Phase 11 verification on 2026-07-27:

- backend non-live suite: `319 passed`;
- focused hardening suite: `86 passed`;
- frontend type-check: passed;
- ESLint: passed with three documented non-blocking legacy warnings;
- production build: passed with `/capstone-demo`, `/curriculum`, `/policies/compare`, and `/scenarios`;
- Docker Compose configuration: passed;
- readiness script: passed;
- `/api/health`: HTTP 200, version `0.1.0`, network `regtest`; and
- `/capstone-demo`: HTTP 200 and Reviewer content present.

Local learner-first functional walkthrough on 2026-07-27:

- Home, node, first transaction, multisig, PSBT, timelocks, and fee-bumping routes returned HTTP 200 with one `h1`, the intended question heading, and an unambiguous active navigation item.
- The protected `transaction-lifecycle` run reached `verified` at revision 5 with four passed assertions, one expected overspend rejection, and zero unexpected failures.
- The run persisted nine evidence records and nine lifecycle events.
- The proof report returned HTTP 200, and two proof-bundle downloads had the same SHA-256: `bf687c5d79c8bcd9b08f4849a234951462bdeb76daec5dcc4c429aa4f08ede95`.
- Cleanup completed, the lab was marked cleaned, and the session-owned wallet was no longer loaded.
- The configured node reported `/Satoshi:28.0.0/`; this is functional evidence only and does not satisfy the pinned Core 28.1 release gate.
- The configured browser surface exposed no browser, so responsive, keyboard, screenshot, and end-to-end rendered interaction checks remain open.

Isolated Core 28.1 learner functional gate on 2026-07-27:

- The cached `bitcoin-28.1-win64.zip` SHA-256 matched the Bitcoin Core 28.1 checksum manifest, and `bitcoind --version` returned `v28.1.0`.
- A fresh, isolated node started at regtest height 0 and identified itself as `/Satoshi:28.1.0/`.
- Protected run `8ddb04df-3a15-41b6-b1ac-d8b3e90eb136` reached `verified` at revision 5 with four passed assertions, one expected rejection, and zero unexpected failures.
- The run persisted nine evidence records and nine lifecycle events.
- The report returned HTTP 200; two 18-entry bundle downloads matched at SHA-256 `7adbbd79cf54132a1d91575ce0b3c969271a1f21eede3211d92c6fd65e2c53cf`.
- Cleanup completed, the lab was cleaned, and the session-owned wallet was not loaded afterward.
- The isolated backend and Core processes were stopped; evidence remains in `C:\tmp\bitscope-release-core281-20260727`.
- The browser runtime still exposed no browser, so no rendered interaction, responsive/keyboard result, or screenshot is claimed.

Rendered Core 28.1 learner walkthrough on 2026-07-27:

- A second fresh, isolated Core 28.1 regtest node backed the rendered `/learn/first-transaction` walkthrough.
- Browser-created run `d371632e-56db-442b-acb1-574b5983511c` reached `verified` at revision 5 with four passed assertions, one expected overspend rejection, and zero unexpected failures.
- The rendered result exposed nine evidence records, nine lifecycle events, the expected-failure explanation, the collapsed technical-detail disclosure, and the proof-bundle action.
- Two proof-bundle downloads matched at SHA-256 `b611d3b2b0094b3919536e9511d8b7565d888a4ec145a27590379a9ef9466cd6`.
- Cleanup completed, the lab was marked cleaned, and the session-owned wallet was no longer loaded.
- Desktop and narrow-viewport captures verified the active navigation state, Core `/Satoshi:28.1.0/` readiness, completed lifecycle, expected rejection, and proof-export state.
- Keyboard accessibility was audited deterministically: interactive elements use native links, buttons, and `details`/`summary`; navigation exposes `aria-current`, `aria-expanded`, and `aria-controls`; and the global stylesheet guarantees a high-contrast offset `:focus-visible` outline.
- This satisfies the rendered walkthrough, responsive, screenshot, and keyboard-accessibility release gate. Participant observation remains a separate open gate.

## Screenshot Inventory

The tracked release package includes six real local-node screenshots generated by `scripts/capture-screenshots.ps1`:

- `home.png`
- `first-transaction.png`
- `node-details.png`
- `learning-path.png`
- `reviewer-mode.png`
- `learning-library.png`

The tracked `reviewer-mode.png` shows the real pre-execution Reviewer Mode surface. Completed checkpoint screenshots are deliberately not fabricated; capture them only from the clean Core 28.1 demonstration described in the remaining checklist item.

The Core 28.1 learner walkthrough also produced real desktop and narrow-viewport captures during the release review. They remain review evidence rather than tracked files because the in-app browser supplied them directly to the review session.

## Tag and Release Procedure

After merge and a green final release-readiness dispatch:

1. update local `main` from `origin/main`;
2. verify the merge commit and checklist;
3. create annotated tag `v0.1.0`;
4. push only that tag;
5. create the GitHub release from [v0.1.0 Release Notes](release-notes-v0.1.0.md); and
6. attach or link the approved screenshots and verification evidence.

Tagging and publishing are intentionally separate, explicit actions; this preparation does not perform either.
