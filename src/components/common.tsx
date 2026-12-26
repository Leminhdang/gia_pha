import Link from "next/link";
import { UserRound } from "lucide-react";
import type { Person } from "@/types/domain";
export function PageTitle({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty muted">{children}</div>;
}
export function Avatar({
  person,
}: {
  person: Pick<Person, "full_name" | "gender" | "avatar">;
}) {
  const parts = person.full_name.split(" ").filter(Boolean);
  const initials =
    parts.length > 1 ? parts[0][0] + parts.at(-1)![0] : parts[0]?.slice(0, 2);
  // Signed URLs should be fetched directly from private Supabase Storage.
  return (
    <span className={"avatar " + person.gender}>
      {person.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatar} alt="" />
      ) : (
        initials || <UserRound size={18} />
      )}
    </span>
  );
}
export function PersonLink({
  person,
  detail,
}: {
  person: Person;
  detail?: string;
}) {
  return (
    <Link className="person-link" href={"/members/" + person.id}>
      <Avatar person={person} />
      <span>
        <strong>{person.full_name}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </Link>
  );
}
export const statusNames: Record<string, string> = {
  living: "Còn sống",
  deceased: "Đã mất",
  unknown: "Chưa xác định",
};
export const genderNames: Record<string, string> = {
  male: "Nam",
  female: "Nữ",
  unknown: "Chưa xác định",
};
export const roleNames: Record<string, string> = {
  owner: "Chủ gia phả",
  admin: "Quản trị viên",
  editor: "Biên tập viên",
  viewer: "Người xem",
};
export const relationNames: Record<string, string> = {
  biological: "Ruột",
  adoptive: "Nuôi",
  step: "Kế",
  guardian: "Giám hộ",
  unknown: "Chưa xác định",
  married: "Kết hôn",
  divorced: "Đã ly hôn",
  partnered: "Bạn đời",
};
export function life(p: Person) {
  return [
    p.birth_year ?? p.birth_date?.slice(0, 4),
    p.death_year ?? p.death_date?.slice(0, 4),
  ]
    .filter((x) => x !== null && x !== undefined)
    .join(" – ");
}
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export function dateLabel(iso: string) {
  return dateFormat.format(new Date(iso.length === 10 ? iso + "T05:00:00Z" : iso));
}
