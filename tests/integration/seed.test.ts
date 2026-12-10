import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { testDatabase } from "./support.mjs";

test("seed phát triển tạo 42 hồ sơ hư cấu và có thể chạy lại", async () => {
  const db = await testDatabase();
  try {
    await db.exec(
      "insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'demo@coinguon.local',now())",
    );
    const sql = await readFile(
      new URL("../../supabase/seed.sql", import.meta.url),
      "utf8",
    );
    await db.exec(sql);
    await db.exec(sql);
    const { rows } = await db.query(
      "select count(*)::int as members,count(distinct generation_override)::int as generations,count(distinct branch_id)::int as branches from public.members",
    );
    expect(rows).toEqual([{ members: 42, generations: 5, branches: 3 }]);
    expect(
      (
        await db.query(
          "select id from public.parent_child_relationships where relationship_type='adoptive'",
        )
      ).rows,
    ).not.toHaveLength(0);
    expect(
      (
        await db.query(
          "select id from public.member_events where kind='memorial' and lunar_month is not null",
        )
      ).rows,
    ).toHaveLength(1);
  } finally {
    await db.close();
  }
});
