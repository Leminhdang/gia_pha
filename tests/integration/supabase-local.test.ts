import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";

const url = process.env.TEST_SUPABASE_URL;
const key = process.env.TEST_SUPABASE_KEY;
const local = Boolean(
  url && key && ["localhost", "127.0.0.1"].includes(new URL(url).hostname),
);
const password = "KiemThu-CoiNguon!284";

async function account(label: string) {
  const db = createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email =
    "coinguon-" + label + "-" + crypto.randomUUID() + "@example.com";
  const { data, error } = await db.auth.signUp({ email, password });
  if (error) throw error;
  expect(data.session).toBeTruthy();
  return { db, email };
}

test.skipIf(!local)(
  "Supabase thật lưu dữ liệu và áp dụng quyền ở Auth, Database và Storage",
  async () => {
    const { db: owner } = await account("owner");
    const { db: viewer, email: viewerEmail } = await account("viewer");
    const { db: outsider } = await account("outsider");
    const { data: tree, error: creationError } = await owner.rpc(
      "create_family",
      { tree_name: "Tích hợp phả hệ cục bộ" },
    );
    expect(creationError).toBeNull();

    const { data: root, error: rootError } = await owner.rpc(
      "edit_person_with_lunar",
      {
        tree,
        person: null,
        version: null,
        record_data: {
          full_name: "Nguyễn Văn Kiểm Thử",
          gender: "male",
          living_status: "deceased",
          privacy_level: "family",
          birth_date_precision: "year",
          birth_year: 1890,
          death_date_precision: "unknown",
        },
        details: { phone: "000000" },
        anchor: null,
        relation: null,
        memorial: { lunar_day: 15, lunar_month: 8 },
        lunar_dates: [
          { kind: "birth", lunar_day: 2, lunar_month: 3, lunar_year: 1890 },
        ],
      },
    );
    expect(rootError).toBeNull();
    expect(
      (
        await owner
          .from("family_trees")
          .update({ root_member_id: root })
          .eq("id", tree)
      ).error,
    ).toBeNull();
    const { data: child, error: childError } = await owner.rpc(
      "edit_person_with_lunar",
      {
        tree,
        person: null,
        version: null,
        record_data: {
          full_name: "Nguyễn Thị Kiểm Thử",
          gender: "female",
          living_status: "living",
          privacy_level: "family",
          birth_date_precision: "unknown",
          death_date_precision: "unknown",
        },
        details: null,
        anchor: root,
        relation: "child",
        memorial: null,
        lunar_dates: [],
      },
    );
    expect(childError).toBeNull();
    expect(
      (
        await owner
          .from("parent_child_relationships")
          .select("parent_id,child_id")
          .eq("family_tree_id", tree)
      ).data,
    ).toEqual([{ parent_id: root, child_id: child }]);
    expect(
      (
        await owner
          .from("parent_child_relationships")
          .insert({ family_tree_id: tree, parent_id: child, child_id: root })
      ).error?.message,
    ).toContain("vòng lặp");

    const path = tree + "/" + crypto.randomUUID();
    const bytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGNQ9LPeOTWYAUIBAB3bBJc722maAAAAAElFTkSuQmCC",
      "base64",
    );
    expect(
      (
        await owner.storage
          .from("genealogy")
          .upload(path, bytes, { contentType: "image/png" })
      ).error,
    ).toBeNull();
    expect(
      (await owner.from("members").update({ avatar_path: path }).eq("id", root))
        .error,
    ).toBeNull();
    expect(
      (await outsider.from("members").select("id").eq("family_tree_id", tree))
        .data,
    ).toEqual([]);
    expect(
      (await outsider.storage.from("genealogy").createSignedUrl(path, 60)).data,
    ).toBeNull();

    const { data: invitation, error: invitationError } = await owner.rpc(
      "make_invite",
      { tree, recipient: viewerEmail, intended_role: "viewer" },
    );
    expect(invitationError).toBeNull();
    expect(
      (await viewer.rpc("accept_invite", { token: invitation })).error,
    ).toBeNull();
    expect(
      (await viewer.from("members").select("id").eq("family_tree_id", tree))
        .data,
    ).toHaveLength(2);
    expect(
      (
        await viewer
          .from("members")
          .insert({ family_tree_id: tree, full_name: "Sửa trái quyền" })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await viewer
          .from("member_private_details")
          .select("phone")
          .eq("family_tree_id", tree)
      ).data,
    ).toEqual([]);
    const signed = await viewer.storage
      .from("genealogy")
      .createSignedUrl(path, 60);
    expect(signed.error).toBeNull();
    expect((await fetch(signed.data!.signedUrl)).ok).toBe(true);
    const archive = await owner.rpc("export_tree_archive", { tree });
    expect(archive.error).toBeNull();
    expect(archive.data).toMatchObject({
      version: 1,
      members: expect.arrayContaining([expect.objectContaining({ id: root })]),
    });
    expect(
      (await viewer.rpc("export_tree_archive", { tree })).error,
    ).toBeTruthy();
  },
  30000,
);
