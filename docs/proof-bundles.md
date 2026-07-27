# Proof Bundles

A BitScope proof bundle is a deterministic ZIP of redacted scenario evidence. It helps a reviewer reproduce and inspect one run. It is not a signature, attestation, audit, formal proof, or production approval.

## Export Preconditions

The backend resolves the run through its owning lab session and exact scenario version, loads every referenced artifact, verifies each stored SHA-256 identity, recursively redacts the run and evidence again, and generates the archive from canonical bytes. The treasury-specific Proof of Spendability reports `VERIFIED` only when the scenario is verified, cleanup is complete, Core is exactly 28.1, required policy evidence exists, and every typed check passes or is rejected as expected.

## Archive Layout

Files are rooted under `bitscope-proof/`:

| Path | Presence | Purpose |
| --- | --- | --- |
| `manifest.json` | always | Schema/run identity, final result, disclaimer, and SHA-256 entry for every other file |
| `report.md` | always | Human-readable run, assertion, failure, evidence, cleanup, and reproduction summary |
| `evidence/*.json` | when captured | Canonical typed records with Core output separated from BitScope interpretation |
| `commands.sh` | when commands exist | Credential-free reviewed `bitcoin-cli` reproduction commands |
| `rpc-transcript.json` | when RPC evidence exists | Ordered bounded RPC observations |
| `node-context.json` | when node evidence exists | Runtime chain, Core version, height, and safe node commands |
| `assertions.json` | when assertions exist | Typed assertion definitions and results |
| `lifecycle.json` | when lifecycle evidence exists | Ordered backend-recorded events and explicit relationships |
| `proof-of-spendability.json` | treasury only | Public policy, branch checks, exact expected rejections, compatibility, and cleanup |

The archive uses sorted paths, canonical JSON, normalized ZIP metadata, and fixed timestamps. Exporting the same persisted terminal revision twice must produce byte-identical ZIP bytes.

## Manifest Verification

Extract the archive into a new directory, never over an existing application or wallet directory. Verify that:

1. every archive member is under `bitscope-proof/`;
2. `manifest.json` lists every file except itself exactly once;
3. no unlisted file is trusted;
4. each listed file's SHA-256 equals its manifest value;
5. run ID, scenario ID/version, final result, Core version, and cleanup state match the report; and
6. the disclaimer and tested assumptions are retained when sharing results.

PowerShell example:

```powershell
Expand-Archive .\bitscope-proof.zip .\verified-proof
$manifest = Get-Content .\verified-proof\bitscope-proof\manifest.json | ConvertFrom-Json
foreach ($entry in $manifest.files) {
  $path = Join-Path .\verified-proof\bitscope-proof $entry.path
  $actual = (Get-FileHash -Algorithm SHA256 $path).Hash.ToLowerInvariant()
  if ($actual -ne $entry.sha256) { throw "Hash mismatch: $($entry.path)" }
}
```

`commands.sh` is educational input, not an automatically trusted script. Read it before executing and use only an isolated regtest node.

## Redaction Boundary

Bundles may intentionally contain public descriptors, public keys, addresses, txids, outpoints, transaction hex, PSBT metadata, scripts, Core version/configuration observations, and wallet labels. They must not contain RPC credentials, mutation tokens, private keys, seeds, xprvs, wallet passphrases, authorization headers, or raw environment/settings dumps.

Redaction reduces accidental disclosure; it cannot prove that a novel secret shape was absent. Inspect a bundle before publishing it.

## Reproducibility Boundary

Hashes prove byte identity after export. They do not prove who ran BitScope, that the host was uncompromised, that Core was an official binary, or that the evidence applies to another version/configuration. Reproduction can also yield different txids and addresses because each safe run creates fresh state; compare asserted behavior and evidence structure rather than fixed chain identifiers.
