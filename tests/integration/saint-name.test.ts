import { afterAll, beforeAll, expect, test } from "vitest";
import { testDatabase } from "./support.mjs";

let db: Awaited<ReturnType<typeof testDatabase>>;
let tree: string;
beforeAll(async () => {
  db = await testDatabase();
  const user = "00000000-0000-4000-8000-000000000001";
  await db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${user}','a@example.test',now());
     select set_config('request.jwt.claim.sub','${user}',false);
     set role authenticated;`,
  );
  const { rows } = await db.query<{ id: string }>(
    "select public.create_family('Thử') as id",
  );
  tree = rows[0].id;
});
afterAll(() => db.close());

const record = {
  full_name: "Nguyễn Văn An",
  gender: "male",
  living_status: "unknown",
  birth_date_precision: "unknown",
  death_date_precision: "unknown",
  privacy_level: "family",
};
async function save(id: string | null, data: object) {
  const { rows } = await db.query<{ id: string }>(
    "select public.edit_person($1,$2,(select updated_at from public.members where id=$2),$3) as id",
    [tree, id, JSON.stringify(data)],
  );
  return rows[0].id;
}
async function saint(id: string) {
  const { rows } = await db.query<{ saint_name: string | null }>(
    "select saint_name from public.members where id=$1",
    [id],
  );
  return rows[0].saint_name;
}

test("lưu, sửa và xóa tên thánh", async () => {
  const id = await save(null, { ...record, saint_name: "Giuse" });
  expect(await saint(id)).toBe("Giuse");
  await save(id, { ...record, saint_name: "Phêrô" });
  expect(await saint(id)).toBe("Phêrô");
  await save(id, record);
  expect(await saint(id)).toBe("Phêrô");
  await save(id, { ...record, saint_name: null });
  expect(await saint(id)).toBeNull();
});

test("nhập tệp giữ tên thánh", async () => {
  await db.query("select public.import_core($1,$2)", [
    tree,
    JSON.stringify({
      members: [{ key: "1", ...record, full_name: "Trần Thị Bé", saint_name: "Maria" }],
      edges: [],
      unions: [],
    }),
  ]);
  const { rows } = await db.query(
    "select saint_name from public.members where full_name='Trần Thị Bé'",
  );
  expect(rows).toEqual([{ saint_name: "Maria" }]);
});
