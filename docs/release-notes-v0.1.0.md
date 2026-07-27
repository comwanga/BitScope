# BitScope v0.1.0 Release Notes

`v0.1.0` is the first BitScope release candidate. Repository and GitHub history contain no earlier tags or releases, and the backend/frontend manifests already identify the application as `0.1.0`.

## Highlights

- Five immutable Verified Scenarios: transaction lifecycle, opt-in RBF replacement, 2-of-3 multisig PSBT, real P2WSH CLTV, and Community Treasury Recovery.
- Expected invalid paths classified separately from unexpected failures, with bounded redacted Bitcoin Core observations.
- Persistent scenario revisions, interrupted-run recovery, session-owned cleanup, and deterministic evidence/proof exports.
- Community Treasury Recovery's three-branch P2WSH Miniscript policy with immediate 2-of-3 operators, five-block 2-of-3 recovery, and ten-block 2-of-3 emergency.
- Specialized Proof of Spendability, backend-recorded lifecycle timelines, Reviewer Mode, policy comparison, LBCLI curriculum mapping, and six evidence-backed challenges.
- Blocking CI with backend security/cleanup/redaction/export gates, frontend type-check/lint/build, Compose validation, and two independent disposable Bitcoin Core 28.1 live runs.

## Compatibility

- Reference runtime: Bitcoin Core 28.1 on regtest.
- The legacy multisig lesson requires `-deprecatedrpc=create_bdb`.
- Mainnet, testnet, and signet remain read-only through normal application routes.
- Node.js 22 and Python 3.12 are the CI reference toolchains.

## Security and Evidence

- Mutation routes require a local token and allowed browser origin.
- Runtime chain is verified before state-changing scenario work.
- RPC clients use reviewed capability allowlists and globally forbid secret/export/unlock/shutdown methods.
- Proof artifacts are recursively redacted, canonicalized, SHA-256 covered, and packaged deterministically.
- Proof bundles are reproducible evidence, not audits, attestations, formal proofs, or production approvals.

## Known Limitations

- Regtest does not reproduce a real fee market, public propagation, production custody, or organizational controls.
- Treasury signer wallets are educational contexts inside one Core process.
- Hardware-wallet, air-gap, backup, and disaster-recovery behavior is unproven.
- The flagship is P2WSH; Taproot policy execution is deferred.
- CPFP and OP_RETURN labs exist, but their optional Verified Scenarios remain deferred.
- The multisig compatibility path depends on deprecated BDB support in Core 28.1.
- The tracked screenshot set now covers the learner Home, First Transaction entry state, Node Details, Learning Path, Reviewer Mode entry state, and Concept Library. Completed Reviewer Mode checkpoint screenshots remain a release gate until captured from a clean Core 28.1 run.

## Verification

See [Release Readiness](release-readiness.md) for exact commands and recorded CI evidence, [Migration Notes](migration-v0.1.0.md) for existing development checkouts, and [Limitations](limitations.md) before using the laboratory.
