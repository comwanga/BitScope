# BitScope Threat Model

## Scope

This threat model covers the local Next.js frontend, FastAPI backend, Bitcoin Core RPC connection, SQLite lab/scenario state, deterministic artifact store, proof exports, disposable live-test nodes, and the operator running them. It does not claim to secure production funds, remote multi-tenant hosting, independent custodians, or hardware devices.

## Assets

- Bitcoin Core RPC credentials and the local mutation token.
- Wallet and signer state inside Bitcoin Core.
- Lab/session ownership records and scenario revisions.
- Public transaction, descriptor, PSBT, assertion, lifecycle, and proof artifacts.
- The integrity of failure classification and cleanup claims.
- The operator's persistent wallets and datadirs, which must remain outside scenario ownership.

## Trust Boundaries

```text
Browser --local HTTP + browser-visible mutation token--> FastAPI
FastAPI --server-held RPC credentials + allowlisted methods--> Bitcoin Core
FastAPI --typed records + atomic writes--> SQLite/artifact store
Reviewer --downloaded deterministic ZIP--> independent inspection tools
CI runner --ephemeral credentials--> disposable Core 28.1 container/datadir
```

The browser is not trusted to report transaction state, assertion results, evidence hashes, lifecycle events, ownership, or cleanup. Bitcoin Core is the source of runtime chain and transaction-policy observations. BitScope interpretation remains distinct from Core output.

## Threats, Controls, and Residual Risk

| Threat | Primary controls | Residual risk / operator action |
| --- | --- | --- |
| Malicious browser origin | Exact configured CORS origins, origin validation on mutations, trusted-host middleware, local-only deployment guidance | An origin explicitly trusted by the operator can submit requests; do not expose the app publicly |
| Exposed local access token | Token required on mutation routes, constant-time comparison, no token in proof artifacts, unique local value guidance | The token is browser-visible by design; rotate it if exposed and do not reuse another secret |
| Incorrect runtime network | Configured-network check plus live `getblockchaininfo` verification before mutation and within scenario boundaries | A compromised Core endpoint could lie; protect the host and RPC transport |
| Unsafe RPC methods | Capability-specific clients and a global forbidden-method set for private-key export, wallet unlock, seed replacement, backup, encryption, private signing, and shutdown | Reviewed allowlists still permit powerful regtest mutations; review every capability expansion |
| Secret leakage in logs or evidence | Typed evidence, recursive key/value redaction, bounded upstream details, credential-free commands, canary tests, secret-free public settings | Novel secret formats may evade pattern matching; inspect exports before sharing |
| Stale regtest state | Current-run UUID wallet namespaces, generated addresses/outpoints, clean CI datadirs, two independent live passes | Native local nodes can retain unrelated state; use a disposable datadir for demonstrations |
| Scenario interruption | Persistent revisions/checkpoints, optimistic concurrency, explicit recovery to `incomplete`, cleanup before replacement | Work since the last checkpoint is lost; process/host failure can require manual Core inspection |
| Unclean wallet state | Session ownership records, namespace validation, cleanup on success/failure, `cleanup_failed` terminal state, CI container deletion | Core may be unavailable during cleanup; never interpret cleanup failure as verification |
| Invalid policy assumptions | Closed typed definitions, exact public policy evidence, required assertions, negative-path classification, versioned scenario catalogue | Tests cannot prove organizational procedures, secure backups, privacy, or production economics |
| Bitcoin Core version differences | Pinned Core 28.1 live matrix, runtime version evidence, exact flagship compatibility check, documented upgrade policy | Other versions may produce different RPC shapes, messages, policy decisions, or wallet behavior |
| Misinterpreted expected failure | Applicability checks, structured fields/RPC codes, narrow bounded markers, distinct expected/unexpected/skipped states | Text markers remain necessary for some Core 28.1 failures; a changed message must fail closed |
| False proof or security claims | Manifest disclaimers, Core-output/interpretation separation, honest limitations, `VERIFIED` requirements, reviewer documentation | A recipient can ignore disclaimers or receive a modified archive; independently verify hashes and context |
| Artifact traversal or overwrite | Server-generated run paths, normalized relative keys, bounded files, atomic writes, idempotence/conflict checks, read-time SHA-256 verification | Filesystem compromise outside BitScope can still delete artifacts or replace application code |
| Duplicate/concurrent execution | Optimistic run revision, transactional store, unique run/step records, duplicate-result validation | Multiple backend processes require the same durable database and must preserve transaction semantics |
| Cleanup targets another wallet | Random session namespace, recorded ownership, ownership validation before unload | An operator with direct RPC access can alter wallet state outside BitScope |

## Security Assumptions

1. The host, local user account, Python/Node runtimes, Bitcoin Core binary/container, and repository checkout are not malicious.
2. RPC is reachable only across a trusted local or container network; BitScope does not provide RPC transport encryption.
3. The operator uses a disposable regtest datadir for live scenarios and does not point mutation tests at valuable wallets.
4. The pinned container tag resolves to the intended Core 28.1 image; higher-assurance deployments should additionally pin and verify an image digest.
5. SHA-256 detects changed bundle content but does not identify who created it. Bundles are unsigned.
6. Public keys, scripts, addresses, transaction hex, and PSBT metadata are not treated as secrets; private key material and credentials are.

## Security Review Triggers

Revisit this model when adding a network, RPC method, remote deployment, authentication mechanism, signer type, hardware device, artifact schema, scenario-definition capability, persistent multi-process execution, Core version, or production-oriented claim.

Report vulnerabilities privately as described in [CONTRIBUTING.md](../CONTRIBUTING.md). Do not place credentials or exploitable details in a public issue.
