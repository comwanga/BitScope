# Typed policy comparison

BitScope exposes a read-only policy catalogue at `GET /api/learn/policies` and a comparison at `GET /api/learn/policies/compare`. Phase 8 compares only policies backed by implemented scenarios:

- Standard native-SegWit 2-of-3 multisig (`multisig-psbt`).
- Community Treasury Recovery (`community-treasury-recovery`).

Every metric carries one certainty value: `exact`, `derived`, `estimated`, `unknown`, or `unsupported`. The response model rejects values attached to unknown or unsupported metrics, preventing an unavailable claim from looking authoritative.

## Calculation boundary

Script sizes are deterministic derivations from the reviewed compressed-key P2WSH templates:

- Standard 2-of-3 multisig: 105 bytes.
- Treasury policy with three threshold branches and two CSV guards: 327 bytes.

Witness estimates use maximum-size 73-byte ECDSA signature payloads. Transaction estimates use one P2WSH input and two P2WPKH outputs. Weight includes the SegWit marker, flag, and complete witness serialization. Virtual size is `ceil(weight / 4)`, and the fee is `ceil(vsize * learner-selected sat/vB)`.

The selected rate is a teaching input. It is never described as a regtest market estimate because regtest has no meaningful fee market. Actual witness size can be smaller when DER signatures use fewer bytes.

## Deliberate limitations

- Taproot key-path versus script-path comparison remains unsupported until BitScope implements and verifies the corresponding policy scenario.
- Hardware-wallet compatibility remains unknown; the linked scenarios prove PSBT workflows but do not exercise a hardware device.
- Absolute-delay comparisons are exact `None` for these two policies. The separate CLTV scenario is not misrepresented as a branch of either compared policy.
