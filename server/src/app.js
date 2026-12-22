import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, query, initLocalDatabase } from './db.js';
import { signToken, requireAuth, allowRoles, hashId } from './security.js';
import { appendAudit, verifyAudit } from './audit.js';
import { initCrypto, encryptChoice, decryptTally } from './crypto.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(','), credentials: false }));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

const parties = [
  { code: 'RED', name: 'The Red Party', color: '#dc4545' },
  { code: 'BLUE', name: 'The Blue Party', color: '#3978dc' },
  { code: 'GOLD', name: 'The Gold Party', color: '#d9a72e' },
  { code: 'GREEN', name: 'The Green Party', color: '#26966a' }
];
let terminalProvince = process.env.TERMINAL_PROVINCE || 'BAL';

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', service: 'Democracy Land DEC' });
  } catch {
    res.status(503).json({ status: 'database_unavailable' });
  }
});

app.get('/api/public/config', async (_req, res) => {
  const { rows } = await query('SELECT code,name,epithet FROM provinces ORDER BY id');
  res.json({ provinces: rows, parties, terminalProvince });
});

const voterSchema = z.object({
  nationalId: z.string().trim().min(5).max(32).regex(/^[A-Za-z0-9-]+$/)
});

app.post('/api/auth/voter', async (req, res) => {
  const parsed = voterSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid identification number.' });
  const { rows } = await query(
    'SELECT v.id,v.province_id,p.code AS province_code,p.name AS province_name FROM voters v JOIN provinces p ON p.id=v.province_id WHERE v.national_id_hash=$1 AND v.active=true',
    [hashId(parsed.data.nationalId)]
  );
  if (!rows.length) return res.status(403).json({ error: 'Your ID is not registered, or its voter registration is inactive. Please contact an election official to confirm your eligibility.' });
  const voter = rows[0];
  res.json({
    token: signToken({ sub: voter.id, role: 'voter', provinceId: voter.province_id, provinceCode: voter.province_code }),
    voter: { province: voter.province_name, provinceCode: voter.province_code },
    terminalProvince
  });
});

app.post('/api/auth/analyst', async (req, res) => {
  const schema = z.object({ analystId: z.string().regex(/^\d{8}$/), password: z.string().min(1).max(128) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter your 8-digit analyst ID and password.' });
  const { rows } = await query('SELECT id,analyst_id,password_hash,role FROM analyst_accounts WHERE analyst_id=$1', [parsed.data.analystId]);
  if (!rows.length || !(await bcrypt.compare(parsed.data.password, rows[0].password_hash))) {
    return res.status(401).json({ error: 'Invalid analyst credentials.' });
  }
  const account = rows[0];
  res.json({ token: signToken({ sub: account.id, role: account.role }), role: account.role });
});

app.get('/api/voter/status', requireAuth, allowRoles('voter'), async (req, res) => {
  const electionResult = await query('SELECT id AS election_id,name,status FROM elections ORDER BY created_at DESC LIMIT 1');
  const election = electionResult.rows[0];
  if (!election) return res.json({ status: 'no_election', terminalProvince });
  const participation = await query(
    'SELECT id FROM voter_participation WHERE election_id=$1 AND voter_id=$2 LIMIT 1',
    [election.election_id, req.user.sub]
  );
  res.json({ ...election, has_voted: participation.rows.length > 0, terminalProvince });
});

app.post('/api/voter/cast', requireAuth, allowRoles('voter'), async (req, res) => {
  const parsed = z.object({ partyCode: z.enum(['RED', 'BLUE', 'GOLD', 'GREEN']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Select one of the four participating parties.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const election = (await client.query("SELECT id FROM elections WHERE status='open' ORDER BY created_at DESC LIMIT 1 FOR SHARE")).rows[0];
    if (!election) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'There is no open election.' });
    }
    const voter = (await client.query(
      'SELECT v.province_id,p.name AS province_name FROM voters v JOIN provinces p ON p.id=v.province_id WHERE v.id=$1 AND v.active=true',
      [req.user.sub]
    )).rows[0];
    if (!voter) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Voter registration could not be verified.' });
    }
    if (voter.province_id !== req.user.provinceId || req.user.provinceCode !== terminalProvince) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'This terminal is configured for a different province. You may only vote in your registered province.' });
    }
    const participationId = crypto.randomUUID();
    await client.query(
      'INSERT INTO voter_participation(id,election_id,voter_id,province_id) VALUES($1,$2,$3,$4)',
      [participationId, election.id, req.user.sub, voter.province_id]
    );
    const ciphertext = encryptChoice(parsed.data.partyCode);
    await client.query(
      'INSERT INTO encrypted_ballots(id,election_id,province_id,ciphertext) VALUES($1,$2,$3,$4)',
      [crypto.randomUUID(), election.id, voter.province_id, ciphertext]
    );
    const reference = `DEC-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    await appendAudit(client, 'BALLOT_CAST', {
      electionId: election.id,
      provinceId: voter.province_id,
      reference,
      ballotCommitment: crypto.createHash('sha256').update(ciphertext).digest('hex')
    });
    await client.query('COMMIT');
    res.status(201).json({
      message: 'Your encrypted ballot has been accepted. Your choice is not displayed or stored with your identity.',
      reference,
      recordedAt: new Date().toISOString(),
      province: { code: req.user.provinceCode, name: voter.province_name }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ error: 'Our records show that you have already voted in this election.' });
    console.error(error);
    res.status(500).json({ error: 'Unable to record your ballot. Please contact an election official.' });
  } finally {
    client.release();
  }
});

async function analytics() {
  const election = (await query('SELECT id,name,status FROM elections ORDER BY created_at DESC LIMIT 1')).rows[0];
  const provinces = (await query('SELECT id,code,name FROM provinces ORDER BY id')).rows;
  const registered = (await query('SELECT province_id,count(*)::int AS total FROM voters WHERE active=true GROUP BY province_id')).rows;
  const participated = election
    ? (await query('SELECT province_id,count(*)::int AS total FROM voter_participation WHERE election_id=$1 GROUP BY province_id', [election.id])).rows
    : [];
  const ballots = election
    ? (await query('SELECT province_id,ciphertext FROM encrypted_ballots WHERE election_id=$1', [election.id])).rows
    : [];
  const overall = decryptTally(ballots.map(ballot => ballot.ciphertext));
  const byProvince = provinces.map(province => {
    const registration = registered.find(row => row.province_id === province.id)?.total || 0;
    const cast = participated.find(row => row.province_id === province.id)?.total || 0;
    const tally = decryptTally(ballots.filter(row => row.province_id === province.id).map(row => row.ciphertext));
    return {
      ...province,
      registered: registration,
      cast,
      turnout: registration ? Math.round(cast / registration * 1000) / 10 : 0,
      results: parties.map(party => ({ ...party, votes: tally[party.code] })).sort((a, b) => b.votes - a.votes)
    };
  });
  const totals = parties.map(party => ({ ...party, votes: overall[party.code] })).sort((a, b) => b.votes - a.votes);
  return {
    election: election || null,
    registered: registered.reduce((sum, row) => sum + row.total, 0),
    votesCast: participated.reduce((sum, row) => sum + row.total, 0),
    results: totals,
    provinces: byProvince
  };
}

app.get('/api/analytics', requireAuth, allowRoles('analyst', 'admin'), async (_req, res) => {
  try {
    res.json(await analytics());
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Analytics temporarily unavailable.' });
  }
});
app.get('/api/audit/verify', requireAuth, allowRoles('analyst', 'admin'), async (_req, res) => res.json(await verifyAudit()));
app.get('/api/audit/recent', requireAuth, allowRoles('analyst', 'admin'), async (_req, res) => {
  const { rows } = await query('SELECT sequence,event_type,event_data,previous_hash,event_hash,created_at FROM audit_events ORDER BY sequence DESC LIMIT 30');
  res.json(rows);
});
app.post('/api/admin/terminal', requireAuth, allowRoles('admin'), async (req, res) => {
  const province = z.enum(['BAL', 'LIB', 'VOT', 'FRA']).safeParse(req.body.provinceCode);
  if (!province.success) return res.status(400).json({ error: 'Invalid province.' });
  terminalProvince = province.data;
  process.env.TERMINAL_PROVINCE = province.data;
  res.json({ terminalProvince: province.data, note: 'Runtime-only demo setting; persist this in a production configuration service.' });
});
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Unexpected server error.' });
});

let initialized;
export async function initialize() {
  if (!initialized) {
    initialized = (async () => {
      await initLocalDatabase();
      await initCrypto();
    })();
  }
  await initialized;
}
