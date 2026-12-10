import { restrictedFamilies } from "@/server/family-config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, TreeDeciduous } from "lucide-react";
import { AuthForm } from "@/components/forms";
import { configured } from "@/lib/supabase/config";
import { setDemo } from "@/server/actions";

export default async function AuthPage({
  params,
  searchParams,
}: {
  params: Promise<{ auth: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { auth } = await params;
  const query = await searchParams;
  if (!["login", "register", "forgot-password"].includes(auth)) notFound();
  const mode =
    auth === "forgot-password"
      ? query.reset === "1"
        ? "password"
        : "reset"
      : auth;
  const title = {
    login: "Đăng nhập",
    register: "Tạo tài khoản",
    reset: "Quên mật khẩu",
    password: "Đặt lại mật khẩu",
  }[mode];
  return (
    <main className="auth-page">
      <div className="auth-side">
        <div className="brand">
          <span className="brand-mark">
            <TreeDeciduous />
          </span>
          <div>
            Cội Nguồn<small>GIA PHẢ ĐIỆN TỬ</small>
          </div>
        </div>
        <div>
          <h1>
            Gìn giữ cội nguồn.
            <br />
            Kết nối mai sau.
          </h1>
          <p>Mỗi thế hệ gìn giữ một phần ký ức của dòng họ.</p>
        </div>
      </div>
      <div className="auth-main">
        <section className="panel auth-card">
          <Link href="/dashboard" className="muted back-link">
            <ArrowLeft size={16} /> Tổng quan
          </Link>
          <h2>{title}</h2>
          {query.error && (
            <p role="alert" className="notice error">
              Liên kết xác nhận không hợp lệ hoặc đã hết hạn.
            </p>
          )}
          {!configured && (
            <p className="notice">
              Chưa cấu hình Supabase. Bạn có thể khám phá gia phả hư cấu.
            </p>
          )}
          {configured && <AuthForm mode={mode} />}
          <div className="auth-links">
            {mode === "login" ? (
              <>
                <Link href="/register">Tạo tài khoản</Link>
                <Link href="/forgot-password">Quên mật khẩu?</Link>
              </>
            ) : (
              <Link href="/login">Về trang đăng nhập</Link>
            )}
          </div>
          {!restrictedFamilies && (
            <form action={setDemo}>
              <button className="button secondary">Xem gia phả mẫu</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
