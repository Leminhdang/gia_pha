import { restrictedFamilies, visibleFamilyIds } from "@/server/family-config";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
import { demo } from "@/lib/genealogy/demo";
import type { Dataset, Family, Role } from "@/types/domain";

export const context = cache(async () => {
  const jar = await cookies();
  if (
    !restrictedFamilies &&
    (!configured || jar.get("cn-demo")?.value === "yes")
  )
    return {
      sample: true,
      trees: [{ ...demo.family, role: demo.role }],
      active: { ...demo.family, role: demo.role },
      email: null,
    } as const;
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  const memberships = db
    .from("family_tree_users")
    .select("role, family_trees(id,name,description,root_member_id,settings)")
    .eq("user_id", user.id)
    .eq("status", "active");
  const { data, error } = await (restrictedFamilies
    ? memberships.in("family_tree_id", visibleFamilyIds)
    : memberships);
  if (error) throw Error("Không thể tải danh sách gia phả.");
  const trees = (data ?? []).flatMap((row) =>
    row.family_trees
      ? [{ ...(row.family_trees as unknown as Family), role: row.role as Role }]
      : [],
  );
  if (restrictedFamilies) {
    const order = new Map(visibleFamilyIds.map((id, index) => [id, index]));
    trees.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }
  return {
    sample: false,
    trees,
    active: trees.find((t) => t.id === jar.get("cn-tree")?.value) ?? trees[0],
    email: user.email ?? null,
  } as const;
});

export async function personContact(tree: string, person: string) {
  const { data, error } = await (
    await database()
  )
    .from("member_private_details")
    .select("phone,email,current_address,private_notes")
    .eq("member_id", person)
    .eq("family_tree_id", tree)
    .maybeSingle();
  if (error) throw Error("Không thể tải thông tin riêng tư.");
  return data as Record<string, string> | null;
}

export const dataset = cache(async (): Promise<Dataset | null> => {
  const ctx = await context();
  if (ctx.sample) return demo;
  if (!ctx.active) return null;
  const db = await database();
  const tree = ctx.active.id;
  const load = async <T>(table: string, column = "id") => {
    const rows: T[] = [];
    for (let start = 0; ; start += 500) {
      const { data, error } = await db
        .from(table)
        .select("*")
        .eq("family_tree_id", tree)
        .order(column)
        .range(start, start + 499);
      if (error) throw Error("Không thể tải dữ liệu gia phả.");
      rows.push(...(data as T[]));
      if (data.length < 500) return rows;
    }
  };
  const [
    people,
    branches,
    edges,
    unions,
    participants,
    events,
    articles,
    media,
    audits,
    anniversaries,
    mediaLinks,
  ] = await Promise.all([
    load<Dataset["people"][number]>("members"),
    load<Dataset["branches"][number]>("family_branches"),
    load<Dataset["edges"][number]>("parent_child_relationships"),
    load<Dataset["unions"][number]>("family_unions"),
    load<Dataset["participants"][number]>("union_participants"),
    load<Dataset["events"][number]>("family_events"),
    load<Dataset["articles"][number]>("family_articles"),
    load<Dataset["media"][number]>("media"),
    load<Dataset["audits"][number]>("audit_logs"),
    load<Dataset["events"][number] & { member_id: string }>("member_events"),
    load<Dataset["mediaLinks"][number]>("member_media"),
  ]);
  const paths = [
    ...new Set([
      ...people.flatMap((p) => (p.avatar_path ? [p.avatar_path] : [])),
      ...media.filter((m) => !m.deleted_at).map((m) => m.storage_path),
    ]),
  ];
  const signed = paths.length
    ? (await db.storage.from("genealogy").createSignedUrls(paths, 300)).data
    : [];
  const urls = new Map(
    (signed ?? []).map((item) => [item.path, item.signedUrl]),
  );
  return {
    mediaLinks,
    memberEvents: anniversaries,
    family: ctx.active,
    role: ctx.active.role,
    people: people.map((p) => ({
      ...p,
      avatar: urls.get(p.avatar_path) ?? undefined,
    })),
    branches,
    edges,
    unions,
    participants,
    events: [
      ...events,
      ...anniversaries
        .filter((event) => event.kind === "memorial")
        .map((event) => ({ ...event, reminder_days: 7 })),
    ],
    articles,
    media: media.map((m) => ({
      ...m,
      url: urls.get(m.storage_path) ?? undefined,
    })),
    audits: audits.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
});
