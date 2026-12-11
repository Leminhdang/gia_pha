import { restrictedFamilies } from "@/server/family-config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, TreeDeciduous } from "lucide-react";
import { AuthForm } from "@/components/forms";
import { configured } from "@/lib/supabase/config";
import { setDemo } from "@/server/actions";
import { database } from "@/lib/supabase/server";
import { inviteToken, invitePreview } from "@/server/membership";
import { roleNames } from "@/components/common";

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
  const invite =
    configured && ["login", "register"].includes(mode)
      ? inviteToken(query.invite)
      : null;
  const preview = invite ? await invitePreview(await database(), invite) : null;
  const carry = invite ? "?invite=" + invite : "";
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
              Chưa mở được phiên từ liên kết xác nhận. Nếu bạn vừa bấm liên
              kết trong email, email có thể đã được xác nhận: hãy đăng nhập
              bằng email và mật khẩu vừa tạo.
            </p>
          )}
          {!configured && (
            <p className="notice">
              Chưa cấu hình Supabase. Bạn có thể khám phá gia phả hư cấu.
            </p>
          )}
          {mode === "login" && query.registered === "1" && (
            <p role="status" className="notice success">
              Đăng ký thành công. Hãy đăng nhập bằng email và mật khẩu vừa tạo.
            </p>
          )}
          {preview && (
            <p className="notice success">
              Bạn đang nhận lời mời vào <strong>{preview.tree_name}</strong> với
              vai trò {roleNames[preview.role] ?? preview.role}.
              {preview.email && (
                <>
                  {" "}
                  Hãy dùng email <strong>{preview.email}</strong>.
                </>
              )}
            </p>
          )}
          {configured && <AuthForm mode={mode} invite={invite} />}
          <div className="auth-links">
            {mode === "login" ? (
              <>
                <Link href={"/register" + carry}>Tạo tài khoản</Link>
                <Link href="/forgot-password">Quên mật khẩu?</Link>
              </>
            ) : mode === "register" ? (
              <Link href={"/login" + carry}>Đã có tài khoản? Đăng nhập</Link>
            ) : (
              <Link href="/login">Về trang đăng nhập</Link>
            )}
          </div>
          {!restrictedFamilies && !invite && (
            <form action={setDemo}>
              <button className="button secondary">Xem gia phả mẫu</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
