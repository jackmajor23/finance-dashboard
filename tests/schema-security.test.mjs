import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');

test('finance vault schema enables RLS and does not grant the anonymous role access', () => {
  assert.match(schema, /alter table public\.finance_vaults enable row level security/i);
  assert.match(schema, /revoke all on table public\.finance_vaults from anon, authenticated/i);
  assert.doesNotMatch(schema, /grant\s+[^;]*\bon\s+table\s+public\.finance_vaults\s+to\s+anon/i);
});

test('finance vault ownership policy constrains both reads/writes and row reassignment', () => {
  assert.match(schema, /for all\s+to authenticated\s+using\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)\s+with check\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)/i);
  assert.match(schema, /user_id uuid primary key references auth\.users\s*\(id\) on delete cascade/i);
});
