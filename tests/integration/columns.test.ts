import { afterAll, beforeAll, expect, test } from "vitest";
import { selected, auditDetail } from "@/server/columns";
import { testDatabase } from "./support.mjs";

let db: Awaited<ReturnType<typeof testDatabase>>;
beforeAll(async () => {
  db = await testDatabase();
});
afterAll(() => db.close());

test("các cột được chọn đều có trong lược đồ và mỗi bảng có khóa sắp xếp", async () => {
  for (const [table, columns] of Object.entries({
    ...selected,
    audit_logs: auditDetail,
  }))
    await expect(
      db.query(`select ${columns} from public.${table} order by id limit 0`),
      table,
    ).resolves.toBeTruthy();
});
