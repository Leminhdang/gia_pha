import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  GitBranch,
  LayoutGrid,
  List,
  Network,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { normalizeName, generations, distances } from "@/lib/genealogy/graph";
import type { Audit, DataFor, Media, Person } from "@/types/domain";
import {
  Avatar,
  dateLabel,
  Empty,
  genderNames,
  life,
  PageTitle,
  PersonLink,
  relationNames,
  statusNames,
} from "./common";

export type Query = Record<string, string | undefined>;
const fields = [
  ["saint_name", "Tên thánh"],
  ["nickname", "Tên thường gọi"],
  ["alternate_name", "Tên khác hoặc tên húy"],
  ["birthplace", "Nơi sinh"],
  ["hometown", "Quê quán"],
  ["occupation", "Nghề nghiệp"],
  ["burial_place", "Nơi an táng"],
  ["source_note", "Nguồn thông tin"],
] as const;
export function MemberList({
  data,
  query,
  sample,
}: {
  data: DataFor<"people" | "edges" | "branches">;
  query: Query;
  sample: boolean;
}) {
  const active = data.people.filter((p) => !p.deleted_at);
  const gen = generations(active, data.edges, data.family.root_member_id);
  const term = normalizeName(query.q ?? "");
  const filtered = active.filter(
    (p) =>
      (!term ||
        normalizeName(
          [p.saint_name, p.full_name, p.nickname, p.alternate_name]
            .filter(Boolean)
            .join(" "),
        ).includes(term)) &&
      (!query.branch || p.branch_id === query.branch) &&
      (!query.status || p.living_status === query.status) &&
      (!query.gender || p.gender === query.gender) &&
      (!query.generation || gen.get(p.id) === Number(query.generation)),
  );
  filtered.sort((a, b) =>
    query.sort === "updated"
      ? b.updated_at.localeCompare(a.updated_at)
      : query.sort === "generation"
        ? (gen.get(a.id) ?? Infinity) - (gen.get(b.id) ?? Infinity) ||
          a.full_name.localeCompare(b.full_name, "vi")
        : a.full_name.localeCompare(b.full_name, "vi"),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 12));
  const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
  const listing = filtered.slice((page - 1) * 12, page * 12);
  const grid = query.view === "grid";
  const href = (updates: Query) =>
    "/members?" +
    new URLSearchParams(
      Object.entries({ ...query, ...updates }).flatMap(([key, value]) =>
        value ? [[key, value]] : [],
      ),
    );
  const branches = new Map(data.branches.map((b) => [b.id, b.name]));
  const label = (p: Person) =>
    gen.get(p.id) ? "Đời " + gen.get(p.id) : "Chưa xác định đời";
  return (
    <>
      <PageTitle
        title="Thành viên"
        description="Tìm và xem hồ sơ của từng thành viên trong dòng họ."
      >
        {!sample && data.role !== "viewer" && (
          <Link href="/members/new" className="button primary">
            <Plus size={18} /> Thêm thành viên
          </Link>
        )}
      </PageTitle>
      <section className="panel list-panel">
        <form className="filter-bar" action="/members">
          <div className="search-global">
            <Search size={17} />
            <input
              name="q"
              defaultValue={query.q}
              placeholder="Tìm theo họ tên…"
              aria-label="Họ tên"
            />
          </div>
          <select
            name="branch"
            defaultValue={query.branch ?? ""}
            aria-label="Chi họ"
          >
            <option value="">Mọi chi họ</option>
            {data.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={query.status ?? ""}
            aria-label="Trạng thái"
          >
            <option value="">Mọi trạng thái</option>
            {Object.entries(statusNames).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            name="gender"
            defaultValue={query.gender ?? ""}
            aria-label="Giới tính"
          >
            <option value="">Mọi giới tính</option>
            {Object.entries(genderNames).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            name="generation"
            defaultValue={query.generation ?? ""}
            aria-label="Thế hệ"
          >
            <option value="">Mọi thế hệ</option>
            {Array.from(
              new Set([...gen.values()].filter((n): n is number => n !== null)),
            )
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  Đời {n}
                </option>
              ))}
          </select>
          <select
            name="sort"
            defaultValue={query.sort ?? ""}
            aria-label="Sắp xếp"
          >
            <option value="">Họ và tên</option>
            <option value="updated">Mới cập nhật</option>
            <option value="generation">Thế hệ</option>
          </select>
          {grid && <input type="hidden" name="view" value="grid" />}
          <button className="button secondary">
            <SlidersHorizontal size={16} /> Lọc
          </button>
        </form>
        <div className="list-meta">
          <span>{filtered.length} thành viên</span>
          <div className="segmented">
            <Link
              aria-current={!grid ? "true" : undefined}
              href={href({ view: undefined })}
              aria-label="Dạng bảng"
            >
              <List size={18} />
            </Link>
            <Link
              aria-current={grid ? "true" : undefined}
              href={href({ view: "grid" })}
              aria-label="Dạng lưới"
            >
              <LayoutGrid size={18} />
            </Link>
          </div>
        </div>
        {!listing.length ? (
          <Empty>Không tìm thấy thành viên phù hợp.</Empty>
        ) : grid ? (
          <div className="member-grid">
            {listing.map((p) => (
              <Link
                href={"/members/" + p.id}
                className="person-card"
                key={p.id}
              >
                <Avatar person={p} />
                <strong>{p.full_name}</strong>
                <small>
                  {label(p)} · {statusNames[p.living_status]}
                </small>
              </Link>
            ))}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên thánh</th>
                  <th>Họ và tên</th>
                  <th>Thế hệ</th>
                  <th>Chi họ</th>
                  <th>Năm sinh – mất</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {listing.map((p) => (
                  <tr key={p.id}>
                    <td>{p.saint_name || "—"}</td>
                    <td>
                      <PersonLink person={p} detail={genderNames[p.gender]} />
                    </td>
                    <td>{label(p)}</td>
                    <td>{branches.get(p.branch_id ?? "") || "—"}</td>
                    <td>{life(p) || "—"}</td>
                    <td>
                      <span className={"status " + p.living_status}>
                        {statusNames[p.living_status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          {page > 1 && (
            <Link
              className="button secondary"
              href={href({ page: String(page - 1) })}
            >
              <ArrowLeft size={16} /> Trang trước
            </Link>
          )}
          <span>
            Trang {page} / {pages}
          </span>
          {page < pages && (
            <Link
              className="button secondary"
              href={href({ page: String(page + 1) })}
            >
              Trang sau <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
export function PersonProfile({
  data,
  person,
  tab,
  sample,
  details,
  audits,
  attached,
}: {
  data: DataFor<
    | "people"
    | "edges"
    | "branches"
    | "unions"
    | "participants"
    | "memberEvents"
  >;
  audits: Audit[];
  attached: Media[];
  person: Person;
  tab: string;
  sample: boolean;
  details: Record<string, string> | null;
}) {
  const people = data.people.filter((p) => !p.deleted_at);
  const gen = generations(people, data.edges, data.family.root_member_id);
  const id = person.id;
  const tabs = [
    ["overview", "Thông tin chung"],
    ["family", "Gia đình"],
    ["ancestors", "Tổ tiên"],
    ["descendants", "Hậu duệ"],
    ["bio", "Tiểu sử"],
    ["events", "Sự kiện"],
    ["photos", "Hình ảnh"],
    ["files", "Tài liệu"],
    ["audit", "Lịch sử chỉnh sửa"],
  ];
  const nodes = new Map(people.map((p) => [p.id, p]));
  const currentUnions = data.participants
    .filter((p) => p.member_id === id)
    .map((p) => p.union_id);
  const family = [
    ...data.edges
      .filter((e) => e.child_id === id)
      .map((e) => ({
        person: e.parent_id,
        label: "Cha/mẹ · " + relationNames[e.relationship_type],
        key: e.id,
      })),
    ...data.edges
      .filter((e) => e.parent_id === id)
      .map((e) => ({
        person: e.child_id,
        label: "Con · " + relationNames[e.relationship_type],
        key: e.id,
      })),
    ...data.participants
      .filter((p) => p.member_id !== id && currentUnions.includes(p.union_id))
      .map((p) => ({
        person: p.member_id,
        label:
          relationNames[
            data.unions.find((u) => u.id === p.union_id)?.relationship_status ??
              "unknown"
          ],
        key: p.union_id + p.member_id,
      })),
  ];
  const writable = !sample && data.role !== "viewer";
  const showValue = (p: Person, prefix: "birth" | "death") => {
    const [precision, date, year] =
      prefix === "birth"
        ? [p.birth_date_precision, p.birth_date, p.birth_year]
        : [p.death_date_precision, p.death_date, p.death_year];
    if (precision === "unknown") return null;
    const formatted = date
      ? precision === "month"
        ? date.slice(5, 7) + "/" + date.slice(0, 4)
        : dateLabel(date)
      : year?.toString();
    return (
      formatted && (precision === "approximate" ? "Khoảng " : "") + formatted
    );
  };
  return (
    <>
      <div className="profile-header panel">
        <Avatar person={person} />
        <div>
          <Link className="back-link muted" href="/members">
            <ArrowLeft size={15} /> Thành viên
          </Link>
          <h1>{person.full_name}</h1>
          <div className="profile-tags">
            <span className={"status " + person.living_status}>
              {statusNames[person.living_status]}
            </span>
            <span>{life(person)}</span>
            {gen.get(id) && <span>Đời {gen.get(id)}</span>}
          </div>
        </div>
        <div className="heading-actions">
          <Link href={"/tree?focus=" + id} className="button secondary">
            <Network size={16} /> Xem trên cây
          </Link>
          {writable && (
            <Link href={"/members/" + id + "/edit"} className="button primary">
              <Pencil size={16} /> Chỉnh sửa
            </Link>
          )}
        </div>
      </div>
      <nav className="tabs" aria-label="Nội dung hồ sơ">
        {tabs.map(([key, title]) => (
          <Link
            key={key}
            prefetch={false}
            href={"/members/" + id + "?tab=" + key}
            aria-current={tab === key ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      <section className="panel detail-panel">
        {tab === "overview" && (
          <>
            <h2>Thông tin chung</h2>
            <dl className="summary-dl columns">
              {[
                ["Giới tính", genderNames[person.gender]],
                ["Ngày sinh", showValue(person, "birth")],
                ["Ngày mất", showValue(person, "death")],
                [
                  "Chi họ",
                  data.branches.find((b) => b.id === person.branch_id)?.name,
                ],
                ...fields.map(([key, label]) => [label, person[key]]),
                ["Điện thoại", details?.phone],
                ["Email", details?.email],
                ["Nơi ở hiện tại", details?.current_address],
                ["Ghi chú riêng", details?.private_notes],
              ].map(([label, content]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{content || "—"}</dd>
                </div>
              ))}
            </dl>
            {person.notes && <p className="prose-content">{person.notes}</p>}
          </>
        )}
        {tab === "family" && (
          <>
            <h2>Gia đình</h2>
            {family.length ? (
              family.map(
                (entry) =>
                  nodes.has(entry.person) && (
                    <PersonLink
                      key={entry.key}
                      person={nodes.get(entry.person)!}
                      detail={entry.label}
                    />
                  ),
              )
            ) : (
              <Empty>Chưa có liên kết gia đình.</Empty>
            )}
          </>
        )}
        {(tab === "ancestors" || tab === "descendants") && (
          <>
            <h2>{tab === "ancestors" ? "Tổ tiên" : "Hậu duệ"}</h2>
            {[...distances(id, data.edges, tab === "ancestors")]
              .filter(([key]) => key !== id && nodes.has(key))
              .map(([key, depth]) => (
                <PersonLink
                  key={key}
                  person={nodes.get(key)!}
                  detail={"Cách " + depth + " đời"}
                />
              ))}
            {distances(id, data.edges, tab === "ancestors").size === 1 && (
              <Empty>Chưa có liên kết.</Empty>
            )}
          </>
        )}
        {tab === "bio" && (
          <>
            <h2>Tiểu sử</h2>
            {person.biography ? (
              <p className="prose-content">{person.biography}</p>
            ) : (
              <Empty>Chưa có tiểu sử.</Empty>
            )}
          </>
        )}
        {tab === "events" && (
          <>
            <h2>Sự kiện</h2>
            {data.memberEvents
              .filter((e) => e.member_id === id)
              .map((e) => (
                <p key={e.id}>
                  {e.title}
                  {e.lunar_day
                    ? ` · ${e.lunar_day}/${e.lunar_month}${e.lunar_year ? "/" + e.lunar_year : ""} âm lịch${e.lunar_leap ? " (nhuận)" : ""}`
                    : e.event_date
                      ? " · " + dateLabel(e.event_date)
                      : ""}
                </p>
              ))}
            {!data.memberEvents.some((e) => e.member_id === id) && (
              <Empty>Chưa có sự kiện gắn với hồ sơ.</Empty>
            )}
          </>
        )}
        {(tab === "photos" || tab === "files") && (
          <>
            <h2>{tab === "photos" ? "Hình ảnh" : "Tài liệu"}</h2>
            {tab === "photos" && person.avatar && <Avatar person={person} />}
            {attached
              .filter(
                (file) =>
                  (file.mime_type === "application/pdf") === (tab === "files"),
              )
              .map((file) => (
                <p key={file.id}>
                  <a
                    className="text-link"
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {file.name}
                  </a>
                </p>
              ))}
            {!(tab === "photos" && person.avatar) &&
              !attached.some(
                (file) =>
                  (file.mime_type === "application/pdf") === (tab === "files"),
              ) && <Empty>Chưa có tệp gắn với hồ sơ.</Empty>}
          </>
        )}
        {tab === "audit" && (
          <>
            <h2>Lịch sử chỉnh sửa</h2>
            {audits.map((a) => (
              <p key={a.id}>
                {dateLabel(a.created_at)} · {auditOperations[a.operation]}
              </p>
            ))}
            {!audits.length && (
              <Empty>Chưa có lịch sử chỉnh sửa được phép xem.</Empty>
            )}
          </>
        )}
      </section>
      {writable && tab === "family" && (
        <Link
          href={"/relationships?first=" + id + "#link"}
          className="button secondary"
        >
          <GitBranch size={17} /> Liên kết thân nhân
        </Link>
      )}
    </>
  );
}
export const auditOperations: Record<string, string> = {
  INSERT: "Thêm mới",
  UPDATE: "Cập nhật",
  DELETE: "Xóa",
};
