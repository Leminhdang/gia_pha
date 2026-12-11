import Link from "next/link";
import { TreeDeciduous } from "lucide-react";
import { ActionForm } from "@/components/forms";
import { roleNames } from "@/components/common";
import { configured } from "@/lib/supabase/config";
import { database } from "@/lib/supabase/server";
import { acceptInvite, signOut } from "@/server/actions";
import { inviteToken, invitePreview } from "@/server/membership";

export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const token = inviteToken((await searchParams).token);
  const db = configured ? await database() : null;
  const [preview, user] = await Promise.all([
    db && token ? invitePreview(db, token) : null,
    db ? db.auth.getUser().then(({ data }) => data.user) : null,
  ]);
  return (
    <main className="standalone">
      <section className="panel join-panel">
        <span className="stat-icon green">
          <TreeDeciduous size={24} />
        </span>
        {!preview ? (
          <>
            <h1>Liên kết mời không còn hiệu lực</h1>
            <p>
              Liên kết có thể đã hết hạn, bị thu hồi hoặc chép thiếu ký tự. Hãy
              nhờ người quản lý gia phả gửi lại liên kết mới.
            </p>
            {user && (
              <Link className="button secondary" href="/">
                Vào trang của tôi
              </Link>
            )}
          </>
        ) : (
          <>
            <h1>Lời mời vào gia phả</h1>
            <p className="join-tree">{preview.tree_name}</p>
            <p>
              Bạn được mời với vai trò{" "}
              <strong>{roleNames[preview.role] ?? preview.role}</strong>
              {preview.role === "viewer"
                ? ": xem cây, hồ sơ và lịch giỗ của dòng họ."
                : ": xem và cập nhật hồ sơ thành viên."}
            </p>
            {preview.email && (
              <p className="notice">
                Lời mời dành cho email <strong>{preview.email}</strong>. Hãy
                đăng ký hoặc đăng nhập bằng đúng email này.
              </p>
            )}
            {user ? (
              <>
                <p className="muted">
                  Bạn đang đăng nhập bằng <strong>{user.email}</strong>.
                </p>
                <ActionForm action={acceptInvite} label="Vào gia phả">
                  <input type="hidden" name="token" value={token ?? ""} />
                </ActionForm>
                <form action={signOut}>
                  <input type="hidden" name="invite" value={token ?? ""} />
                  <button className="link-button">Dùng tài khoản khác</button>
                </form>
              </>
            ) : (
              <div className="join-actions">
                <Link
                  className="button primary"
                  href={"/register?invite=" + token}
                >
                  Tạo tài khoản mới
                </Link>
                <Link
                  className="button secondary"
                  href={"/login?invite=" + token}
                >
                  Tôi đã có tài khoản
                </Link>
                <p className="muted">
                  Tạo tài khoản xong, đăng nhập là vào thẳng gia phả này. Không
                  cần tạo gia phả mới.
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
