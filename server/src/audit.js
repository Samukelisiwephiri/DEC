import crypto from 'node:crypto';
import { query } from './db.js';
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])) : value;
export async function appendAudit(client, eventType, eventData) {
  const last = await client.query('SELECT event_hash FROM audit_events ORDER BY sequence DESC LIMIT 1');
  const previousHash = last.rows[0]?.event_hash || 'GENESIS';
  const createdAt = new Date().toISOString();
  const canonical = JSON.stringify(stable({eventType,eventData,previousHash,createdAt}));
  const eventHash = crypto.createHash('sha256').update(canonical).digest('hex');
  await client.query('INSERT INTO audit_events(event_type,event_data,previous_hash,event_hash,created_at) VALUES($1,$2,$3,$4,$5)',[eventType,eventData,previousHash,eventHash,createdAt]);
  return eventHash;
}
export async function verifyAudit() {
  const {rows}=await query('SELECT sequence,event_type,event_data,previous_hash,event_hash,created_at FROM audit_events ORDER BY sequence');
  let previous='GENESIS';
  for (const r of rows) {
    const canonical=JSON.stringify(stable({eventType:r.event_type,eventData:r.event_data,previousHash:r.previous_hash,createdAt:new Date(r.created_at).toISOString()}));
    const expected=crypto.createHash('sha256').update(canonical).digest('hex');
    if(r.previous_hash!==previous || r.event_hash!==expected) return {valid:false,failedAt:Number(r.sequence),checked:rows.length};
    previous=r.event_hash;
  }
  return {valid:true,checked:rows.length,head:previous};
}
