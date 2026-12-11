import { writeFile } from "node:fs/promises";
import { testDatabase } from "../tests/integration/support.mjs";

const db = await testDatabase();
const types = {
  uuid: "string",
  text: "string",
  timestamptz: "string",
  date: "string",
  bool: "boolean",
  int2: "number",
  int4: "number",
  int8: "number",
  jsonb: "Json",
  bytea: "string",
};
const tsType = (name) => types[name] ?? "unknown";
const { rows: columns } = await db.query(`
 select c.relname as table,a.attname as column,t.typname as type,a.attnotnull as required,a.atthasdef as has_default
 from pg_attribute a join pg_class c on c.oid=a.attrelid
 join pg_namespace n on n.oid=c.relnamespace join pg_type t on t.oid=a.atttypid
 where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped
 order by c.relname,a.attnum
`);
const { rows: relations } = await db.query(`
 select t.relname as table,f.conname as constraint_name,ref.relname as destination,
 array(select a.attname from unnest(f.conkey) with ordinality as k(num,ord) join pg_attribute a on a.attrelid=t.oid and a.attnum=k.num order by k.ord)::text[] as columns,
 array(select a.attname from unnest(f.confkey) with ordinality as k(num,ord) join pg_attribute a on a.attrelid=ref.oid and a.attnum=k.num order by k.ord)::text[] as destination_columns,
 exists(select from pg_constraint own where own.conrelid=t.oid and own.contype in ('p','u') and own.conkey=f.conkey) as one_to_one
 from pg_constraint f join pg_class t on t.oid=f.conrelid join pg_class ref on ref.oid=f.confrelid
 join pg_namespace tn on tn.oid=t.relnamespace join pg_namespace rn on rn.oid=ref.relnamespace
 where f.contype='f' and tn.nspname='public' and rn.nspname='public'
 order by t.relname,f.conname
`);
const { rows: functions } = await db.query(`
 select p.proname as name,p.proargnames as names,p.pronargs as arg_count,p.pronargdefaults as optional_count,p.proretset as many,t.typname as output,
 array(select pt.typname from unnest(p.proargtypes::oid[]) with ordinality a(id,ord) join pg_type pt on pt.oid=a.id order by a.ord)::text[] as types
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_type t on t.oid=p.prorettype
 where n.nspname='public' and t.typname<>'trigger'
 order by p.proname
`);
const tables = Map.groupBy(columns, (c) => c.table);
const blocks = [];
for (const [table, fields] of tables) {
  const property = (field, optional) =>
    `          ${field.column}${optional ? "?" : ""}: ${tsType(field.type)}${field.required ? "" : " | null"};`;
  const relationship = relations
    .filter((r) => r.table === table)
    .map(
      (r) =>
        `          { foreignKeyName: "${r.constraint_name}"; columns: ${JSON.stringify(r.columns)}; isOneToOne: ${r.one_to_one}; referencedRelation: "${r.destination}"; referencedColumns: ${JSON.stringify(r.destination_columns)}; },`,
    );
  blocks.push(
    `      ${table}: {\n        Row: {\n${fields.map((f) => property(f, false)).join("\n")}\n        };\n        Insert: {\n${fields.map((f) => property(f, !f.required || f.has_default)).join("\n")}\n        };\n        Update: Partial<Database["public"]["Tables"]["${table}"]["Row"]>;\n        Relationships: [\n${relationship.join("\n")}\n        ];\n      };`,
  );
}
const rpcs = functions.map((f) => {
  const arg = f.names
    ?.slice(0, f.arg_count)
    .map(
      (name, i) =>
        `${name}${i >= f.arg_count - f.optional_count ? "?" : ""}: ${tsType(f.types[i])} | null`,
    )
    .join("; ");
  return `      ${f.name}: { Args: ${arg ? `{ ${arg} }` : "Record<PropertyKey, never>"}; Returns: ${f.output === "void" ? "undefined" : f.many ? `${f.output === "record" ? "Record<string, unknown>" : tsType(f.output)}[]` : tsType(f.output)} };`;
});
await writeFile(
  new URL("../src/types/database.generated.ts", import.meta.url),
  `// Generated from supabase/migrations by npm run db:types.\nexport type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];\nexport type Database = {\n  public: {\n    Tables: {\n${blocks.join("\n")}\n    };\n    Views: Record<PropertyKey, never>;\n    Functions: {\n${rpcs.join("\n")}\n    };\n    Enums: Record<PropertyKey, never>;\n    CompositeTypes: Record<PropertyKey, never>;\n  };\n};\n`,
);
await db.close();
