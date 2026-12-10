import { ActionForm } from "@/components/forms";
import { acceptInvite } from "@/server/actions";
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="standalone">
      <section className="panel">
        <h1>Lời mời vào gia phả</h1>
        <p>Đăng nhập bằng địa chỉ email được mời để tham gia.</p>
        <ActionForm action={acceptInvite} label="Chấp nhận lời mời">
          <input type="hidden" name="token" value={token ?? ""} />
        </ActionForm>
      </section>
    </main>
  );
}
