# Testing and CI

Phase 10 makes Verified Scenarios part of the existing CI/staging workflow. The workflow keeps four blocking surfaces: backend tests, two clean-datadir Bitcoin Core 28.1 live passes, frontend verification, and Docker Compose validation. Tag and manually dispatched runs combine those results in the release-readiness summary.

## Local verification

Run these commands from the repository root:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest --ignore=tests/live_node
cd ..\frontend
npm run typecheck
npm run lint
npm run build
cd ..
docker compose config --quiet
```

Live tests require a disposable Bitcoin Core 28.1 regtest node and `BITSCOPE_LIVE_RPC_TESTS=1`; use the environment contract in [Live Bitcoin Core RPC Testing](live-rpc-testing.md). The tests refuse mutation unless both configured and runtime networks are regtest.

## Phase 10 coverage map

| Gate | Primary coverage |
| --- | --- |
| Closed scenario parsing and transitions | `test_scenario_models.py`, `test_scenario_run_store.py` |
| Expected/unexpected failures and unsupported attacks | `test_attack_verification_service.py`, foundational scenario suites |
| Network, token, origin, and protected routes | `test_network_safety.py`, `test_security.py`, `test_mutation_route_security.py` |
| Duplicate execution and interrupted recovery | `test_scenario_models.py`, `test_scenario_service.py`, `test_reviewer_demo_service.py` |
| Cleanup after success and failure | foundational scenario suites and `test_lab_sessions.py` |
| Redaction, deterministic hashing, reports, and exports | `test_evidence_service.py` and treasury proof tests |
| Core 28.1 transaction lifecycle, RBF, multisig PSBT, and CLTV | `tests/live_node/test_regtest_lifecycle.py` |
| Core 28.1 treasury, attacks, proof export, and cleanup | `tests/live_node/test_community_treasury_scenario_live.py` |

The live job runs the complete live suite twice in independent containers and datadirs. Wallet names, addresses, outpoints, transaction IDs, and block hashes are created during each run. Fixtures unload only uniquely named test wallets, scenario cleanup operates only on session-owned wallets, and `finally` blocks clean active sessions after failures. CI removes the disposable container and its volumes even when a test fails.

## Release-readiness evidence

Each backend and live job writes a focused GitHub Actions summary. The release-readiness job names Verified Scenarios explicitly and requires backend, live Core, frontend, and Compose jobs before it can report success. A green summary therefore represents executed gates; it is not a substitute for the proof bundles produced by individual scenario runs.
