import { Users } from "lucide-react";
import { ActionForm } from "@/components/forms";
import { acceptInvite } from "@/server/actions";

export function JoinFamilyPanel({ title = "Được người thân mời?" }) {
  return (
    <section className="panel detail-panel first-tree">
      <span className="stat-icon">
        <Users size={22} />
      </span>
      <h2>{title}</h2>
      <p>
        Dán liên kết mời mà người quản lý gia phả gửi cho bạn qua Zalo,
        Messenger hoặc email. Bạn sẽ vào xem gia phả của dòng họ ngay.
      </p>
      <ActionForm action={acceptInvite} label="Vào gia phả">
        <label>
          Liên kết mời
          <input
            name="token"
            required
            autoComplete="off"
            placeholder="https://…/join?token=…"
          />
        </label>
      </ActionForm>
    </section>
  );
}
