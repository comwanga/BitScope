# Migration Notes for v0.1.0

This is the first tagged-release candidate; there is no supported earlier release schema to migrate from. These notes apply to existing development checkouts.

## Application Dependencies

Recreate or update the backend virtual environment from `backend/requirements.txt`. Frontend linting now uses ESLint 9 with the pinned Next.js 16.2.10 configuration; use `npm ci` from the committed lockfile on a clean runner.

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\frontend
npm ci
```

## Configuration

Compare local ignored environment files with the committed examples. Use:

- a unique `BITSCOPE_LOCAL_ACCESS_TOKEN`;
- the same value for `NEXT_PUBLIC_BITSCOPE_LOCAL_ACCESS_TOKEN`;
- a regtest-only RPC endpoint for mutation workflows;
- exact local CORS origins and trusted hosts; and
- writable paths for the lab-session SQLite database and scenario artifact root.

Do not copy real credentials into documentation, screenshots, proof bundles, or committed files.

## Persistent Development State

Scenario tables are created alongside the existing lab-session database without rewriting prior lab documents. Persisted scenario runs depend on their registered scenario version, artifact files, Core datadir, and owned wallets. A stale development database or reset Core datadir can therefore make an old run non-resumable.

For the v0.1.0 reviewer demonstration, prefer a new disposable Core 28.1 regtest datadir and new BitScope data volume. Preserve old development data only if you need it for inspection; do not present stale runs as current evidence.

## Bitcoin Core

The release pin remains Core 28.1. Start the reviewed compatibility node with regtest, server/RPC, fallback fee, txindex, and `-deprecatedrpc=create_bdb` when running the legacy multisig path. Do not reuse a mainnet or valuable-wallet datadir.

## Post-migration Checks

Run the commands in [Release Readiness](release-readiness.md), verify `/api/health` reports `0.1.0`, confirm Core reports `regtest`, and start Reviewer Mode with a newly generated session. Old proof bundles remain self-describing evidence for their recorded scenario/Core version; do not rewrite them.
