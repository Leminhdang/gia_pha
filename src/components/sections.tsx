import Link from "next/link";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Plus,
} from "lucide-react";
import type { Dataset, FamilyEvent, Person } from "@/types/domain";
import { addDays, dateAt, lunarDate, today, upcoming } from "@/lib/lunar";
import { kinship } from "@/lib/genealogy/graph";
import { RichEditor, RichText } from "./rich-text";
import { LunarConverter } from "./lunar-converter";
import { ActionForm } from "./forms";
import { JoinFamilyPanel } from "./join-family";
import {
  dateLabel,
  Empty,
  PageTitle,
  PersonLink,
  relationNames,
  roleNames,
} from "./common";
import { auditOperations, type Query } from "./members";

export const editable = (data: Dataset, sample: boolean) =>
  !sample && data.role !== "viewer";
export function Branches({ data, sample }: { data: Dataset; sample: boolean }) {
  return (
    <>
      <PageTitle
        title="Chi họ"
        description="Các chi và số thành viên đã được phân chi."
      />
      <div className="card-grid">
        {data.branches.map((b) => (
          <section className="panel detail-panel" key={b.id}>
            <span className="stat-icon green">
              <GitBranch size={20} />
            </span>
            <h2>{b.name}</h2>
            <p>{b.description}</p>
            <Link className="text-link" href={"/members?branch=" + b.id}>
              {
                data.people.filter((p) => !p.deleted_at && p.branch_id === b.id)
                  .length
              }{" "}
              thành viên
            </Link>
            {editable(data, sample) && (
              <details>
                <summary>Chỉnh sửa</summary>
                <ActionForm tree={data.family.id} op="branch">
                  <input type="hidden" name="id" value={b.id} />
                  <label>
                    Tên chi
                    <input name="name" required defaultValue={b.name} />
                  </label>
                  <label>
                    Mô tả
                    <textarea
                      name="description"
                      defaultValue={b.description ?? ""}
                    />
                  </label>
                </ActionForm>
              </details>
            )}
          </section>
        ))}
      </div>
      {!data.branches.length && (
        <section className="panel">
          <Empty>Chưa có chi họ.</Empty>
        </section>
      )}
      {editable(data, sample) && (
        <section className="panel detail-panel form-stack">
          <h2>Thêm chi họ</h2>
          <ActionForm tree={data.family.id} op="branch" label="Thêm chi họ">
            <label>
              Tên chi họ
              <input name="name" maxLength={150} required />
            </label>
            <label>
              Mô tả
              <textarea name="description" />
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}

function PersonSelect({
  people,
  name,
  title,
  initial,
  required = true,
}: {
  people: Person[];
  name: string;
  title: string;
  initial?: string;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={initial ?? ""} required={required}>
        <option value="">Chọn thành viên</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name}
            {p.birth_year ? " · " + p.birth_year : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Relationships({
  data,
  query,
  sample,
}: {
  data: Dataset;
  query: Query;
  sample: boolean;
}) {
  const people = data.people
    .filter((p) => !p.deleted_at)
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
  const first = people.find((p) => p.id === query.first),
    second = people.find((p) => p.id === query.second);
  const spouses: [string, string][] = data.unions.flatMap((u) => {
    const pair = data.participants
      .filter(
        (p) =>
          p.union_id === u.id &&
          people.some((person) => person.id === p.member_id),
      )
      .map((p) => p.member_id);
    return pair.length === 2 ? [[pair[0], pair[1]] as [string, string]] : [];
  });
  const result =
    first && second
      ? kinship(first, second, people, data.edges, spouses)
      : null;
  const find = (id: string) => people.find((p) => p.id === id)?.full_name ?? "";
  return (
    <>
      <PageTitle
        title="Tra cứu họ hàng"
        description="Tìm đường quan hệ và cách xưng hô giữa hai thành viên."
      />
      <section className="panel detail-panel">
        <h2>Chọn hai thành viên</h2>
        <form action="/relationships" className="form-stack">
          <div className="form-grid">
            <PersonSelect
              people={people}
              name="first"
              title="Thành viên thứ nhất"
              initial={query.first}
            />
            <PersonSelect
              people={people}
              name="second"
              title="Thành viên thứ hai"
              initial={query.second}
            />
          </div>
          <div>
            <button className="button primary" disabled={!people.length}>
              Tra cứu quan hệ
            </button>
          </div>
        </form>
        {result && (
          <div className="result-box">
            <h3>{result.title}</h3>
            {result.path.length > 0 && (
              <p>{result.path.map(find).join(" → ")}</p>
            )}
            {result.common && (
              <p>
                Tổ tiên chung gần nhất:{" "}
                <Link className="text-link" href={"/members/" + result.common}>
                  {find(result.common)}
                </Link>
              </p>
            )}
            {result.steps !== null && <p>Số liên kết thế hệ: {result.steps}</p>}
          </div>
        )}
      </section>
      {editable(data, sample) && (
        <section id="link" className="panel detail-panel">
          <h2>Liên kết thành viên đã có</h2>
          <p>Với quan hệ cha mẹ – con, chọn cha hoặc mẹ ở ô đầu tiên.</p>
          <ActionForm op="link" tree={data.family.id} label="Tạo liên kết">
            <div className="form-grid">
              <PersonSelect
                people={people}
                name="first"
                title="Cha, mẹ hoặc bạn đời"
                initial={query.first}
              />
              <PersonSelect
                people={people}
                name="second"
                title="Con hoặc bạn đời"
                initial={query.second}
              />
              <label>
                Loại quan hệ
                <select name="type">
                  {Object.entries(relationNames).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Gia đình của cha hoặc mẹ
                <select name="union">
                  <option value="">Không gắn với liên kết gia đình</option>
                  {data.unions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {data.participants
                        .filter((p) => p.union_id === u.id)
                        .map((p) => find(p.member_id))
                        .join(" và ")}{" "}
                      · {relationNames[u.relationship_status]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </ActionForm>
          {first && (
            <details>
              <summary>Liên kết cha mẹ – con của {first.full_name}</summary>
              {data.edges
                .filter(
                  (e) => e.parent_id === first.id || e.child_id === first.id,
                )
                .map((e) => (
                  <div className="inline-item" key={e.id}>
                    <span>
                      {find(e.parent_id)} → {find(e.child_id)} ·{" "}
                      {relationNames[e.relationship_type]}
                    </span>
                    <ActionForm
                      op="unlink"
                      tree={data.family.id}
                      label="Gỡ liên kết"
                      confirm="Gỡ quan hệ này?"
                    >
                      <input type="hidden" name="id" value={e.id} />
                    </ActionForm>
                  </div>
                ))}
            </details>
          )}
          {first &&
            data.unions
              .filter((u) =>
                data.participants.some(
                  (p) => p.union_id === u.id && p.member_id === first.id,
                ),
              )
              .map((u) => (
                <details key={u.id}>
                  <summary>
                    {data.participants
                      .filter((p) => p.union_id === u.id)
                      .map((p) => find(p.member_id))
                      .join(" và ")}{" "}
                    · {relationNames[u.relationship_status]}
                  </summary>
                  <ActionForm
                    op="unionStatus"
                    tree={data.family.id}
                    label="Cập nhật tình trạng"
                  >
                    <input type="hidden" name="id" value={u.id} />
                    <label>
                      Tình trạng
                      <select
                        name="status"
                        defaultValue={u.relationship_status}
                      >
                        <option value="married">Kết hôn</option>
                        <option value="divorced">Đã ly hôn</option>
                        <option value="partnered">Bạn đời</option>
                        <option value="unknown">Chưa xác định</option>
                      </select>
                    </label>
                  </ActionForm>
                </details>
              ))}
        </section>
      )}
    </>
  );
}
const eventKinds = {
  gathering: "Họp mặt",
  memorial: "Ngày giỗ",
  birthday: "Sinh nhật",
  new_year: "Tết",
  other: "Sự kiện khác",
};
function EventForm({
  event,
  tree,
  kind,
}: {
  event?: FamilyEvent;
  tree: string;
  kind?: string;
}) {
  return (
    <ActionForm
      op="event"
      tree={tree}
      label={event ? "Lưu sự kiện" : "Thêm sự kiện"}
    >
      {event && <input type="hidden" name="id" value={event.id} />}
      <div className="form-grid">
        <label>
          Tên sự kiện
          <input
            name="title"
            defaultValue={event?.title}
            required
            maxLength={150}
          />
        </label>
        <label>
          Loại sự kiện
          <select name="kind" defaultValue={event?.kind ?? kind ?? "gathering"}>
            {Object.entries(eventKinds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngày dương lịch
          <input
            name="event_date"
            type="date"
            defaultValue={event?.event_date ?? ""}
          />
        </label>
        <label>
          Ngày âm lịch
          <input
            type="number"
            min={1}
            max={30}
            name="lunar_day"
            defaultValue={event?.lunar_day ?? ""}
          />
        </label>
        <label>
          Tháng âm lịch
          <input
            type="number"
            min={1}
            max={12}
            name="lunar_month"
            defaultValue={event?.lunar_month ?? ""}
          />
        </label>
        <label>
          Năm âm lịch
          <input
            type="number"
            min={1}
            max={9999}
            name="lunar_year"
            defaultValue={event?.lunar_year ?? ""}
          />
        </label>
        <label>
          Nhắc trước
          <select name="reminder_days" defaultValue={event?.reminder_days ?? 7}>
            {[1, 3, 7, 30].map((n) => (
              <option key={n} value={n}>
                {n} ngày
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="annual"
            defaultChecked={event?.annual ?? kind === "memorial"}
          />{" "}
          Lặp lại hằng năm
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="lunar_leap"
            defaultChecked={event?.lunar_leap}
          />{" "}
          Tháng âm lịch nhuận
        </label>
      </div>
      <label>
        Mô tả
        <textarea name="description" defaultValue={event?.description ?? ""} />
      </label>
    </ActionForm>
  );
}
export function Calendar({
  data,
  query,
  sample,
}: {
  data: Dataset;
  query: Query;
  sample: boolean;
}) {
  const now = today();
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(query.month ?? "")
    ? query.month!
    : now.slice(0, 7);
  const start = month + "-01";
  const first = dateAt(start);
  const offset = (first.getUTCDay() + 6) % 7;
  const next = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1),
  )
    .toISOString()
    .slice(0, 10);
  const prev = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - 1, 1),
  )
    .toISOString()
    .slice(0, 7);
  const count = Number(addDays(next, -1).slice(-2));
  const births = data.people
    .filter(
      (p) =>
        !p.deleted_at &&
        p.birth_date &&
        p.birth_date_precision === "exact" &&
        p.living_status !== "deceased",
    )
    .map((p) => ({
      id: "birth-" + p.id,
      title: "Sinh nhật " + p.full_name,
      kind: "birthday",
      event_date: p.birth_date,
      lunar_day: null,
      lunar_month: null,
      lunar_year: null,
      lunar_leap: false,
      annual: true,
      reminder_days: 7,
      description: null,
    }));
  const all = [...data.events, ...births];
  const calendar = upcoming(all, data.family.settings, count - 1, start);
  const soon = upcoming(all, data.family.settings);
  const writable = editable(data, sample);
  return (
    <>
      <PageTitle
        title="Lịch dòng họ"
        description="Theo dõi ngày giỗ, sinh nhật và các dịp họp mặt."
      >
        {writable && (
          <Link href="/calendar?new=1#event-form" className="button primary">
            <Plus size={17} /> Thêm sự kiện
          </Link>
        )}
      </PageTitle>
      <section className="panel detail-panel calendar-panel">
        <div className="section-top">
          <h2>
            Tháng {Number(month.slice(5))} năm {month.slice(0, 4)}
          </h2>
          <div className="button-row">
            <Link
              className="icon-button"
              href={"/calendar?month=" + prev}
              aria-label="Tháng trước"
            >
              <ChevronLeft size={19} />
            </Link>
            <Link className="button secondary" href="/calendar">
              Hôm nay
            </Link>
            <Link
              className="icon-button"
              href={"/calendar?month=" + next.slice(0, 7)}
              aria-label="Tháng sau"
            >
              <ChevronRight size={19} />
            </Link>
          </div>
        </div>
        <div className="month-grid">
          {["Th 2", "Th 3", "Th 4", "Th 5", "Th 6", "Th 7", "CN"].map(
            (label) => (
              <div className="weekday" key={label}>
                {label}
              </div>
            ),
          )}
          {Array.from({ length: offset }, (_, i) => (
            <div key={"blank" + i} className="calendar-day blank" />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const iso = addDays(start, i),
              lunar = lunarDate(dateAt(iso));
            return (
              <div
                className={"calendar-day" + (iso === now ? " today" : "")}
                key={iso}
              >
                <div>
                  <strong>{i + 1}</strong>
                  <small title="Ngày âm lịch">
                    {lunar.day}/{lunar.month}
                    {lunar.leap ? "n" : ""}
                  </small>
                </div>
                {calendar
                  .filter((e) => e.date === iso)
                  .map(({ event }) => (
                    <span
                      className="day-event"
                      key={event.id}
                      title={event.title}
                    >
                      {event.title}
                    </span>
                  ))}
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel detail-panel">
        <h2>Sự kiện trong 30 ngày tới</h2>
        {soon.length ? (
          soon.map(({ date, event }) => (
            <div className="event-row" key={date + event.id}>
              <span className="date-tile">
                <strong>{date.slice(8)}</strong>
                <small>THG {Number(date.slice(5, 7))}</small>
              </span>
              <span>
                <strong>{event.title}</strong>
                <small>
                  {dateLabel(date)} ·{" "}
                  {eventKinds[event.kind as keyof typeof eventKinds]}
                  {date <= addDays(now, event.reminder_days)
                    ? " · Đang trong thời hạn nhắc"
                    : ""}
                </small>
              </span>
            </div>
          ))
        ) : (
          <Empty>Chưa có sự kiện sắp tới.</Empty>
        )}
      </section>
      <LunarConverter />
      {writable && query.new && (
        <section id="event-form" className="panel detail-panel">
          <h2>Thêm sự kiện</h2>
          <EventForm
            tree={data.family.id}
            kind={query.new === "memorial" ? "memorial" : undefined}
          />
        </section>
      )}
      {writable && data.events.some((e) => !("member_id" in e)) && (
        <section className="panel detail-panel">
          <h2>Quản lý sự kiện</h2>
          {data.events
            .filter((e) => !("member_id" in e))
            .map((e) => (
              <details key={e.id}>
                <summary>{e.title}</summary>
                <EventForm tree={data.family.id} event={e} />
              </details>
            ))}
        </section>
      )}
    </>
  );
}

export function History({ data, sample }: { data: Dataset; sample: boolean }) {
  return (
    <>
      <PageTitle
        title="Phả ký dòng họ"
        description="Nguồn gốc, truyền thống và câu chuyện của các thế hệ."
      />
      {data.articles.length ? (
        <div className="article-grid">
          {data.articles.map((a) => (
            <article className="panel detail-panel" key={a.id}>
              <div className="article-meta">
                <BookOpen size={15} />
                {a.category}
              </div>
              <h2>{a.title}</h2>
              <RichText value={a.body} />
              {editable(data, sample) && (
                <details>
                  <summary>Chỉnh sửa bài viết</summary>
                  <ActionForm op="article" tree={data.family.id}>
                    <input type="hidden" name="id" value={a.id} />
                    <label>
                      Tiêu đề
                      <input name="title" defaultValue={a.title} required />
                    </label>
                    <label>
                      Chủ đề
                      <input
                        name="category"
                        defaultValue={a.category}
                        required
                      />
                    </label>
                    <RichEditor initial={a.body} />
                  </ActionForm>
                </details>
              )}
            </article>
          ))}
        </div>
      ) : (
        <section className="panel">
          <Empty>Chưa có bài phả ký.</Empty>
        </section>
      )}
      {editable(data, sample) && (
        <section className="panel detail-panel">
          <h2>Viết phả ký</h2>
          <ActionForm
            op="article"
            tree={data.family.id}
            label="Đăng bài viết"
            dirtyCheck
          >
            <label>
              Tiêu đề
              <input name="title" required maxLength={150} />
            </label>
            <label>
              Chủ đề
              <input
                name="category"
                required
                maxLength={150}
                placeholder="Nguồn gốc dòng họ"
              />
            </label>
            <RichEditor />
          </ActionForm>
        </section>
      )}
    </>
  );
}
export function MediaPage({
  data,
  sample,
  documents,
  query,
}: {
  data: Dataset;
  sample: boolean;
  documents: boolean;
  query: Query;
}) {
  const files = data.media.filter(
    (m) => !m.deleted_at && (m.mime_type === "application/pdf") === documents,
  );
  const writable = editable(data, sample);
  const label = documents ? "Tải tài liệu lên" : "Tải ảnh lên";
  const Icon = documents ? FileText : ImageIcon;
  return (
    <>
      <PageTitle
        title={documents ? "Kho tài liệu" : "Thư viện ảnh"}
        description={
          documents
            ? "Lưu bản scan và tài liệu PDF của dòng họ."
            : "Lưu ảnh gia đình theo album."
        }
      >
        {writable && (
          <Link
            href={(documents ? "/documents" : "/gallery") + "?new=1#upload"}
            className="button primary"
          >
            <Plus size={17} />
            {label}
          </Link>
        )}
      </PageTitle>
      {files.length ? (
        <div className="card-grid">
          {files.map((m) => (
            <article className="panel detail-panel media-card" key={m.id}>
              {/* Signed private URL. */}
              {!documents && m.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={m.description ?? m.name} />
              ) : (
                <span className="stat-icon green">
                  <Icon size={21} />
                </span>
              )}
              <h2>{m.name}</h2>
              <p>
                {[
                  m.album,
                  m.taken_on ? dateLabel(m.taken_on) : null,
                  m.attribution,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {m.description && <p>{m.description}</p>}
              <div className="button-row">
                {m.url && (
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="button secondary"
                  >
                    Mở tệp
                  </a>
                )}
                {writable && (
                  <ActionForm
                    tree={data.family.id}
                    op="deleteMedia"
                    label="Đưa vào thùng rác"
                    confirm="Chuyển tệp này vào thùng rác?"
                  >
                    <input type="hidden" name="id" value={m.id} />
                  </ActionForm>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="panel">
          <Empty>
            <Icon size={26} />
            <span>
              {documents
                ? "Chưa có tài liệu PDF."
                : "Chưa có ảnh trong thư viện."}
            </span>
          </Empty>
        </section>
      )}
      {writable && query.new && (
        <section id="upload" className="panel detail-panel">
          <h2>{label}</h2>
          <ActionForm op="media" tree={data.family.id} label={label}>
            <input
              type="hidden"
              name="format"
              value={documents ? "document" : "image"}
            />
            <div className="form-grid">
              <label>
                Tệp (tối đa 4 MB)
                <input
                  type="file"
                  name="file"
                  accept={
                    documents
                      ? "application/pdf"
                      : "image/jpeg,image/png,image/webp"
                  }
                  required
                />
              </label>
              <label>
                Tên hiển thị
                <input name="name" maxLength={150} />
              </label>
              <label>
                Album
                <input name="album" />
              </label>
              <label>
                Ngày ghi nhận
                <input type="date" name="taken_on" />
              </label>
              <label>
                Nguồn hoặc tác giả
                <input name="attribution" />
              </label>
              <PersonSelect
                people={data.people.filter((p) => !p.deleted_at)}
                name="member_id"
                title="Thành viên liên quan"
                required={false}
              />
            </div>
            <label>
              Mô tả
              <textarea name="description" />
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}
const entityNames: Record<string, string> = {
  members: "Thành viên",
  family_branches: "Chi họ",
  family_events: "Sự kiện",
  family_articles: "Phả ký",
  media: "Tệp",
  family_unions: "Gia đình",
  parent_child_relationships: "Quan hệ cha mẹ – con",
  family_tree_users: "Quyền truy cập",
};
export function ActivityPage({
  data,
  sample,
}: {
  data: Dataset;
  sample: boolean;
}) {
  return (
    <>
      <PageTitle
        title="Lịch sử chỉnh sửa"
        description="Theo dõi thời điểm, tài khoản và dữ liệu thay đổi."
      />
      <section className="panel detail-panel">
        {data.audits.length ? (
          data.audits.slice(0, 150).map((a) => (
            <details key={a.id}>
              <summary>
                {dateLabel(a.created_at)} · {auditOperations[a.operation]} ·{" "}
                {entityNames[a.entity] ?? a.entity}
              </summary>
              <p>Tài khoản: {a.actor_id ?? "Hệ thống"}</p>
              {editable(data, sample) &&
                a.entity === "members" &&
                a.operation === "UPDATE" && (
                  <ActionForm
                    op="restoreRevision"
                    tree={data.family.id}
                    label="Khôi phục thông tin chung"
                    confirm="Khôi phục thông tin trước lần chỉnh sửa này?"
                  >
                    <input type="hidden" name="id" value={a.id} />
                  </ActionForm>
                )}
              <div className="form-grid">
                <div>
                  Trước khi chỉnh sửa
                  <pre>{JSON.stringify(a.before_value, null, 2)}</pre>
                </div>
                <div>
                  Sau khi chỉnh sửa
                  <pre>{JSON.stringify(a.after_value, null, 2)}</pre>
                </div>
              </div>
            </details>
          ))
        ) : (
          <Empty>Chưa có hoạt động được phép xem.</Empty>
        )}
      </section>
    </>
  );
}
export function Trash({ data, sample }: { data: Dataset; sample: boolean }) {
  const deleted = data.people.filter((p) => p.deleted_at);
  const media = data.media.filter((m) => m.deleted_at);
  return (
    <>
      <PageTitle
        title="Thùng rác"
        description="Khôi phục hồ sơ hoặc tệp đã xóa."
      />
      <section className="panel detail-panel">
        {!deleted.length && !media.length && (
          <Empty>Thùng rác đang trống.</Empty>
        )}
        {deleted.map((p) => (
          <div className="inline-item" key={p.id}>
            <PersonLink person={p} detail={dateLabel(p.deleted_at!)} />
            {editable(data, sample) && (
              <ActionForm
                op="restorePerson"
                tree={data.family.id}
                label="Khôi phục"
                confirm="Khôi phục hồ sơ này?"
              >
                <input type="hidden" name="id" value={p.id} />
              </ActionForm>
            )}
          </div>
        ))}
        {media.map((m) => (
          <div className="inline-item" key={m.id}>
            <span>{m.name}</span>
            {editable(data, sample) && (
              <ActionForm
                op="restoreMedia"
                tree={data.family.id}
                label="Khôi phục"
                confirm="Khôi phục tệp này?"
              >
                <input type="hidden" name="id" value={m.id} />
              </ActionForm>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
export function SettingsPage({
  data,
  sample,
  query,
  restrictedFamilies,
}: {
  data: Dataset | null;
  restrictedFamilies: boolean;
  sample: boolean;
  query: Query;
}) {
  const admin = data && ["admin", "owner"].includes(data.role) && !sample;
  return (
    <>
      <PageTitle
        title="Cài đặt gia phả"
        description="Thông tin gia phả, quyền truy cập và quy tắc lịch âm."
      />
      {!sample && (!data || query.new) && (
        <JoinFamilyPanel title="Tham gia gia phả có sẵn" />
      )}
      {!restrictedFamilies && !sample && (!data || query.new) && (
        <section className="panel detail-panel">
          <h2>Tạo gia phả riêng tư</h2>
          <ActionForm op="createTree" label="Tạo gia phả">
            <label>
              Tên gia phả
              <input name="name" required maxLength={150} />
            </label>
          </ActionForm>
        </section>
      )}
      {data && (
        <section className="panel detail-panel">
          <h2>{data.family.name}</h2>
          <p>Vai trò hiện tại: {roleNames[data.role]}</p>
          <div className="button-row">
            <Link className="button secondary" href="/settings/backup">
              Sao lưu và khôi phục
            </Link>
            {admin && (
              <Link className="button secondary" href="/settings/users">
                Người dùng và phân quyền
              </Link>
            )}
            {!restrictedFamilies && !sample && (
              <Link className="button secondary" href="/settings?new=1">
                Tạo gia phả khác
              </Link>
            )}
          </div>
        </section>
      )}
      {data && admin && (
        <section className="panel detail-panel">
          <h2>Thông tin và lịch dòng họ</h2>
          <ActionForm op="treeSettings" tree={data.family.id}>
            <div className="form-grid">
              <label>
                Tên gia phả
                <input
                  name="name"
                  defaultValue={data.family.name}
                  required
                  maxLength={150}
                />
              </label>
              <PersonSelect
                people={data.people.filter((p) => !p.deleted_at)}
                name="root_member_id"
                title="Thủy tổ dùng để tính thế hệ"
                initial={data.family.root_member_id ?? ""}
                required={false}
              />
              <label>
                Ngày giỗ thuộc tháng nhuận
                <select
                  name="leap_policy"
                  defaultValue={String(
                    data.family.settings.leap_policy ?? "skip",
                  )}
                >
                  <option value="skip">Chỉ nhắc vào đúng tháng nhuận</option>
                  <option value="regular">
                    Dùng tháng thường nếu năm đó thiếu tháng nhuận
                  </option>
                </select>
              </label>
              <label>
                Ngày 30 khi tháng chỉ có 29 ngày
                <select
                  name="short_month"
                  defaultValue={String(
                    data.family.settings.short_month ?? "skip",
                  )}
                >
                  <option value="skip">Bỏ lần nhắc</option>
                  <option value="last">Nhắc vào ngày 29</option>
                </select>
              </label>
            </div>
            <label>
              Mô tả
              <textarea
                name="description"
                defaultValue={data.family.description ?? ""}
              />
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}
export type Account = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: string;
  status: string;
  joined_at: string;
};
type ShareLink = {
  id: string;
  role: string;
  expires_at: string | null;
  use_count: number;
  created_at: string;
};
type PendingInvite = {
  id: string;
  email: string;
  role: string;
  expires_at: string;
};
export function UsersPage({
  data,
  users,
  links,
  invites,
  sample,
}: {
  data: Dataset;
  users: Account[];
  links: ShareLink[];
  invites: PendingInvite[];
  sample: boolean;
}) {
  const admin = !sample && ["owner", "admin"].includes(data.role);
  return (
    <>
      <PageTitle
        title="Người dùng và phân quyền"
        description="Mời người thân và quản lý quyền với gia phả đang mở."
      />
      {!admin ? (
        <section className="panel">
          <Empty>Bạn không có quyền quản lý người dùng.</Empty>
        </section>
      ) : (
        <>
          <section className="panel detail-panel">
            <h2>Chia sẻ cho người thân</h2>
            <p className="muted">
              Tạo một liên kết rồi gửi vào nhóm Zalo hoặc Messenger của gia
              đình. Ai mở liên kết chỉ cần tạo tài khoản rồi đăng nhập là vào
              thẳng gia phả này, không phải tạo gia phả mới.
            </p>
            <ActionForm
              op="shareLink"
              tree={data.family.id}
              label="Tạo liên kết chia sẻ"
            >
              <div className="form-grid">
                <label>
                  Quyền của người nhận
                  <select name="role" defaultValue="viewer">
                    <option value="viewer">Người xem</option>
                    <option value="editor">Biên tập viên</option>
                  </select>
                </label>
                <label>
                  Hiệu lực
                  <select name="days" defaultValue="30">
                    <option value="7">7 ngày</option>
                    <option value="30">30 ngày</option>
                    <option value="90">90 ngày</option>
                    <option value="365">1 năm</option>
                    <option value="">Đến khi thu hồi</option>
                  </select>
                </label>
              </div>
            </ActionForm>
            {links.length > 0 && (
              <>
                <h3>Liên kết đang hoạt động</h3>
                <div className="share-list">
                  {links.map((link) => (
                    <div className="share-row" key={link.id}>
                      <div>
                        <strong>{roleNames[link.role]}</strong>
                        <small className="muted">
                          Tạo {dateLabel(link.created_at)} ·{" "}
                          {link.expires_at
                            ? "hết hạn " + dateLabel(link.expires_at)
                            : "không hết hạn"}{" "}
                          · {link.use_count} người đã tham gia
                        </small>
                      </div>
                      <ActionForm
                        op="revokeShareLink"
                        tree={data.family.id}
                        label="Thu hồi"
                        confirm="Thu hồi liên kết này? Người đã tham gia vẫn giữ quyền, nhưng không ai vào thêm được bằng liên kết này."
                      >
                        <input type="hidden" name="id" value={link.id} />
                      </ActionForm>
                    </div>
                  ))}
                </div>
                <p className="muted">
                  Vì lý do bảo mật, liên kết chỉ hiện một lần khi tạo. Nếu làm
                  mất, hãy tạo liên kết mới và thu hồi liên kết cũ.
                </p>
              </>
            )}
          </section>
          <section className="panel detail-panel">
            <h2>Mời theo email</h2>
            <p className="muted">
              Dành cho một người cụ thể: chỉ tài khoản dùng đúng email này mới
              nhận được lời mời. Gửi liên kết tạo ra cho người đó.
            </p>
            <ActionForm
              op="invite"
              tree={data.family.id}
              label="Tạo lời mời"
            >
              <div className="form-grid">
                <label>
                  Email được mời
                  <input name="email" type="email" required />
                </label>
                <label>
                  Vai trò
                  <select name="role">
                    <option value="viewer">Người xem</option>
                    <option value="editor">Biên tập viên</option>
                    {data.role === "owner" && (
                      <option value="admin">Quản trị viên</option>
                    )}
                  </select>
                </label>
              </div>
            </ActionForm>
            {invites.length > 0 && (
              <>
                <h3>Lời mời đang chờ</h3>
                <div className="share-list">
                  {invites.map((invite) => (
                    <div className="share-row" key={invite.id}>
                      <div>
                        <strong>{invite.email}</strong>
                        <small className="muted">
                          {roleNames[invite.role]} · hết hạn{" "}
                          {dateLabel(invite.expires_at)}
                        </small>
                      </div>
                      <ActionForm
                        op="revokeInvite"
                        tree={data.family.id}
                        label="Hủy lời mời"
                        confirm={"Hủy lời mời gửi tới " + invite.email + "?"}
                      >
                        <input type="hidden" name="id" value={invite.id} />
                      </ActionForm>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
          <section className="panel detail-panel">
            <h2>Tài khoản có quyền truy cập ({users.length})</h2>
            {users.map((u) => (
              <details key={u.user_id}>
                <summary>
                  {u.full_name || u.email || u.user_id} ·{" "}
                  {roleNames[u.role]}
                  {u.status !== "active" && " · Đã tạm ngưng"}
                </summary>
                <p className="muted">
                  {u.email} · tham gia {dateLabel(u.joined_at)}
                </p>

                {u.role !== "owner" &&
                  (data.role === "owner" || u.role !== "admin") && (
                    <ActionForm op="role" tree={data.family.id}>
                      <input type="hidden" name="id" value={u.user_id} />
                      <div className="form-grid">
                        <label>
                          Vai trò
                          <select name="role" defaultValue={u.role}>
                            <option value="viewer">Người xem</option>
                            <option value="editor">Biên tập viên</option>
                            {data.role === "owner" && (
                              <option value="admin">Quản trị viên</option>
                            )}
                          </select>
                        </label>
                        <label>
                          Trạng thái
                          <select name="status" defaultValue={u.status}>
                            <option value="active">Hoạt động</option>
                            <option value="suspended">Tạm ngưng</option>
                          </select>
                        </label>
                      </div>
                    </ActionForm>
                  )}
                {data.role === "owner" &&
                  u.role !== "owner" &&
                  u.status === "active" && (
                    <ActionForm
                      op="transfer"
                      tree={data.family.id}
                      label="Chuyển quyền sở hữu"
                      confirm="Chuyển quyền sở hữu cho tài khoản này? Vai trò của bạn sẽ thành quản trị viên."
                    >
                      <input type="hidden" name="id" value={u.user_id} />
                    </ActionForm>
                  )}
              </details>
            ))}
          </section>
        </>
      )}
    </>
  );
}
