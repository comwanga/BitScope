# Curriculum Map

BitScope maps *Learning Bitcoin from the Command Line* (LBCLI) Chapters 3–13 to implemented local pages, reviewed scenarios, and Bitcoin Core RPC methods. It links to the original course rather than reproducing it. The typed source of truth is `CurriculumService`; `/curriculum` renders that backend mapping.

| Chapter | BitScope objective | Pages | Verified Scenarios |
| --- | --- | --- | --- |
| 3 | Understand the node, wallet, descriptors, and UTXOs | `/`, `/wallet`, `/descriptors`, `/regtest` | Transaction lifecycle |
| 4 | Construct, preflight, broadcast, and confirm transactions | `/transactions`, `/regtest`, `/mempool`, `/scenarios` | Transaction lifecycle |
| 5 | Distinguish opt-in RBF from CPFP | `/tx-control`, `/mempool`, `/fees`, `/scenarios` | RBF replacement |
| 6 | Build and inspect threshold policies | `/multisig`, `/psbt`, `/policies/compare`, `/scenarios` | Multisig PSBT; Community Treasury Recovery |
| 7 | Coordinate partial signing and finalization with PSBT | `/psbt`, `/multisig`, `/keys`, `/scenarios` | Multisig PSBT; Community Treasury Recovery |
| 8 | Use locktime and data-carrying outputs | `/timelocks`, `/data-tx`, `/transactions`, `/script` | CLTV timelock |
| 9 | Read and test Bitcoin Script conditions | `/script`, `/script-lab`, `/transactions` | Transaction lifecycle |
| 10 | Compare P2SH/P2WSH-style policy wrappers | `/script-lab`, `/multisig`, `/transactions`, `/scenarios` | Multisig PSBT; CLTV; treasury |
| 11 | Enforce CLTV and CSV timelocks | `/timelocks`, `/script-lab`, `/policies/compare`, `/scenarios` | CLTV; treasury |
| 12 | Compose conditional spending paths | `/script-lab`, `/script`, `/scenarios` | Community Treasury Recovery |
| 13 | Design, attack, and prove a policy | `/capstone-demo`, `/scenarios`, `/policies/compare`, `/script-lab`, `/multisig`, `/psbt`, `/timelocks` | Community Treasury Recovery |

Each API entry also includes its original LBCLI chapter URL, prerequisites, RPC methods, guided exercise, independent challenge, verification criteria, and any implementation limitation.

## Challenge Mode

Six progressive challenges reuse backend-owned scenario evidence:

1. signal opt-in RBF;
2. replace an RBF transaction with a higher fee;
3. complete a 2-of-3 PSBT;
4. prove a premature CLTV failure;
5. diagnose a `testmempoolaccept` rejection; and
6. complete the treasury recovery path.

Public challenge definitions exclude hidden assertion IDs, hint text, and completion explanations. Hints are released one level at a time. Verification accepts only a run ID and owning session ID, then checks the backend-owned terminal result, cleanup, Core identity, required assertions, evidence presence, and stored artifact hashes. The frontend cannot self-report completion.

## Honest Capability Boundaries

- Chapter 5 includes CPFP construction and an explicit lifecycle relationship, but the optional CPFP Verified Scenario remains deferred.
- Chapter 8 includes OP_RETURN construction, but the optional OP_RETURN Verified Scenario remains deferred.
- Chapters 9–13 use implemented templates and closed scenarios; BitScope is not a general-purpose Script interpreter.
- Treasury delays, fee rates, and signer contexts are teaching parameters, not production recommendations.

The detailed API and accessibility contract remains in [Curriculum Mapping and Challenge Mode](curriculum-and-challenge-mode.md).
