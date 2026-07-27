# BitScope Limitations

Verified Scenarios prove behavior only under the recorded software version, configuration, network, and scenario assumptions. A passing run is not a statement that an equivalent production policy is safe.

## Evidence and Policy Claims

- A BitScope proof bundle is reproducible, hash-covered run evidence. It is not an independent audit, formal verification, cryptographic attestation, or production-spend approval.
- Bitcoin Core policy and wallet behavior can change between versions. The flagship Proof of Spendability requires the pinned Core 28.1 runtime.
- Script and policy privacy observations may be qualitative. They must be labelled as interpretation rather than measured anonymity or confidentiality.
- A successful regtest test does not make a treasury policy production-ready.
- Hardware-wallet behavior, air-gapped signing, organizational separation, key ceremonies, backups, and disaster recovery are unproven unless exercised with the actual devices and procedures.

## Regtest

Regtest provides deterministic block production and isolated funds, but it does not reproduce a public fee market, adversarial propagation, miner diversity, reorg incentives, public-chain privacy, or operational custody risk. Fee rates and five-/ten-block treasury delays are bounded teaching values, not recommendations.

## No Hosted Blockchain APIs

BitScope does not use hosted blockchain APIs or third-party indexers. All blockchain data comes from the user's own Bitcoin Core node.

Do not add integrations with:

- mempool.space API
- Blockstream or Esplora API
- blockchain.com API
- Any hosted blockchain indexer API

## Address History

Bitcoin Core does not provide full arbitrary address history by default.

BitScope can:

- Validate arbitrary addresses.
- Show script and address metadata where Bitcoin Core can provide it.
- Show wallet-owned address data through wallet RPC.
- Show UTXOs known to the loaded wallet.

BitScope cannot honestly show full transaction history for a random public address unless a local indexing layer is implemented.

The local indexing experiment is deliberately bounded. It can scan a small block height range and report outputs paying an address, but it is not a persistent full-chain index and it does not prove current balance without tracking spends.

## Transaction Lookup

Confirmed transaction lookup works best when Bitcoin Core is started with `txindex=1`. Without `txindex`, Bitcoin Core can still find wallet transactions and transactions in known blocks when the block hash is supplied, but it cannot act like a full public transaction index.

## Pruned Nodes

Pruned nodes may not have old block data available. BitScope should return a friendly error if Bitcoin Core cannot retrieve a pruned block.

## Fee Estimation

Regtest often has no meaningful fee market. Fee estimates may be unavailable or unrealistic. BitScope should explain unavailable estimates instead of inventing values.

## Networks and Custody

Mainnet funds are real. Normal application mutation routes require configured and runtime regtest and reject mainnet, testnet, and signet. Read-only exploration does not turn BitScope into a wallet, custody system, or production coordinator.

The Community Treasury Recovery signer wallets are isolated educational wallet contexts inside one Bitcoin Core process. They do not represent independent organizations or hardware custodians. The CLTV lesson briefly holds an ephemeral private scalar in Python process memory; it is excluded from RPC, persistence, and evidence, but Python cannot guarantee immediate memory zeroization.

## Runtime and Cleanup

- Stale regtest state can invalidate assumptions; live CI therefore uses fresh disposable datadirs twice.
- Interrupted work is recoverable only from persisted checkpoints. In-memory work before the last checkpoint is not durable.
- Cleanup is limited to session-owned wallet namespaces and is verified, but host crashes and external Core failures can still require operator inspection.
- The reviewed multisig compatibility path uses Core 28.1's `-deprecatedrpc=create_bdb`; it is not guidance for new production wallets.

## Deferred Scope

- CPFP construction and lifecycle relationships exist, but the optional CPFP Verified Scenario remains deferred.
- OP_RETURN construction exists, but the optional OP_RETURN Verified Scenario and negative-standardness catalogue remain deferred.
- Taproot inspection exists; the flagship treasury policy is proved as P2WSH, not Taproot.
- General-purpose Script execution, full-chain address indexing, production fee selection, and hardware-wallet orchestration are out of scope for v0.1.0.
