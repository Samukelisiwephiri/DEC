import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, query } from './db.js';
import { hashId } from './security.js';
try {
 const election=(await query("INSERT INTO elections(name,status) VALUES('Democracy Land Provincial Election 2026','open') RETURNING id")).rows[0];
 const provinces=(await query('SELECT id,code FROM provinces')).rows;
 const demo=[['10000001','BAL'],['10000002','BAL'],['10000003','BAL'],['10000004','BAL'],['20000001','LIB'],['20000002','LIB'],['20000003','LIB'],['20000004','LIB'],['30000001','VOT'],['30000002','VOT'],['30000003','VOT'],['30000004','VOT'],['40000001','FRA'],['40000002','FRA'],['40000003','FRA'],['40000004','FRA']];
 for(const [id,code] of demo){const p=provinces.find(x=>x.code===code);await query('INSERT INTO voters(national_id_hash,province_id,display_ref) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[hashId(id),p.id,`${code}-DEMO`]);}
 const passwordHash=await bcrypt.hash('DemoAnalyst!2026',12);
 await query('INSERT INTO analyst_accounts(analyst_id,password_hash,role) VALUES($1,$2,$3) ON CONFLICT(analyst_id) DO NOTHING',['12345678',passwordHash,'analyst']);
 const adminHash=await bcrypt.hash('DemoAdmin!2026',12);
 await query('INSERT INTO analyst_accounts(analyst_id,password_hash,role) VALUES($1,$2,$3) ON CONFLICT(analyst_id) DO NOTHING',['87654321',adminHash,'admin']);
 console.log(`Seed complete. Election ${election.id}. Demo voter IDs: 10000001-10000004 (Ballotia), 20000001-20000004 (Liberia), 30000001-30000004 (Votara), 40000001-40000004 (Franchisia). Analyst: 12345678 / DemoAnalyst!2026; Admin: 87654321 / DemoAdmin!2026`);
} finally { await pool.end(); }
