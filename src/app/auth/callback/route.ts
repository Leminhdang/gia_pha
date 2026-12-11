import { joinFamily } from "@/server/membership";
import { NextRequest, NextResponse } from "next/server";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const reset = request.nextUrl.searchParams.get("mode") === "reset";
  if (configured && code) {
    const db = await database();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(
          reset ? "/forgot-password?reset=1" : await joinFamily(db),
          request.url,
        ),
      );
  }
  return NextResponse.redirect(
    new URL("/login?error=verification", request.url),
  );
}
