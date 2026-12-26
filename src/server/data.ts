import { restrictedFamilies, visibleFamilyIds } from "@/server/family-config";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
import { demo } from "@/lib/genealogy/demo";
import { auditDetail, auditSummary, selected } from "@/server/columns";
import type { Audit, DataFor, Dataset, Family, Role } from "@/types/domain";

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
  // Verified locally with the project's public keys. Row level security still guards every query.
  const { data: session } = await db.auth.getClaims();
  const user = session?.claims;
  if (!user) redirect("/login");
  const memberships = db
    .from("family_tree_users")
    .select("role, family_trees(id,name,description,root_member_id,settings)")
    .eq("user_id", user.sub)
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

const pageSize = 500;
/** Loads a whole table of the active tree. Shared by the layout and the page within one request. */
const rows = cache(
  async (tree: string, table: keyof typeof selected): Promise<unknown[]> => {
    const db = await database();
    const load = async (start: number, first = false) => {
      const { data, error, count } = await db
        .from(table)
        .select(selected[table], first ? { count: "exact" } : undefined)
        .eq("family_tree_id", tree)
        .order("id")
        .range(start, start + pageSize - 1);
      if (error) throw Error("Không thể tải dữ liệu gia phả.");
      return { data: data as unknown[], count: count ?? 0 };
    };
    const first = await load(0, true);
    const rest = [];
    for (let start = pageSize; start < first.count; start += pageSize)
      rest.push(load(start));
    return [first, ...(await Promise.all(rest))].flatMap((page) => page.data);
  },
);

async function signedUrls(paths: string[]) {
  if (!paths.length) return new Map<string | null, string>();
  const { data } = await (await database()).storage
    .from("genealogy")
    .createSignedUrls([...new Set(paths)], 300);
  return new Map((data ?? []).map((item) => [item.path, item.signedUrl]));
}

type Section = Exclude<keyof Dataset, "family" | "role">;
const loaders: {
  [K in Section]: (tree: string) => Promise<Dataset[K]>;
} = {
  people: cache(async (tree) => {
    const people = (await rows(tree, "members")) as Dataset["people"];
    const urls = await signedUrls(
      people.flatMap((p) => (p.avatar_path ? [p.avatar_path] : [])),
    );
    return people.map((p) => ({ ...p, avatar: urls.get(p.avatar_path) ?? undefined }));
  }),
  media: cache(async (tree) => {
    const media = (await rows(tree, "media")) as Dataset["media"];
    const urls = await signedUrls(
      media.filter((m) => !m.deleted_at).map((m) => m.storage_path),
    );
    return media.map((m) => ({ ...m, url: urls.get(m.storage_path) ?? undefined }));
  }),
  events: cache(async (tree) => {
    const [events, dates] = await Promise.all([
      rows(tree, "family_events") as Promise<Dataset["events"]>,
      rows(tree, "member_events") as Promise<Dataset["memberEvents"]>,
    ]);
    return [
      ...events,
      ...dates
        .filter((event) => event.kind === "memorial")
        .map((event) => ({ ...event, reminder_days: 7, description: null })),
    ];
  }),
  memberEvents: (tree) =>
    rows(tree, "member_events") as Promise<Dataset["memberEvents"]>,
  branches: (tree) =>
    rows(tree, "family_branches") as Promise<Dataset["branches"]>,
  edges: (tree) =>
    rows(tree, "parent_child_relationships") as Promise<Dataset["edges"]>,
  unions: (tree) => rows(tree, "family_unions") as Promise<Dataset["unions"]>,
  participants: (tree) =>
    rows(tree, "union_participants") as Promise<Dataset["participants"]>,
  articles: (tree) =>
    rows(tree, "family_articles") as Promise<Dataset["articles"]>,
  mediaLinks: (tree) =>
    rows(tree, "member_media") as Promise<Dataset["mediaLinks"]>,
};

/** Loads only the named parts of the active tree, or null when the account has no tree. */
export async function dataset<K extends Section>(
  ...sections: K[]
): Promise<DataFor<K> | null> {
  const ctx = await context();
  const { active } = ctx;
  if (!active) return null;
  const parts = await Promise.all(
    sections.map(async (section) => [
      section,
      ctx.sample ? demo[section] : await loaders[section](active.id),
    ]),
  );
  return {
    family: active,
    role: active.role,
    ...Object.fromEntries(parts),
  } as DataFor<K>;
}

/** Newest changes first. Before and after values are heavy, so they are opt-in. */
export async function auditTrail({
  entity,
  limit,
  values = false,
}: {
  entity?: string;
  limit?: number;
  values?: boolean;
}): Promise<Audit[]> {
  const ctx = await context();
  if (ctx.sample || !ctx.active) return [];
  let query = (await database())
    .from("audit_logs")
    .select(values ? auditDetail : auditSummary)
    .eq("family_tree_id", ctx.active.id)
    .order("created_at", { ascending: false });
  if (entity) query = query.eq("entity_id", entity);
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw Error("Không thể tải lịch sử chỉnh sửa.");
  return data as unknown as Audit[];
}
