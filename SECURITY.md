# Security and cryptography notes

## What this prototype demonstrates

1. **Ballot encryption and homomorphic tallying:** each choice is represented as a four-element one-hot vector and each element is Paillier-encrypted. The server stores ciphertext vectors. Paillier ciphertexts can be multiplied to aggregate encrypted values; the prototype decrypts each encrypted component for a demo tally inside the API process. The ballot table contains no voter ID. Analysts receive aggregate counts only.
2. **3-of-5 key custody exercise:** `crypto.js` implements Shamir secret sharing over a large prime field. Three of five shares are needed to reconstruct a secret. This module is provided as a demonstrable building block; the current running API does not yet distribute Paillier decryption across five trustees.
3. **Eligibility/ballot separation:** `voter_participation` records that a voter participated, while `encrypted_ballots` contains province and ciphertext only. No common ballot ID links the two tables. Ballot rows intentionally omit voter identifiers and timestamps.
4. **Append-only audit:** audit events are SHA-256 hash chained. PostgreSQL trigger rejects updates and deletes. Audit events must be externally anchored or periodically signed to detect privileged database-owner tampering.
5. **Access control:** JWT roles separate voter endpoints from analyst endpoints; Express Helmet and rate limiting are enabled.

## Critical limitations / next engineering steps

- The current Paillier key is ephemeral in memory. Do not restart the API after casting demo votes if you want to preserve the ability to tally those ciphertexts. Never use this key lifecycle for a real election.
- Shamir key sharing in this prototype is not threshold Paillier. For production, use a reviewed threshold-Paillier implementation or an audited MPC protocol, with five independently controlled trustee services and a three-trustee decryption quorum. No single application server should reconstruct the private key.
- A single app server can still correlate transaction timing and network metadata. A real system needs a reviewed anonymous ballot-ingestion design, mix network or equivalent unlinkability protections, independent trustees, rate-limited privacy-preserving receipts and operational separation.
- The demo national ID hash uses a pepper placeholder unless `ID_HASH_PEPPER` is set. Real identity data requires a managed secret, strict access control, encryption at rest, retention controls and legal review.
- The audit chain is tamper-evident against ordinary application-level mutation, not an absolute defense against a privileged database administrator. Anchor signed chain heads to an independent system.
- The terminal province is an environment/runtime configuration for the demo. Production terminal configuration must be signed, centrally governed and auditable.
- Add CSRF/session hardening appropriate to the final deployment, TLS, strict origin allowlists, database least-privilege roles, secrets management, monitoring, backups and independent penetration/cryptographic review.

Do not represent this prototype as certified, production-ready or suitable for a binding public election.
