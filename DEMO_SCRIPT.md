# Suggested 10-minute final demo

1. **Opening (45 sec):** Introduce Democracy Land and the DEC challenge. Point out the four provinces and four parties.
2. **Voter eligibility (1 min):** Sign in with `10000001` and show that the terminal displays Ballotia. Try an unknown ID and show the rejection.
3. **Province enforcement (1 min):** Sign in as admin (`87654321` / `DemoAdmin!2026`), change terminal region to Liberia, then sign out. Attempt to vote with Ballotia voter `10000002` and show the province mismatch rejection. Switch back to Ballotia for the successful ballot demonstration.
4. **Cast ballot (1 min):** Sign in with `10000001`, select one party, confirm the encrypted ballot receipt. Sign in again with the same voter to demonstrate duplicate-vote prevention.
5. **Analyst access (1 min):** Sign in with analyst `12345678` / `DemoAnalyst!2026`. Show the national and provincial totals and party rankings.
6. **Live updates (1 min):** Keep the dashboard open in one browser and cast another ballot in a second browser using `10000002`. Show the WebSocket-driven dashboard refresh.
7. **Privacy and cryptography (2 min):** Explain that eligibility is recorded separately from ciphertext-only ballots; party choice is not linked to the ID. Show the Paillier aggregate tally code and explain the 3-of-5 Shamir custody component and its current demo limitation.
8. **Audit (1 min):** Show audit integrity status and the append-only hash-chain verification endpoint.
9. **Close (30 sec):** State prototype limitations honestly and describe the independent-trustee production design.

Use a fresh database before the demo (`docker compose down -v` then `docker compose up -d db`, followed by the seed command). Do not restart the API after casting ballots: the demo Paillier key is currently in process memory.
