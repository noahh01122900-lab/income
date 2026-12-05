// Runs supabase/migrations/001_init.sql and supabase/tests/rls_test.sql against an
// in-memory Postgres (PGlite) with a minimal copy of Supabase's auth schema.
// Usage: npm run test:rls
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("../", import.meta.url);
const migration = await readFile(new URL("supabase/migrations/001_init.sql", root), "utf8");
const test = await readFile(new URL("supabase/tests/rls_test.sql", root), "utf8");

// Just enough of Supabase for the migration and test to run.
const supabaseShim = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, aud text, role text, email text unique);
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Supabase grants table access to these roles by default.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  create publication supabase_realtime;
`;

const db = new PGlite();
try {
  await db.exec(supabaseShim);
  await db.exec(migration);
  console.log("✓ migration applied");
  const results = await db.exec(test);
  const last = results.at(-1)?.rows?.[0];
  if (last?.result !== "ALL RLS TESTS PASSED") throw new Error("Test did not reach the end");
  console.log("✓ ALL RLS TESTS PASSED");
} catch (e) {
  console.error("✗", e.message ?? e);
  process.exitCode = 1;
} finally {
  await db.close();
}
