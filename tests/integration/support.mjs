import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFile, readdir } from "node:fs/promises";
export async function testDatabase() {
  const db = await PGlite.create({ extensions: { unaccent, pgcrypto } });
  await db.exec(`
 create schema auth;
 create schema storage;
 create schema extensions;
 create role anon;
 create role authenticated;
 create publication supabase_realtime;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema public,auth,storage,extensions to anon,authenticated;
 grant select,insert,update,delete on storage.objects to anon,authenticated;
 alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated;
 `);
  const folder = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(folder))
    .filter((file) => file.endsWith(".sql"))
    .sort())
    await db.exec(await readFile(new URL(file, folder), "utf8"));
  return db;
}
