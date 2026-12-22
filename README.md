# Democracy Land — DEC E-Voting Prototype

A full-stack hackathon prototype aligned to the December 2026 DEC E-Voting System Challenge.

## Features mapped to the brief

- Voter portal: national-ID eligibility check, province identification, terminal/province enforcement, one-vote rule and anonymous confirmation.
- Analyst portal: eight-digit analyst ID + password, overall and provincial registered-voter counts, participation, party totals and live rankings.
- Four required provinces: Ballotia, Liberia, Votara and Franchisia.
- Four required parties: Red, Blue, Gold and Green.
- React + Vite, Node.js + Express, PostgreSQL, WebSockets, Helmet, JWT/RBAC, Paillier homomorphic encryption and a 3-of-5 Shamir key-custody demonstration.
- Append-only audit table with hash chaining and verification endpoint.

## Run locally

Requirements: Node.js 20+, npm, Docker Desktop.

```bash
cp .env.example .env
# Change JWT_SECRET before use.
docker compose up -d db
npm install
npm --prefix server install
npm --prefix client install
npm --prefix server run seed
npm run dev
```

Open http://localhost:5173. API: http://localhost:4000/api/health.

### Demonstration credentials

Analyst ID: `12345678`

Password: `DemoAnalyst!2026`

Demo administrator ID: `0502161414080`

Administrator password: `DemoAdmin!2026`

Administrators can change the terminal province from the dashboard.

Demo voter IDs:
- Ballotia: `10000001`–`10000004`
- Liberia: `20000001`–`20000004`
- Votara: `30000001`–`30000004`
- Franchisia: `40000001`–`40000004`

The demo terminal defaults to Ballotia (`TERMINAL_PROVINCE=BAL`). To demonstrate the province restriction for another province, set `TERMINAL_PROVINCE=LIB`, `VOT` or `FRA` in `.env` and restart the API. A voter from a different province is rejected.

Run `npm --prefix server run key-demo` to exercise the 3-of-5 Shamir reconstruction example.

## API overview

- `POST /api/auth/voter` — voter registration check and voter token
- `POST /api/auth/analyst` — analyst authentication
- `GET /api/voter/status` — participation status
- `POST /api/voter/cast` — encrypted ballot submission
- `GET /api/analytics` — analyst-only aggregated results
- `GET /api/audit/verify` — analyst-only audit-chain verification
- `GET /api/audit/recent` — analyst-only recent audit entries
- `GET /api/public/config` — public province/party/terminal configuration
- WebSocket `/ws` — result-updated notifications only

## Important prototype limitations

This is a hackathon demonstration, not a production election system. It intentionally uses synthetic voter records and demo credentials. Replace these with the supplied hackathon Resource Drive data after validating its format. The current Paillier key is generated in process memory at API startup; restarting the API makes prior encrypted demo ballots unreadable. A production design must persist keys in an HSM/KMS-backed trustee workflow and support independently operated 3-of-5 threshold decryption. See `SECURITY.md`.
