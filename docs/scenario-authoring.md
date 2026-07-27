# Scenario Authoring

This document is the review checklist for adding or changing a Verified Scenario. The current catalogue and behavior are described in [Verified Scenarios](verified-scenarios.md).

## Closed Definition

A scenario is an immutable, backend-owned `ScenarioDefinition` with a semantic version, objective, ordered phases, typed steps, declared dependencies/artifacts, typed assertions, cleanup rules, and required regtest mutation capability.

Definitions may not contain arbitrary RPC method names, shell commands, Python expressions, dynamic imports, or browser-supplied executable parameters. A new operation requires a reviewed model variant and a backend executor implementation.

Every mutating scenario must:

1. begin with runtime-chain verification;
2. generate wallets, addresses, outpoints, txids, and blocks within the current run;
3. resolve resources through the owning active lab session;
4. recheck regtest at each mutation boundary;
5. finish with cleanup as the final declared step; and
6. make cleanup failure incompatible with `verified`.

## Executor Contract

Use the least-powerful RPC capability that supports the workflow. Persist explicit `running`, `verifying`, `cleaning`, and terminal checkpoints with one-revision increments. Evidence must be written before the revision that references it; losing a revision race must remove the newly written unreferenced artifact.

Expected invalid paths are first-class behavior. Declare attack applicability, prefer structured Core fields and numeric RPC codes, use bounded message markers only when Core exposes no narrower field, and fail closed if the observed reason differs. Keep expected failures, unexpected failures, and not-applicable attacks distinct.

## Evidence Contract

For each meaningful observation, capture:

- scenario/run/step identity;
- Bitcoin Core method and bounded safe result;
- BitScope interpretation in a separate field;
- credential-free reproduction commands;
- timestamps and canonical typed values; and
- artifact identity and SHA-256 hash.

Never serialize settings, headers, environment variables, RPC URLs with credentials, private keys, seeds, xprvs, wallet unlock material, or unfiltered exceptions. Use the shared redaction service rather than scenario-specific string replacement.

## Cleanup and Recovery

Normal and exceptional executor paths must enter session-owned cleanup. Cleanup may unload only wallets recorded under the session namespace. Record the cleanup result and lifecycle event. If cleanup fails, terminate as `cleanup_failed`.

An interrupted persisted `running`, `verifying`, or `cleaning` run may be recovered only through the shared recovery path: claim the current revision, enter cleanup, preserve the historical run as `incomplete`, and create a replacement only after cleanup is recorded.

## Required Tests

Add fast deterministic tests for:

- definition parsing, invalid operations, dependencies, and duplicate identifiers;
- valid/invalid transitions and optimistic revisions;
- positive execution and exact expected failure;
- mismatched rejection as an unexpected failure;
- duplicate execution;
- cleanup after success, executor failure, evidence failure, and interruption;
- network mismatch and mutation-route protection;
- recursive redaction, deterministic artifact hashes, report, and ZIP export; and
- session ownership and tamper rejection.

Add one opt-in live test against the pinned disposable Core version. It must verify regtest before mutation, use UUID-derived wallet names, generate current-run addresses and txids, mine maturity, avoid fixed chain artifacts, clean up in `finally`, and leave non-owned wallets untouched.

## Registration and Versioning

Register a definition only after its executor and live test pass. Increment the scenario version when its steps, assertions, expected Core behavior, policy, or exported evidence contract changes. Do not silently reinterpret persisted runs; historical exports must resolve the exact registered version or fail explicitly.

Before review, update:

- [Verified Scenarios](verified-scenarios.md);
- [Live RPC Testing](live-rpc-testing.md);
- [Supported Bitcoin Core](supported-bitcoin-core.md) when compatibility changes;
- [Threat Model](threat-model.md) when a trust boundary changes; and
- [Curriculum Map](curriculum-map.md) only when an implemented capability genuinely exists.
