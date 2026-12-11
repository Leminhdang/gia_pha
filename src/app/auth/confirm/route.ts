import { joinFamily } from "@/server/membership";
import { NextRequest, NextResponse } from "next/server";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const token_hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (configured && token_hash && (type === "email" || type === "recovery")) {
    const db = await database();
    const { error } = await db.auth.verifyOtp({ token_hash, type });
    if (!error)
      return NextResponse.redirect(
        new URL(
          type === "recovery"
            ? "/forgot-password?reset=1"
            : await joinFamily(db),
          request.url,
        ),
      );
  }
  return NextResponse.redirect(
    new URL("/login?error=verification", request.url),
  );
}
