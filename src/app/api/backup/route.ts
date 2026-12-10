import { NextResponse } from "next/server";
import { context } from "@/server/data";
import { database } from "@/lib/supabase/server";

export async function GET() {
  const ctx = await context();
  if (ctx.sample || ctx.active?.role !== "owner") {
    return NextResponse.json(
      { error: "Bạn không có quyền xuất bản lưu trữ đầy đủ." },
      { status: 403 },
    );
  }
  const { data, error } = await (
    await database()
  ).rpc("export_tree_archive", { tree: ctx.active.id });
  if (error || !data)
    return NextResponse.json(
      { error: "Không thể xuất bản lưu trữ gia phả." },
      { status: 500 },
    );
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="coi-nguon-luu-tru-v1.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
