"use server";
import { revalidatePath } from "next/cache";
import { importSchema } from "@/lib/genealogy/portability";
import { database } from "@/lib/supabase/server";
import { context } from "./data";
import type { Answer } from "./actions";
export async function importRecords(
  _: Answer,
  form: FormData,
): Promise<Answer> {
  const ctx = await context();
  if (
    ctx.sample ||
    !ctx.active ||
    ctx.active.role === "viewer" ||
    form.get("tree_id") !== ctx.active.id
  )
    return { error: "Bạn không có quyền nhập dữ liệu vào gia phả này." };
  let content: unknown;
  try {
    content = JSON.parse(String(form.get("data") ?? ""));
  } catch {
    return { error: "Dữ liệu nhập không hợp lệ." };
  }
  const parsed = importSchema.safeParse(content);
  if (!parsed.success) return { error: "Dữ liệu nhập không hợp lệ." };
  const { data, error } = await (
    await database()
  ).rpc("import_core", { tree: ctx.active.id, payload: parsed.data });
  if (error)
    return {
      error:
        error.code === "23505"
          ? "Tệp chứa quan hệ đã tồn tại. Giao dịch đã được hủy."
          : error.message.startsWith("Không thể tạo quan hệ")
            ? error.message
            : "Không thể nhập dữ liệu. Giao dịch đã được hủy.",
    };
  revalidatePath("/", "layout");
  return {
    message: "Đã nhập " + data + " thành viên mới và lưu các liên kết hợp lệ.",
  };
}
