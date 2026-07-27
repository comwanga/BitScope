# BitScope reviewer demo

Reviewer Mode at `/capstone-demo` is the canonical capstone presentation. It uses the same persistent lab sessions, immutable Verified Scenario definitions, scenario runs, evidence records, lifecycle recorder, and deterministic proof-bundle exporter as the rest of BitScope. It is not the older one-shot `/demo` workflow.

## Prerequisites

- Bitcoin Core 28.1 is running with `-regtest`, wallet RPC support, and `-deprecatedrpc=create_bdb` for the reviewed multisig workflow.
- Backend and frontend use matching local mutation tokens.
- Backend RPC settings point to the disposable node.
- No developer wallet or persistent mainnet datadir is in scope.

Confirm the node before presenting:

```bash
bitcoin-cli -regtest getblockchaininfo
bitcoin-cli -regtest getnetworkinfo
```

Start BitScope and open `http://localhost:3000/capstone-demo`.

## Five-minute presentation

1. **0:00–0:30 — Establish the boundary.** Show the prerequisites and explain that every mutation is blocked unless both configuration and the runtime node report regtest.
2. **0:30–1:00 — Select the flagship.** Keep Community Treasury Recovery selected. Point out the short transaction-lifecycle fallback, immutable scenario version, step count, assertion count, and objective.
3. **1:00–1:30 — Start clean.** Click **Start clean demo**. Show the unique session, wallet namespace, run UUID, revision, and twelve reviewer checkpoints.
4. **1:30–2:00 — Verify the node.** Click **Verify node**. Show the Core 28.1 version, `regtest` chain, node-context evidence, raw bounded response, and equivalent `bitcoin-cli` commands.
5. **2:00–3:30 — Execute.** Click **Run scenario**. Explain that the request may take several minutes because the flagship mines maturity and relative-delay blocks. When complete, show the immediate, recovery, and emergency paths; one-signature failures; premature BIP68 rejection; wrong-sequence failure; and all required assertions.
6. **3:30–4:15 — Follow the lifecycle.** Show the three transaction tracks, two timelock-maturity events, confirmation events, and final cleanup event. Expand one raw Core result and its safe command.
7. **4:15–4:45 — Export proof.** Download the ZIP and open the report. Identify `manifest.json`, `proof-of-spendability.json`, `lifecycle.json`, `commands.sh`, and redacted evidence files.
8. **4:45–5:00 — Close on cleanup.** Show `cleanup: completed` and `lab: cleaned`. Explain that only wallets under the random session namespace were eligible for unloading.

If time is tight, choose **Transaction lifecycle** before starting. It preserves the same node check, expected attack, raw response, lifecycle, export, and cleanup structure with fewer branches.

## Longer technical walkthrough

### 1. Definition and ownership

Open the selected scenario objective, concepts, steps, and assertions. Emphasize that Reviewer Mode accepts only `community-treasury-recovery` and `transaction-lifecycle`; arbitrary RPC method names or free-form executable steps are not accepted. The start endpoint creates a new lab session before creating the scenario run and cleans the session if run creation fails.

### 2. Node-readiness checkpoint

The first advance records `getblockchaininfo`, `getnetworkinfo`, and `getblockcount`. Compare the raw response, BitScope interpretation, and equivalent commands. A mismatch stops before wallet creation, signing, mining, or broadcast.

### 3. Flagship policy

Explain the public P2WSH Miniscript policy:

- any two of three operators can spend immediately;
- any two of three recovery signers can spend after five blocks;
- any two of three emergency signers can spend after ten blocks.

Nine signer identities use isolated educational wallet contexts. The coordinator has private keys disabled. No private key belongs in the proof bundle.

### 4. Positive and negative paths

For every branch, show one-signature incompleteness followed by successful threshold signing. Show the premature recovery and emergency `non-BIP68-final` responses. Show the sequence-four PSBT that cannot satisfy `older(5)`. Expected failures count as evidence only when the typed attack framework first marks the attack applicable and Core returns the reviewed outcome.

### 5. Verification and lifecycle

Inspect required assertions and confirm none are failed or skipped. Follow lifecycle events by `track_id`; the frontend renders persisted events and does not reconstruct transaction state. Expand the CLI command and bounded raw result for one broadcast, one rejection, one maturity event, and cleanup.

### 6. Deterministic proof

Download the bundle twice from the same terminal revision and compare bytes or manifest hashes. The archive timestamp is normalized, files are ordered, and every file except the manifest is covered by the manifest. The specialized Proof of Spendability reports Core compatibility, policy branches, expected rejections, evidence links, and cleanup.

### 7. Reset and interruption recovery

Click **Reset safely** from a created, ready, or terminal run. BitScope preserves the previous run and starts a new random lab session. To demonstrate interruption recovery in a development environment, stop a request after the run reaches `running`, reload the page, and reset. Reviewer Mode refreshes the backend revision, transitions the old run through cleanup to `incomplete`, records recovery cleanup evidence, unloads only session-owned wallets, and then creates the replacement. It never converts the interrupted run into a verified result.

## Expected screenshots

Capture these states at a desktop width and one narrow/mobile width:

1. Reviewer prerequisites and the selected Community Treasury Recovery card.
2. Fresh run showing unique session ID, wallet namespace, run UUID, and checkpoints 3–5 complete.
3. Ready state showing Core version, regtest, node-context raw response, and safe commands.
4. Expected attacks showing at least one signature insufficiency and one premature timelock rejection.
5. Lifecycle with immediate, recovery, emergency, maturity, confirmation, and cleanup events.
6. Proof-export controls beside `cleanup: completed` and `lab: cleaned`.
7. Safe reset notice showing a distinct replacement session and preserved prior state.

Never use a screenshot containing RPC credentials, mutation tokens, private keys, browser storage, or a persistent developer wallet.

For v0.1.0, the repository tracks the current learner-first UI screenshots under `docs/screenshots/`, including Reviewer Mode before execution. Completed Reviewer Mode checkpoint screenshots remain a release-readiness item until they can be captured from a clean disposable Core 28.1 demonstration; do not substitute mocked data or fabricate a completed state.

## Likely reviewer questions

### Is this scripted UI data?

No. The UI reads backend-owned scenario revisions, evidence files, and lifecycle events produced from Bitcoin Core RPC responses. The deterministic fake transports are used only by ordinary unit tests; the pinned live job runs the same executor against Core 28.1.

### Why does the demo require regtest?

The scenario creates wallets, mines blocks, signs transactions, tests mempool acceptance, broadcasts, and confirms spends. Network guards compare configured and runtime chains before mutation, and protected routes require a local token.

### Are expected failures hidden or treated as success?

No. They are visible as `rejected as expected`, retain bounded Core observations, and remain distinct from unexpected failures. A failed required assertion or unexpected failure prevents a verified result.

### Can the frontend claim a lifecycle event that the backend did not record?

No. It renders the typed `lifecycle.timeline` and `lifecycle.cleanup` evidence. Event identifiers and ordinals are validated for uniqueness and order.

### Are the signer wallets independent custodians?

No. They are isolated wallet contexts in one local Core process for education. Production custody, hardware devices, secure key ceremonies, and organizational controls are explicitly out of scope.

### Is the proof bundle a cryptographic attestation or audit?

No. It is reproducible, redacted run evidence with hashes and normalized packaging. The manifest disclaimer explicitly rejects attestation, audit, formal-proof, and production-approval interpretations.

### What happens if the browser or backend stops halfway through?

The last committed revision remains in SQLite. The page stores only a convenience pointer, restores the backend-owned run, refreshes its revision, and offers recovery cleanup. The old run becomes `incomplete`; a new session is created for the replacement.

### How do you avoid stale wallet names, addresses, and transaction IDs?

Session identifiers and wallet namespaces are randomly generated. Addresses and transaction IDs come from the current node during execution. CI repeats the live suite in two separate disposable Core containers and datadirs.

### Can cleanup unload an unrelated wallet?

The lab service validates every wallet against the session namespace before unloading it. Scenario cleanup rules preserve unowned wallets.

### Why can the flagship take longer than five minutes?

The presentation narration is five minutes, but a cold execution must mine coinbase maturity plus recovery and emergency delays. Start the run before the presentation or use the transaction-lifecycle fallback when execution time is constrained.

## Known limitations

- The flagship uses isolated educational wallets in one local Bitcoin Core process, not physically separate signers.
- Core 28.1 `create_bdb` compatibility is enabled because the reviewed multisig lesson still exercises `addmultisigaddress`.
- Execution is synchronous; interruption recovery handles persisted active states but cannot preserve in-memory work that had not reached an evidence checkpoint.
- Regtest fee rates are teaching inputs, not market estimates.
- Taproot policy branches, CPFP Verified Scenario coverage, and OP_RETURN negative-standardness coverage remain deferred.
- Browser storage contains only a run/session pointer and is not authoritative state.
