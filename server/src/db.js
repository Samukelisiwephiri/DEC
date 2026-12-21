import pg from 'pg';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { newDb } from 'pg-mem';
import { hashId } from './security.js';

let pool;

if (!process.env.DATABASE_URL) {
  const db = newDb();
  db.public.registerFunction({ name: 'gen_random_uuid', returns: 'text', implementation: () => crypto.randomUUID() });
  db.public.none(`
    CREATE TABLE provinces (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT UNIQUE NOT NULL, epithet TEXT NOT NULL);
    CREATE TABLE parties (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT UNIQUE NOT NULL, color TEXT NOT NULL);
    CREATE TABLE elections (id UUID PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL);
    CREATE TABLE voters (id UUID PRIMARY KEY, national_id_hash TEXT UNIQUE NOT NULL, province_id INTEGER NOT NULL REFERENCES provinces(id), display_ref TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true);
    CREATE TABLE analyst_accounts (id UUID PRIMARY KEY, analyst_id CHAR(8) UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL);
    CREATE TABLE voter_participation (id UUID PRIMARY KEY, election_id UUID NOT NULL REFERENCES elections(id), voter_id UUID NOT NULL REFERENCES voters(id), province_id INTEGER NOT NULL REFERENCES provinces(id), UNIQUE(election_id,voter_id));
    CREATE TABLE encrypted_ballots (id UUID PRIMARY KEY, election_id UUID NOT NULL REFERENCES elections(id), province_id INTEGER NOT NULL REFERENCES provinces(id), ciphertext TEXT NOT NULL);
    CREATE TABLE audit_events (sequence SERIAL PRIMARY KEY, event_type TEXT NOT NULL, event_data JSONB NOT NULL, previous_hash TEXT NOT NULL, event_hash TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL);
  `);
  const { Pool: MemoryPool } = db.adapters.createPg();
  pool = new MemoryPool();
} else {
  const { Pool } = pg;
  pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false });
}

export { pool };
export async function query(text, params) { return pool.query(text, params); }

export async function initLocalDatabase() {
  if (process.env.DATABASE_URL) return;
  await query('INSERT INTO provinces(code,name,epithet) VALUES($1,$2,$3),($4,$5,$6),($7,$8,$9),($10,$11,$12) ON CONFLICT(code) DO NOTHING',
    ['BAL','Ballotia','The Cradle of Choice','LIB','Liberia','The Fields of Freedom','VOT','Votara','The Heart of the Voice','FRA','Franchisia','The Frontiers of Representation']);
  await query('INSERT INTO parties(code,name,color) VALUES($1,$2,$3),($4,$5,$6),($7,$8,$9),($10,$11,$12) ON CONFLICT(code) DO NOTHING',
    ['RED','The Red Party','#dc4545','BLUE','The Blue Party','#3978dc','GOLD','The Gold Party','#d9a72e','GREEN','The Green Party','#26966a']);
  const election = await query("INSERT INTO elections(id,name,status,created_at) VALUES(gen_random_uuid(),$1,'open',now()) RETURNING id", ['Democracy Land Provincial Election 2026']);
  const provinces = await query('SELECT id,code FROM provinces');
  const demo = [['10000001','BAL'],['10000002','BAL'],['10000003','BAL'],['10000004','BAL'],['0502161414090','BAL'],['20000001','LIB'],['20000002','LIB'],['20000003','LIB'],['20000004','LIB'],['30000001','VOT'],['30000002','VOT'],['30000003','VOT'],['30000004','VOT'],['40000001','FRA'],['40000002','FRA'],['40000003','FRA'],['40000004','FRA']];
  for (const [id,code] of demo) {
    const province = provinces.rows.find(p => p.code === code);
    await query('INSERT INTO voters(id,national_id_hash,province_id,display_ref,active) VALUES(gen_random_uuid(),$1,$2,$3,true) ON CONFLICT(national_id_hash) DO NOTHING',
      [hashId(id),province.id,`${code}-DEMO`]);
  }
  await query('INSERT INTO analyst_accounts(id,analyst_id,password_hash,role) VALUES(gen_random_uuid(),$1,$2,$3) ON CONFLICT(analyst_id) DO NOTHING',
    ['12345678',await bcrypt.hash('DemoAnalyst!2026',12),'analyst']);
  await query('INSERT INTO analyst_accounts(id,analyst_id,password_hash,role) VALUES(gen_random_uuid(),$1,$2,$3) ON CONFLICT(analyst_id) DO NOTHING',
    ['87654321',await bcrypt.hash('DemoAdmin!2026',12),'admin']);
}
