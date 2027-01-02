"use server";
import { restrictedFamilies, familyHome } from "@/server/family-config";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
import { appUrl, shareUrl } from "./app-url";
import { context, personContact } from "./data";
import { inviteToken, joinFamily, rememberInvite } from "./membership";

export type Answer = { error?: string; message?: string; link?: string };
type DB = Awaited<ReturnType<typeof database>>;
const uuid = z.uuid();
const email = z.email().max(254);
const password = z.string().min(8).max(72);
const invalid = "Vui lòng kiểm tra các trường đã nhập.";
const denied = "Bạn không có quyền thực hiện thao tác này.";
const failure = "Không thể lưu dữ liệu. Vui lòng thử lại.";
const value = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
const nullable = (data: FormData, key: string) => value(data, key) || null;

export async function setDemo() {
  if (restrictedFamilies) redirect(familyHome);
  (await cookies()).set("cn-demo", "yes", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  redirect("/dashboard");
}
export async function leaveDemo() {
  (await cookies()).delete("cn-demo");
  redirect("/login");
}
export async function authAction(_: Answer, form: FormData): Promise<Answer> {
  if (!configured)
    return {
      error: "Chưa cấu hình Supabase. Bạn có thể mở gia phả mẫu để xem trước.",
    };
  const db = await database();
  const mode = value(form, "mode");
  const address = email.safeParse(value(form, "email"));
  const pass = password.safeParse(String(form.get("password") ?? ""));
  if (mode === "password") {
    if (!pass.success) return { error: "Mật khẩu phải từ 8 đến 72 ký tự." };
    const { error } = await db.auth.updateUser({ password: pass.data });
    if (error)
      return {
        error:
          "Liên kết đặt lại mật khẩu không hợp lệ hoặc mật khẩu chưa đáp ứng yêu cầu.",
      };
    redirect(familyHome);
  }
  if (!address.success) return { error: "Địa chỉ email không hợp lệ." };
  if (mode === "reset") {
    const { error } = await db.auth.resetPasswordForEmail(address.data, {
      redirectTo: appUrl() + "/auth/callback?mode=reset",
    });
    return error
      ? { error: "Chưa gửi được email. Vui lòng thử lại sau." }
      : {
          message:
            "Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.",
        };
  }
  if (!pass.success) return { error: "Mật khẩu phải từ 8 đến 72 ký tự." };
  const invite = inviteToken(value(form, "invite"));
  if (mode === "register") {
    const name = value(form, "full_name");
    if (!name || name.length > 150) return { error: invalid };
    const { data, error } = await db.auth.signUp({
      email: address.data,
      password: pass.data,
      options: {
        // Kept on the account so the invitation survives email confirmation
        // on another device or browser.
        data: { full_name: name, ...(invite && { invite_token: invite }) },
        emailRedirectTo: appUrl() + "/auth/callback",
      },
    });
    if (error)
      return {
        error: "Không thể đăng ký. Hãy kiểm tra thông tin hoặc thử lại sau.",
      };
    if (invite) await rememberInvite(invite);
    if (!data.session)
      // The Supabase project still has "Confirm email" turned on.
      return { message: "Hãy kiểm tra email để xác nhận tài khoản." };
    await db.auth.signOut();
    redirect("/login?registered=1" + (invite ? "&invite=" + invite : ""));
  }
  if (mode !== "login") return { error: invalid };
  const { error } = await db.auth.signInWithPassword({
    email: address.data,
    password: pass.data,
  });
  if (error)
    return {
      error:
        "Email hoặc mật khẩu chưa đúng, hoặc tài khoản chưa được xác nhận.",
    };
  (await cookies()).delete("cn-demo");
  redirect(await joinFamily(db, invite));
}

export async function signOut(form?: FormData) {
  if (configured) await (await database()).auth.signOut();
  const jar = await cookies();
  jar.delete("cn-demo");
  jar.delete("cn-tree");
  const invite = form instanceof FormData && inviteToken(form.get("invite"));
  redirect(invite ? "/login?invite=" + invite : "/login");
}
export async function selectTree(form: FormData) {
  const ctx = await context();
  const id = value(form, "tree");
  if (ctx.trees.some((tree) => tree.id === id))
    (await cookies()).set("cn-tree", id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  redirect(familyHome);
}

function dbError(error: { message: string; code?: string }): Answer {
  const known = [
    "Không thể tạo quan hệ",
    "Quan hệ này",
    "Hồ sơ đã thay đổi",
    "Hãy chọn hai",
    "Không tìm thấy",
    "Bạn không có quyền",
    "Không thể chuyển quyền",
    "Lời mời",
    "Liên kết chia sẻ",
  ];
  if (known.some((prefix) => error.message.startsWith(prefix)))
    return { error: error.message };
  return {
    error:
      error.code === "23505"
        ? "Bản ghi này đã tồn tại."
        : error.code === "42501"
          ? denied
          : failure,
  };
}
const bit = (form: FormData, key: string) => form.has(key);
const text = z.string().trim().min(1).max(150);
const long = z.string().max(30000).nullable();
const date = z.iso.date().nullable();
const integers = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullable();
const int = (form: FormData, key: string) =>
  nullable(form, key) === null ? null : Number(value(form, key));
const precision = z.enum(["exact", "month", "year", "approximate", "unknown"]);
const personSchema = z
  .object({
    full_name: text,
    saint_name: text.nullable(),
    nickname: text.nullable(),
    alternate_name: text.nullable(),
    branch_id: uuid.nullable(),
    gender: z.enum(["male", "female", "unknown"]),
    living_status: z.enum(["living", "deceased", "unknown"]),
    birth_date: date,
    death_date: date,
    birth_year: integers(1, 9999),
    death_year: integers(1, 9999),
    birth_date_precision: precision,
    death_date_precision: precision,
    birthplace: long,
    hometown: long,
    occupation: long,
    biography: long,
    notes: long,
    burial_place: long,
    source_note: long,
    privacy_level: z.enum(["family", "editors"]),
    generation_override: integers(1, 1000),
    generation_reason: long,
    sibling_order: integers(1, 1000),
  })
  .refine((p) => !p.generation_override || Boolean(p.generation_reason));
const imageTypes = ["image/jpeg", "image/png", "image/webp"];

async function upload(
  db: DB,
  tree: string,
  file: FormDataEntryValue | null,
  types: string[],
) {
  if (!(file instanceof File) || !file.size) return { path: null };
  if (file.size > 4 * 1024 * 1024 || !types.includes(file.type))
    return {
      error: "Tệp phải đúng định dạng và không vượt quá 4 MB.",
      path: null,
    };
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const magic = String.fromCharCode(...bytes);
  const valid =
    file.type === "image/jpeg"
      ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : file.type === "image/png"
        ? magic.slice(1, 4) === "PNG" && bytes[0] === 137
        : file.type === "image/webp"
          ? magic.startsWith("RIFF") && magic.slice(8, 12) === "WEBP"
          : magic.startsWith("%PDF-");
  if (!valid)
    return {
      error: "Nội dung tệp không khớp với định dạng đã chọn.",
      path: null,
    };
  const path = tree + "/" + crypto.randomUUID();
  const { error } = await db.storage
    .from("genealogy")
    .upload(path, file, { contentType: file.type, upsert: false });
  return error
    ? { error: "Không thể tải tệp lên Supabase.", path: null }
    : { path };
}

export async function loadTreePersonContact(tree: string, person: string) {
  const ctx = await context();
  if (
    ctx.sample ||
    ctx.active?.id !== tree ||
    !["owner", "admin"].includes(ctx.active.role) ||
    !uuid.safeParse(person).success
  ) {
    return { error: denied };
  }
  try {
    return { contact: await personContact(tree, person) };
  } catch {
    return { error: "Không thể tải thông tin riêng tư. Hãy thử lại." };
  }
}

export async function addTreeRelative(
  _: Answer,
  form: FormData,
): Promise<Answer> {
  const ctx = await context();
  const tree = ctx.active?.id;
  if (
    ctx.sample ||
    !tree ||
    ctx.active?.role === "viewer" ||
    value(form, "tree_id") !== tree
  ) {
    return { error: denied };
  }
  const parsed = z
    .object({
      full_name: z.string().min(1).max(150),
      gender: z.enum(["male", "female", "unknown"]),
      birth_year: integers(1, 9999),
      relation: z.enum(["spouse", "child"]),
      anchor: uuid.nullable(),
      union: uuid.nullable(),
    })
    .safeParse({
      full_name: value(form, "full_name"),
      gender: value(form, "gender"),
      birth_year: int(form, "birth_year"),
      relation: value(form, "relation"),
      anchor: nullable(form, "anchor"),
      union: nullable(form, "union"),
    });
  if (!parsed.success) return { error: invalid };
  const { relation, anchor, union, ...person } = parsed.data;
  const record = {
    ...person,
    birth_date_precision: person.birth_year ? "year" : "unknown",
    death_date_precision: "unknown",
    living_status: "unknown",
    privacy_level: "family",
  };
  const db = await database();
  if (union) {
    if (relation !== "child" || anchor) return { error: invalid };
    const participants = await db
      .from("union_participants")
      .select("member_id")
      .eq("family_tree_id", tree)
      .eq("union_id", union);
    if (participants.error) return dbError(participants.error);
    if (participants.data.length !== 2)
      return { error: "Không tìm thấy cặp cha mẹ trong gia đình này." };
    // The import RPC creates the child and links both existing parents in one transaction.
    // The graph resolves an unambiguous parent pair back to its existing union.
    const parents = participants.data.map(({ member_id }, index) => ({
      key: "parent" + index,
      existing: member_id,
    }));
    const result = await db.rpc("import_core", {
      tree,
      payload: {
        members: [...parents, { key: "child", ...record }],
        edges: parents.map(({ key }) => ({
          parent: key,
          child: "child",
          relationship_type: "biological",
        })),
        unions: [],
      },
    });
    if (result.error) return dbError(result.error);
  } else {
    if (!anchor) return { error: invalid };
    const result = await db.rpc("edit_person", {
      tree,
      person: null,
      version: null,
      record_data: record,
      anchor,
      relation,
    });
    if (result.error) return dbError(result.error);
  }
  revalidatePath("/", "layout");
  return { message: "Đã thêm thành viên." };
}

export async function mutate(_: Answer, form: FormData): Promise<Answer> {
  const ctx = await context();
  const op = value(form, "op");
  if (ctx.sample) return { error: "Gia phả mẫu chỉ dùng để tham khảo." };
  const db = await database();
  if (op === "createTree") {
    if (restrictedFamilies)
      return { error: "Ứng dụng chỉ dùng các gia phả đã cấu hình." };
    const name = text.safeParse(value(form, "name"));
    if (!name.success) return { error: invalid };
    const { data, error } = await db.rpc("create_family", {
      tree_name: name.data,
    });
    if (error || !data) return error ? dbError(error) : { error: failure };
    (await cookies()).set("cn-tree", data, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    redirect("/dashboard");
  }
  const tree = ctx.active?.id;
  const role = ctx.active?.role;
  if (!tree || role === "viewer") return { error: denied };
  if (value(form, "tree_id") !== tree)
    return { error: "Gia phả đang mở đã thay đổi. Hãy tải lại trang." };
  const id = uuid.safeParse(value(form, "id"));
  const admin = role === "owner" || role === "admin";
  let issue: { message: string; code?: string } | null = null;
  const branch = nullable(form, "branch_id");
  if (op === "person") {
    if (form.has("id") && !id.success) return { error: invalid };
    const base = Object.fromEntries(
      [
        "full_name",
        "saint_name",
        "nickname",
        "alternate_name",
        "gender",
        "living_status",
        "birth_date",
        "death_date",
        "branch_id",
        "birthplace",
        "hometown",
        "occupation",
        "biography",
        "notes",
        "burial_place",
        "source_note",
        "privacy_level",
        "generation_reason",
        "birth_date_precision",
        "death_date_precision",
      ].map((key) => [key, nullable(form, key)]),
    );
    for (const prefix of ["birth", "death"]) {
      const p = base[prefix + "_date_precision"];
      if (p === "month")
        base[prefix + "_date"] =
          nullable(form, prefix + "_month")?.concat("-01") ?? null;
      if (p === "year" || p === "unknown") base[prefix + "_date"] = null;
    }
    const parsed = personSchema.safeParse({
      ...base,
      branch_id: branch,
      birth_year:
        int(form, "birth_year") ??
        (base.birth_date ? Number(base.birth_date.slice(0, 4)) : null),
      death_year:
        int(form, "death_year") ??
        (base.death_date ? Number(base.death_date.slice(0, 4)) : null),
      generation_override: int(form, "generation_override"),
      sibling_order: int(form, "sibling_order"),
    });
    if (!parsed.success) return { error: invalid };
    const contact = admin
      ? z
          .object({
            email: email.nullable(),
            phone: z.string().max(60).nullable(),
            current_address: long,
            private_notes: long,
          })
          .safeParse(
            Object.fromEntries(
              ["email", "phone", "current_address", "private_notes"].map(
                (k) => [k, nullable(form, k)],
              ),
            ),
          )
      : null;
    if (contact && !contact.success) return { error: invalid };
    const anchor = nullable(form, "anchor");
    if (
      anchor &&
      (!uuid.safeParse(anchor).success ||
        !["child", "parent", "spouse"].includes(value(form, "relation")))
    )
      return { error: invalid };
    const memorial = z
      .object({
        lunar_day: integers(1, 30),
        lunar_month: integers(1, 12),
        lunar_leap: z.boolean(),
      })
      .refine((v) => Boolean(v.lunar_day) === Boolean(v.lunar_month))
      .safeParse({
        lunar_day: int(form, "lunar_day"),
        lunar_month: int(form, "lunar_month"),
        lunar_leap: bit(form, "lunar_leap"),
      });
    if (!memorial.success)
      return {
        error: "Nhập cả ngày và tháng giỗ âm lịch, hoặc để trống cả hai.",
      };
    const lunarFields = z
      .object({
        kind: z.enum(["birth", "death"]),
        lunar_day: integers(1, 30),
        lunar_month: integers(1, 12),
        lunar_year: integers(1, 9999),
        lunar_leap: z.boolean(),
      })
      .refine((e) =>
        e.lunar_day
          ? Boolean(e.lunar_month)
          : !e.lunar_month && !e.lunar_year && !e.lunar_leap,
      );
    const lunar = z.array(lunarFields).safeParse(
      (["birth", "death"] as const).map((kind) => ({
        kind,
        lunar_day: int(form, kind + "_lunar_day"),
        lunar_month: int(form, kind + "_lunar_month"),
        lunar_year: int(form, kind + "_lunar_year"),
        lunar_leap: bit(form, kind + "_lunar_leap"),
      })),
    );
    if (!lunar.success)
      return { error: "Kiểm tra ngày và tháng sinh hoặc mất theo âm lịch." };
    const file = await upload(db, tree, form.get("avatar"), imageTypes);
    if (file.error) return { error: file.error };
    const { data, error } = await db.rpc("edit_person_with_lunar", {
      tree,
      person: id.success ? id.data : null,
      version: nullable(form, "version"),
      record_data: { ...parsed.data, avatar_path: file.path },
      details: contact?.data ?? null,
      anchor,
      relation: nullable(form, "relation"),
      memorial: memorial.data,
      lunar_dates: lunar.data.filter((entry) => entry.lunar_day !== null),
    });
    if (error || !data) {
      if (file.path) await db.storage.from("genealogy").remove([file.path]);
      return error ? dbError(error) : { error: failure };
    }
    revalidatePath("/", "layout");
    if (id.success && bit(form, "stay_on_tree")) {
      return { message: "Đã lưu hồ sơ." };
    }
    redirect("/members/" + data);
  }
  if (op === "deletePerson" || op === "restorePerson") {
    if (!id.success) return { error: invalid };
    const { data, error } = await db
      .from("members")
      .update({
        deleted_at: op === "deletePerson" ? new Date().toISOString() : null,
      })
      .eq("family_tree_id", tree)
      .eq("id", id.data)
      .select("id")
      .maybeSingle();
    if (error || !data) return error ? dbError(error) : { error: failure };
    revalidatePath("/", "layout");
    redirect(op === "deletePerson" ? "/trash" : "/members/" + id.data);
  }
  if (op === "branch") {
    const name = text.safeParse(value(form, "name"));
    if (!name.success || (form.has("id") && !id.success))
      return { error: invalid };
    const payload = {
      name: name.data,
      description: nullable(form, "description"),
    };
    issue = (
      id.success
        ? await db
            .from("family_branches")
            .update(payload)
            .eq("family_tree_id", tree)
            .eq("id", id.data)
            .select("id")
            .single()
        : await db
            .from("family_branches")
            .insert({ ...payload, family_tree_id: tree })
    ).error;
  } else if (op === "link") {
    const parsed = z
      .object({
        a: uuid,
        b: uuid,
        type: z.enum([
          "biological",
          "adoptive",
          "step",
          "guardian",
          "unknown",
          "married",
          "divorced",
          "partnered",
        ]),
        union: uuid.nullable(),
      })
      .refine((v) => v.a !== v.b)
      .safeParse({
        a: value(form, "first"),
        b: value(form, "second"),
        type: value(form, "type"),
        union: nullable(form, "union"),
      });
    if (!parsed.success) return { error: invalid };
    const { a, b, type, union } = parsed.data;
    issue = (
      ["married", "divorced", "partnered"].includes(type)
        ? await db.rpc("add_union", {
            tree,
            first_member: a,
            second_member: b,
            union_status: type,
          })
        : await db.from("parent_child_relationships").insert({
            family_tree_id: tree,
            parent_id: a,
            child_id: b,
            relationship_type: type,
            union_id: union,
          })
    ).error;
  } else if (op === "unionStatus") {
    const status = z
      .enum(["married", "divorced", "partnered", "unknown"])
      .safeParse(value(form, "status"));
    if (!id.success || !status.success) return { error: invalid };
    issue = (
      await db
        .from("family_unions")
        .update({ relationship_status: status.data })
        .eq("family_tree_id", tree)
        .eq("id", id.data)
        .select("id")
        .single()
    ).error;
  } else if (op === "unlink") {
    if (!id.success) return { error: invalid };
    issue = (
      await db
        .from("parent_child_relationships")
        .delete()
        .eq("family_tree_id", tree)
        .eq("id", id.data)
        .select("id")
        .single()
    ).error;
  } else if (op === "event") {
    const parsed = z
      .object({
        title: text,
        kind: z.enum([
          "gathering",
          "memorial",
          "birthday",
          "new_year",
          "other",
        ]),
        event_date: date,
        lunar_day: integers(1, 30),
        lunar_month: integers(1, 12),
        lunar_year: integers(1, 9999),
        reminder_days: z.union([
          z.literal(1),
          z.literal(3),
          z.literal(7),
          z.literal(30),
        ]),
        annual: z.boolean(),
        lunar_leap: z.boolean(),
        description: long,
      })
      .refine((e) =>
        e.event_date
          ? !e.lunar_day && !e.lunar_month && !e.lunar_year && !e.lunar_leap
          : Boolean(e.lunar_day && e.lunar_month && (e.lunar_year || e.annual)),
      )
      .safeParse({
        title: value(form, "title"),
        kind: value(form, "kind"),
        event_date: nullable(form, "event_date"),
        lunar_day: int(form, "lunar_day"),
        lunar_month: int(form, "lunar_month"),
        lunar_year: int(form, "lunar_year"),
        reminder_days: int(form, "reminder_days"),
        annual: bit(form, "annual"),
        lunar_leap: bit(form, "lunar_leap"),
        description: nullable(form, "description"),
      });
    if (!parsed.success)
      return {
        error:
          "Chọn một ngày dương lịch hoặc nhập ngày và tháng âm lịch. Sự kiện một lần cần có năm.",
      };
    issue = (
      id.success
        ? await db
            .from("family_events")
            .update(parsed.data)
            .eq("family_tree_id", tree)
            .eq("id", id.data)
            .select("id")
            .single()
        : await db
            .from("family_events")
            .insert({ ...parsed.data, family_tree_id: tree })
    ).error;
  } else if (op === "article") {
    const parsed = z
      .object({
        title: text,
        category: text,
        body: z.string().min(1).max(30000),
      })
      .safeParse({
        title: value(form, "title"),
        category: value(form, "category"),
        body: value(form, "body"),
      });
    if (!parsed.success) return { error: invalid };
    issue = (
      id.success
        ? await db
            .from("family_articles")
            .update(parsed.data)
            .eq("family_tree_id", tree)
            .eq("id", id.data)
            .select("id")
            .single()
        : await db
            .from("family_articles")
            .insert({ ...parsed.data, family_tree_id: tree })
    ).error;
  } else if (op === "media") {
    const file = form.get("file");
    if (!(file instanceof File) || !file.size)
      return { error: "Hãy chọn một tệp." };
    const allowed =
      value(form, "format") === "document" ? ["application/pdf"] : imageTypes;
    const tag = uuid.nullable().safeParse(nullable(form, "member_id"));
    const metadata = z
      .object({
        name: text,
        description: long,
        taken_on: date,
        album: text.nullable(),
        attribution: long,
      })
      .safeParse({
        name: value(form, "name") || file.name.slice(0, 150),
        description: nullable(form, "description"),
        taken_on: nullable(form, "taken_on"),
        album: nullable(form, "album"),
        attribution: nullable(form, "attribution"),
      });
    if (!tag.success || !metadata.success) return { error: invalid };
    const uploaded = await upload(db, tree, file, allowed);
    if (!uploaded.path) return { error: uploaded.error ?? failure };
    issue = (
      await db.rpc("register_media", {
        tree,
        metadata: {
          ...metadata.data,
          storage_path: uploaded.path,
          mime_type: file.type,
        },
        person: tag.data,
      })
    ).error;
    if (issue) await db.storage.from("genealogy").remove([uploaded.path]);
  } else if (op === "deleteMedia" || op === "restoreMedia") {
    if (!id.success) return { error: invalid };
    issue = (
      await db
        .from("media")
        .update({
          deleted_at: op === "deleteMedia" ? new Date().toISOString() : null,
        })
        .eq("family_tree_id", tree)
        .eq("id", id.data)
        .select("id")
        .single()
    ).error;
  } else if (op === "restoreRevision") {
    if (!id.success) return { error: invalid };
    issue = (
      await db.rpc("restore_member_revision", { tree, revision: id.data })
    ).error;
  } else if (op === "treeSettings") {
    if (!admin) return { error: denied };
    const parsed = z
      .object({
        name: text,
        description: long,
        root_member_id: uuid.nullable(),
        leap_policy: z.enum(["skip", "regular"]),
        short_month: z.enum(["skip", "last"]),
      })
      .safeParse({
        name: value(form, "name"),
        description: nullable(form, "description"),
        root_member_id: nullable(form, "root_member_id"),
        leap_policy: value(form, "leap_policy"),
        short_month: value(form, "short_month"),
      });
    if (!parsed.success) return { error: invalid };
    const { leap_policy, short_month, ...rest } = parsed.data;
    issue = (
      await db
        .from("family_trees")
        .update({
          ...rest,
          settings: { ...ctx.active.settings, leap_policy, short_month },
        })
        .eq("id", tree)
        .select("id")
        .single()
    ).error;
  } else if (op === "invite") {
    if (!admin) return { error: denied };
    const parsed = z
      .object({
        recipient: email,
        intended_role: z.enum(["admin", "editor", "viewer"]),
      })
      .safeParse({
        recipient: value(form, "email"),
        intended_role: value(form, "role"),
      });
    if (!parsed.success) return { error: invalid };
    const { data, error } = await db.rpc("make_invite", {
      tree,
      ...parsed.data,
    });
    if (error) return dbError(error);
    revalidatePath("/settings/users");
    return {
      message:
        "Đã tạo lời mời có hiệu lực trong 7 ngày. Gửi liên kết bên dưới cho người được mời.",
      link: (await shareUrl()) + "/join?token=" + data,
    };
  } else if (op === "shareLink") {
    if (!admin) return { error: denied };
    const parsed = z
      .object({
        intended_role: z.enum(["viewer", "editor"]),
        valid_days: z.union([z.literal(""), z.coerce.number().int()]),
      })
      .safeParse({
        intended_role: value(form, "role"),
        valid_days: value(form, "days"),
      });
    if (!parsed.success) return { error: invalid };
    const { data, error } = await db.rpc("make_share_link", {
      tree,
      intended_role: parsed.data.intended_role,
      valid_days: parsed.data.valid_days === "" ? null : parsed.data.valid_days,
    });
    if (error) return dbError(error);
    revalidatePath("/settings/users");
    return {
      message:
        "Đã tạo liên kết chia sẻ. Gửi liên kết này cho người thân qua Zalo, Messenger hoặc tin nhắn.",
      link: (await shareUrl()) + "/join?token=" + data,
    };
  } else if (op === "revokeShareLink" || op === "revokeInvite") {
    if (!admin || !id.success) return { error: denied };
    issue = (
      op === "revokeShareLink"
        ? await db.rpc("revoke_share_link", { tree, link: id.data })
        : await db.rpc("revoke_invite", { tree, invitation: id.data })
    ).error;
  } else if (op === "role" || op === "transfer") {
    if (!admin || !id.success) return { error: denied };
    issue = (
      op === "role"
        ? await db.rpc("change_role", {
            tree,
            account: id.data,
            new_role: value(form, "role"),
            new_status: value(form, "status"),
          })
        : await db.rpc("transfer_tree", { tree, account: id.data })
    ).error;
  } else return { error: invalid };
  if (issue) return dbError(issue);
  revalidatePath("/", "layout");
  return { message: "Đã lưu thay đổi." };
}

export async function acceptInvite(_: Answer, form: FormData): Promise<Answer> {
  if (!configured) return { error: "Chưa cấu hình Supabase." };
  const token = inviteToken(value(form, "token"));
  if (!token)
    return {
      error:
        "Không đọc được liên kết mời. Hãy dán nguyên liên kết người quản lý gia phả gửi cho bạn.",
    };
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) {
    await rememberInvite(token);
    redirect("/register?invite=" + token);
  }
  const { data, error } = await db.rpc("accept_invite", { token });
  if (error) return dbError(error);
  const jar = await cookies();
  jar.delete("cn-invite");
  jar.delete("cn-demo");
  jar.set("cn-tree", data, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(familyHome);
}

