import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { testDatabase } from "./support.mjs";
const owner = "10000000-0000-4000-8000-000000000001";
const outsider = "10000000-0000-4000-8000-000000000002";
const viewer = "10000000-0000-4000-8000-000000000003";
const editor = "10000000-0000-4000-8000-000000000004";
let db: PGlite,
  tree: string,
  other: string,
  root: string,
  child: string,
  unrelated: string;
async function impersonate(user: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec("set role authenticated");
}
async function create(name: string) {
  return (
    await db.query<{ id: string }>("select public.create_family($1) as id", [
      name,
    ])
  ).rows[0].id;
}
async function member(treeId: string, name: string) {
  return (
    await db.query<{ id: string }>(
      "insert into public.members(family_tree_id,full_name) values($1,$2) returning id",
      [treeId, name],
    )
  ).rows[0].id;
}
beforeAll(async () => {
  db = await testDatabase();
  for (const [i, user] of [owner, outsider, viewer, editor].entries())
    await db.query(
      "insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",
      [user, `person${i}@example.test`],
    );
  await impersonate(owner);
  tree = await create("Gia phả A");
  root = await member(tree, "Đỗ Nguyễn");
  child = await member(tree, "Nguyễn Thu");
  await impersonate(outsider);
  other = await create("Gia phả B");
  unrelated = await member(other, "Nguyễn Bình");
  await db.exec("reset role");
  await db.query(
    "insert into public.family_tree_users(family_tree_id,user_id,role) values($1,$2,'viewer'),($1,$3,'editor')",
    [tree, viewer, editor],
  );
});
afterAll(async () => {
  if (db) await db.close();
});
describe("Quyền dữ liệu PostgreSQL", () => {
  it("tách dữ liệu giữa các gia phả và ẩn hồ sơ riêng tư", async () => {
    await impersonate(outsider);
    expect(
      (await db.query("select id from public.members where id=$1", [root]))
        .rows,
    ).toEqual([]);
    await impersonate(owner);
    await db.query(
      "update public.members set privacy_level='editors' where id=$1",
      [root],
    );
    await impersonate(viewer);
    expect(
      (
        await db.query(
          "select id from public.members where family_tree_id=$1",
          [tree],
        )
      ).rows,
    ).toEqual([{ id: child }]);
    await impersonate(owner);
    await db.query(
      "update public.members set privacy_level='family' where id=$1",
      [root],
    );
  });
  it("chặn ghi của viewer và sửa vai trò trực tiếp", async () => {
    await impersonate(viewer);
    await expect(member(tree, "Ghi trái quyền")).rejects.toThrow(
      /row-level security/i,
    );
    expect(
      (
        await db.query(
          "update public.family_tree_users set role='owner' where user_id=$1 returning role",
          [viewer],
        )
      ).rows,
    ).toEqual([]);
    await expect(
      db.query("select public.change_role($1,$2,'admin','active')", [
        tree,
        viewer,
      ]),
    ).rejects.toThrow("quyền");
  });
  it("từ chối chu trình, tự liên kết, liên kết trùng và liên kết khác cây", async () => {
    await impersonate(owner);
    const edge =
      "insert into public.parent_child_relationships(family_tree_id,parent_id,child_id) values($1,$2,$3)";
    await db.query(edge, [tree, root, child]);
    await expect(db.query(edge, [tree, child, root])).rejects.toThrow(
      "vòng lặp tổ tiên",
    );
    await expect(db.query(edge, [tree, root, root])).rejects.toThrow(
      "vòng lặp tổ tiên",
    );
    await expect(db.query(edge, [tree, root, child])).rejects.toThrow(
      /duplicate key/i,
    );
    await expect(db.query(edge, [tree, root, unrelated])).rejects.toThrow();
    await db.query("select public.add_union($1,$2,$3,'married')", [
      tree,
      root,
      child,
    ]);
    await expect(
      db.query("select public.add_union($1,$2,$3,'married')", [
        tree,
        child,
        root,
      ]),
    ).rejects.toThrow("đã tồn tại");
  });
  it("ẩn tệp và ảnh thuộc cây khác, giữ riêng liên hệ với editor", async () => {
    await impersonate(owner);
    const path = tree + "/private";
    await db.query(
      "insert into storage.objects(bucket_id,name) values('genealogy',$1)",
      [path],
    );
    await db.query("update public.members set avatar_path=$1 where id=$2", [
      path,
      root,
    ]);
    await db.query(
      "insert into public.member_private_details(family_tree_id,member_id,phone) values($1,$2,'0000000')",
      [tree, root],
    );
    await impersonate(outsider);
    expect(
      (await db.query("select name from storage.objects where name=$1", [path]))
        .rows,
    ).toEqual([]);
    await impersonate(viewer);
    expect(
      (await db.query("select name from storage.objects where name=$1", [path]))
        .rows,
    ).toEqual([{ name: path }]);
    await impersonate(editor);
    expect(
      (await db.query("select phone from public.member_private_details")).rows,
    ).toEqual([]);
  });
  it("ẩn hồ sơ đã xóa và khôi phục được mà vẫn giữ quan hệ", async () => {
    await impersonate(owner);
    await db.query("update public.members set deleted_at=now() where id=$1", [
      root,
    ]);
    await impersonate(viewer);
    expect(
      (await db.query("select id from public.members where id=$1", [root]))
        .rows,
    ).toEqual([]);
    expect(
      (await db.query("select id from public.parent_child_relationships")).rows,
    ).toEqual([]);
    await impersonate(owner);
    await db.query("update public.members set deleted_at=null where id=$1", [
      root,
    ]);
    expect(
      (await db.query("select id from public.parent_child_relationships")).rows,
    ).toHaveLength(1);
  });
  it("nhập phả hệ trong một giao dịch và hủy toàn bộ khi có vòng lặp", async () => {
    await impersonate(owner);
    const payload = {
      members: [
        { key: "a", full_name: "Người A" },
        { key: "b", full_name: "Người B" },
      ],
      unions: [],
      edges: [
        { parent: "a", child: "b" },
        { parent: "b", child: "a" },
      ],
    };
    await expect(
      db.query("select public.import_core($1,$2)", [tree, payload]),
    ).rejects.toThrow("vòng lặp tổ tiên");
    expect(
      (
        await db.query(
          "select id from public.members where full_name like 'Người %'",
        )
      ).rows,
    ).toEqual([]);
    payload.edges.pop();
    expect(
      (
        await db.query("select public.import_core($1,$2) as count", [
          tree,
          payload,
        ])
      ).rows,
    ).toEqual([{ count: 2 }]);
  });
  it("ràng buộc lời mời với email và giữ duy nhất một chủ gia phả sau chuyển quyền", async () => {
    await impersonate(owner);
    const token = (
      await db
        .query<{ token: string }>(
          "select public.make_invite($1,'person2@example.test','editor') as token",
          [other],
        )
        .catch(() => ({ rows: [] }))
    ).rows;
    expect(token).toEqual([]);
    const invited = (
      await db.query<{ token: string }>(
        "select public.make_invite($1,'person1@example.test','editor') as token",
        [tree],
      )
    ).rows[0].token;
    await impersonate(viewer);
    await expect(
      db.query("select public.accept_invite($1)", [invited]),
    ).rejects.toThrow("Lời mời không dành cho email này");
    await impersonate(outsider);
    await db.query("select public.accept_invite($1)", [invited]);
    await impersonate(owner);
    await db.query("select public.transfer_tree($1,$2)", [tree, editor]);
    await impersonate(editor);
    expect(
      (
        await db.query(
          "select user_id from public.family_tree_users where family_tree_id=$1 and role='owner'",
          [tree],
        )
      ).rows,
    ).toEqual([{ user_id: editor }]);
  });
  it("cho người thân vào gia phả bằng liên kết chia sẻ và lời mời có mã", async () => {
    const relative = "10000000-0000-4000-8000-000000000005";
    const cousin = "10000000-0000-4000-8000-000000000006";
    const unconfirmed = "10000000-0000-4000-8000-000000000007";
    await db.exec("reset role");
    await db.query(
      "insert into auth.users(id,email,email_confirmed_at) values($1,'relative@example.test',now()),($2,'Cousin@Example.test',now()),($3,'new@example.test',null)",
      [relative, cousin, unconfirmed],
    );
    const current = (
      await db.query<{ user_id: string }>(
        "select user_id from public.family_tree_users where family_tree_id=$1 and role='owner'",
        [tree],
      )
    ).rows[0].user_id;
    await impersonate(viewer);
    await expect(
      db.query("select public.make_share_link($1,'viewer',30)", [tree]),
    ).rejects.toThrow("Bạn không có quyền");
    await impersonate(current);
    await expect(
      db.query("select public.make_share_link($1,'admin',30)", [tree]),
    ).rejects.toThrow("Liên kết chia sẻ chỉ cấp");
    const link = (
      await db.query<{ token: string }>(
        "select public.make_share_link($1,'viewer',null) as token",
        [tree],
      )
    ).rows[0].token;
    const invited = (
      await db.query<{ token: string }>(
        "select public.make_invite($1,'cousin@example.test','editor') as token",
        [tree],
      )
    ).rows[0].token;
    await db.exec("reset role");
    await db.exec("set role anon");
    expect(
      (await db.query("select * from public.invite_preview($1)", [link])).rows,
    ).toEqual([{ tree_name: "Gia phả A", role: "viewer", email: null }]);
    expect(
      (await db.query("select * from public.invite_preview($1)", ["0".repeat(64)]))
        .rows,
    ).toEqual([]);
    await impersonate(unconfirmed);
    await expect(
      db.query("select public.accept_invite($1)", [link]),
    ).rejects.toThrow("Lời mời cần tài khoản đã xác nhận email");
    await impersonate(relative);
    expect(
      (await db.query("select public.accept_invite($1) as id", [link])).rows,
    ).toEqual([{ id: tree }]);
    await impersonate(outsider);
    await db.query("select public.accept_invite($1)", [link]);
    expect(
      (
        await db.query<{ count: number }>(
          "select count(*)::int as count from public.members where family_tree_id=$1",
          [tree],
        )
      ).rows[0].count,
    ).toBeGreaterThan(0);
    await impersonate(cousin);
    await expect(db.query("select public.claim_invites()")).rejects.toThrow();
    expect(
      (await db.query("select public.accept_invite($1) as id", [invited]))
        .rows,
    ).toEqual([{ id: tree }]);
    expect(
      (await db.query("select public.tree_role($1) as role", [tree])).rows,
    ).toEqual([{ role: "editor" }]);
    await expect(
      db.query("select * from public.tree_accounts($1)", [tree]),
    ).rejects.toThrow("Bạn không có quyền");
    await impersonate(current);
    const accounts = (
      await db.query<{ email: string; role: string }>(
        "select email,role from public.tree_accounts($1)",
        [tree],
      )
    ).rows;
    expect(accounts).toContainEqual({
      email: "relative@example.test",
      role: "viewer",
    });
    const links = (
      await db.query<{ id: string; use_count: number }>(
        "select id,use_count from public.share_links where family_tree_id=$1",
        [tree],
      )
    ).rows;
    expect(links.map((l) => l.use_count)).toEqual([1]);
    await expect(
      db.query("select token_hash from public.share_links"),
    ).rejects.toThrow();
    await db.query("select public.revoke_share_link($1,$2)", [
      tree,
      links[0].id,
    ]);
    await impersonate(unconfirmed);
    await db.exec("reset role");
    await db.query("update auth.users set email_confirmed_at=now() where id=$1", [
      unconfirmed,
    ]);
    await impersonate(unconfirmed);
    await expect(
      db.query("select public.accept_invite($1)", [link]),
    ).rejects.toThrow("Lời mời không hợp lệ hoặc đã hết hạn");
    await impersonate(viewer);
    expect(
      (await db.query("select id from public.share_links")).rows,
    ).toEqual([]);
  });
});
