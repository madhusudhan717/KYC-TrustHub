# Synthetic benchmark (22 December 2026)
Run: node tests/benchmark-synthetic.mjs
- 20 in-memory issuance, selected-claim verification and educational Schnorr possession-proof verification iterations: mean elapsed 63.47 ms, p95 108.84 ms on the development laptop.
- Privacy illustration: disclosure of 2 out of an example full record of 12 attributes represents 83.33% fewer disclosed attributes.
- Hand-authored anomaly holdout: 12 example cases, 6 true positives, 6 true negatives, no false positives or false negatives in this small synthetic sample.
- This is **not** a real fraud classifier validation, real customer study, cloud/network performance measure, or formal predicate ZKP evaluation. The classifier needs independent representative data and validation before any real-world use.
