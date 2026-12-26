import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  GitBranch,
  HeartPulse,
  ImagePlus,
  Network,
  Plus,
  ShieldCheck,
  TreeDeciduous,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { addDays, dateAt, lunarDate, today, upcoming } from "@/lib/lunar";
import { generations } from "@/lib/genealogy/graph";
import type { Audit, DataFor } from "@/types/domain";
import {
  dateLabel,
  Empty,
  genderNames,
  PersonLink,
  statusNames,
} from "./common";
import { GenerationChart } from "./lazy";

export function Dashboard({
  data,
  audits,
  sample,
}: {
  data: DataFor<"people" | "edges" | "branches" | "events">;
  audits: Audit[];
  sample: boolean;
}) {
  const people = data.people.filter((p) => !p.deleted_at);
  const gen = generations(people, data.edges, data.family.root_member_id);
  const groups = Array.from(
    new Set([...gen.values()].filter((n): n is number => n !== null)),
  ).sort((a, b) => a - b);
  const alive = people.filter((p) => p.living_status === "living").length;
  const stats = [
    {
      label: "Thành viên",
      value: people.length,
      caption: "Hồ sơ trong gia phả",
      icon: UsersRound,
      color: "green",
    },
    {
      label: "Thế hệ",
      value: groups.length,
      caption: "Đời đã xác định",
      icon: Network,
      color: "gold",
    },
    {
      label: "Chi họ",
      value: data.branches.length,
      caption: "Chi họ đã ghi nhận",
      icon: GitBranch,
      color: "brown",
    },
    {
      label: "Đang còn sống",
      value: alive,
      caption: "Thành viên còn sống",
      icon: HeartPulse,
      color: "rose",
    },
  ];
  const now = today();
  const births = people.flatMap((p) =>
    p.birth_date &&
    p.birth_date_precision === "exact" &&
    p.living_status !== "deceased"
      ? [
          {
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
          },
        ]
      : [],
  );
  const events = upcoming([...data.events, ...births], data.family.settings);
  const day = lunarDate(dateAt(now));
  const memorial = events.filter((e) => e.event.kind === "memorial");
  const editors = !sample && data.role !== "viewer";
  const actions = editors
    ? ([
        ["/members/new", "Thêm thành viên", UserRoundPlus],
        ["/tree", "Xem cây gia phả", Network],
        ["/calendar?new=memorial", "Thêm ngày giỗ", CalendarDays],
        ["/gallery?new=1", "Tải ảnh lên", ImagePlus],
        ...(["owner", "admin"].includes(data.role)
          ? [["/settings/users", "Mời người thân", UsersRound] as const]
          : []),
      ] as const)
    : ([
        ["/tree", "Xem cây gia phả", Network],
        ["/members", "Tìm thành viên", UsersRound],
        ["/calendar", "Xem lịch dòng họ", CalendarDays],
        ["/history", "Đọc phả ký", BookOpen],
      ] as const);
  return (
    <>
      <div className="dashboard-heading">
        <div>
          <h1>Tổng quan gia phả</h1>
          <p>Theo dõi thành viên, các thế hệ và lịch dòng họ.</p>
        </div>
        <span className="date-chip">
          <CalendarDays size={16} />
          {new Intl.DateTimeFormat("vi-VN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            weekday: "long",
            timeZone: "Asia/Ho_Chi_Minh",
          }).format(dateAt(now))}
        </span>
      </div>
      <section className="heritage-hero">
        <div className="hero-copy">
          <div className="hero-overline">
            <span /> {sample ? "GIA PHẢ MẪU" : "GIA PHẢ RIÊNG TƯ"}
          </div>
          <h2>{data.family.name}</h2>
          <p>
            {sample
              ? "Dữ liệu hư cấu minh họa các thế hệ của một dòng họ tại Nam Định."
              : data.family.description ||
                "Hồ sơ, lịch dòng họ và ký ức qua các thế hệ."}
          </p>
          <div className="hero-buttons">
            <Link className="button hero-primary" href="/tree">
              <Network size={17} /> Xem cây gia phả <ArrowRight size={16} />
            </Link>
            {editors ? (
              <Link className="button hero-secondary" href="/members/new">
                <Plus size={17} /> Thêm thành viên
              </Link>
            ) : (
              <Link className="button hero-secondary" href="/members">
                <UsersRound size={17} /> Xem thành viên
              </Link>
            )}
          </div>
        </div>
        <div className="hero-caption">
          <TreeDeciduous size={15} /> Cội Nguồn
        </div>
      </section>
      <div className="stat-grid">
        {stats.map(({ label, value, caption, icon: Icon, color }) => (
          <section className="panel stat" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <span className={"stat-icon " + color}>
                <Icon size={19} strokeWidth={1.8} />
              </span>
            </div>
            <strong>{value.toLocaleString("vi-VN")}</strong>
            <small>{caption}</small>
          </section>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="section-top">
            <div>
              <h2>Thành viên theo thế hệ</h2>
              <p>Số hồ sơ theo từng đời đã xác định</p>
            </div>
            <Link
              className="icon-button"
              href="/tree"
              aria-label="Xem cây gia phả"
            >
              <ArrowUpRight size={18} />
            </Link>
          </div>
          {groups.length ? (
            <GenerationChart
              items={groups.map((n) => ({
                name: "Đời " + n,
                count: [...gen.values()].filter((value) => value === n).length,
              }))}
            />
          ) : (
            <Empty>Chưa xác định thế hệ.</Empty>
          )}
        </section>
        <section className="panel calendar-preview">
          <div className="section-top">
            <div>
              <h2>Sự kiện sắp tới</h2>
              <p>
                Hôm nay {day.day}/{day.month} âm lịch
                {day.leap ? " (nhuận)" : ""}
              </p>
            </div>
            <Link
              className="icon-button"
              href="/calendar"
              aria-label="Mở lịch dòng họ"
            >
              <ArrowUpRight size={18} />
            </Link>
          </div>
          {events.length ? (
            <div className="events-list">
              {events.slice(0, 4).map(({ date, event }) => (
                <Link
                  href="/calendar"
                  key={date + event.id}
                  className="event-row"
                >
                  <span className="date-tile">
                    <strong>{date.slice(8)}</strong>
                    <small>THG {Number(date.slice(5, 7))}</small>
                  </span>
                  <span>
                    <strong>{event.title}</strong>
                    <small>
                      {event.lunar_day
                        ? dateLabel(date) +
                          " · " +
                          event.lunar_day +
                          "/" +
                          event.lunar_month +
                          " âm lịch"
                        : dateLabel(date)}
                    </small>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <Empty>Chưa có sự kiện trong 30 ngày tới.</Empty>
          )}
          <div className="calendar-footer">
            <span>
              {memorial.filter((m) => m.date <= addDays(now, 7)).length} ngày
              giỗ trong 7 ngày
            </span>
            <span>{memorial.length} trong 30 ngày</span>
          </div>
        </section>
      </div>
      <div className="dashboard-grid lower-grid">
        <section className="panel">
          <div className="section-top">
            <div>
              <h2>Hồ sơ cập nhật gần đây</h2>
            </div>
            <Link href="/members" className="text-link">
              Tất cả <ArrowRight size={15} />
            </Link>
          </div>
          {people.length ? (
            people
              .slice()
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
              .slice(0, 4)
              .map((p) => (
                <PersonLink
                  key={p.id}
                  person={p}
                  detail={
                    gen.get(p.id)
                      ? "Đời " + gen.get(p.id)
                      : statusNames[p.living_status]
                  }
                />
              ))
          ) : (
            <Empty>Chưa có thành viên.</Empty>
          )}
        </section>
        <section className="panel">
          <div className="section-top">
            <h2>Thao tác nhanh</h2>
          </div>
          <div className="quick-links">
            {actions.map(([href, label, Icon]) => (
              <Link href={href} key={href}>
                <Icon size={17} />
                {label}
                <ArrowDownRight size={14} />
              </Link>
            ))}
          </div>
        </section>
      </div>
      <div className="dashboard-grid lower-grid">
        <section className="panel">
          <div className="section-top">
            <h2>Thống kê hồ sơ</h2>
          </div>
          <dl className="summary-dl">
            {Object.entries(statusNames).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{people.filter((p) => p.living_status === key).length}</dd>
              </div>
            ))}
            {Object.entries(genderNames).map(([key, label]) => (
              <div key={key}>
                <dt>Giới tính · {label}</dt>
                <dd>{people.filter((p) => p.gender === key).length}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel">
          <div className="section-top">
            <h2>Thành viên theo chi họ</h2>
          </div>
          <dl className="summary-dl">
            {data.branches.map((branch) => (
              <div key={branch.id}>
                <dt>{branch.name}</dt>
                <dd>
                  {people.filter((p) => p.branch_id === branch.id).length}
                </dd>
              </div>
            ))}
          </dl>
          {!data.branches.length && <Empty>Chưa có chi họ.</Empty>}
        </section>
      </div>
      {!sample && data.role !== "viewer" && (
        <section className="panel lower-grid">
          <div className="section-top">
            <h2>Hoạt động gần đây</h2>
            <Link href="/activity" className="text-link">
              <ShieldCheck size={16} /> Xem lịch sử
            </Link>
          </div>
          {audits.length ? (
            <ul>
              {audits.map((a) => (
                <li key={a.id}>
                  {
                    {
                      INSERT: "Đã thêm",
                      UPDATE: "Đã cập nhật",
                      DELETE: "Đã xóa",
                    }[a.operation]
                  }{" "}
                  · {dateLabel(a.created_at)}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Chưa có hoạt động.</Empty>
          )}
        </section>
      )}
    </>
  );
}
