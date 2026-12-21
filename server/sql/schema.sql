CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS provinces (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT UNIQUE NOT NULL, epithet TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS parties (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT UNIQUE NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS elections (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS voters (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), national_id_hash TEXT UNIQUE NOT NULL, province_id INTEGER NOT NULL REFERENCES provinces(id), display_ref TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS analyst_accounts (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), analyst_id CHAR(8) UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'analyst' CHECK(role IN ('analyst','admin')));
-- Eligibility is deliberately separate from ballots. No voter identifier or party choice is stored in the same record.
CREATE TABLE IF NOT EXISTS voter_participation (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), election_id UUID NOT NULL REFERENCES elections(id), voter_id UUID NOT NULL REFERENCES voters(id), province_id INTEGER NOT NULL REFERENCES provinces(id), UNIQUE(election_id,voter_id));
CREATE TABLE IF NOT EXISTS encrypted_ballots (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), election_id UUID NOT NULL REFERENCES elections(id), province_id INTEGER NOT NULL REFERENCES provinces(id), ciphertext TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS encrypted_ballots_election_province_idx ON encrypted_ballots(election_id,province_id);
CREATE TABLE IF NOT EXISTS audit_events (sequence BIGSERIAL PRIMARY KEY, event_type TEXT NOT NULL, event_data JSONB NOT NULL, previous_hash TEXT NOT NULL, event_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION prevent_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_events is append-only'; END; $$;
DROP TRIGGER IF EXISTS audit_no_update ON audit_events;
CREATE TRIGGER audit_no_update BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
INSERT INTO provinces(code,name,epithet) VALUES
('BAL','Ballotia','The Cradle of Choice'),('LIB','Liberia','The Fields of Freedom'),('VOT','Votara','The Heart of the Voice'),('FRA','Franchisia','The Frontiers of Representation') ON CONFLICT DO NOTHING;
INSERT INTO parties(code,name,color) VALUES ('RED','The Red Party','#dc4545'),('BLUE','The Blue Party','#3978dc'),('GOLD','The Gold Party','#d9a72e'),('GREEN','The Green Party','#26966a') ON CONFLICT DO NOTHING;
