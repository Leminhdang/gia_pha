"use client";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  DatabaseBackup,
  FolderOpen,
  GitBranch,
  Image,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Moon,
  Network,
  Search,
  Settings,
  Sun,
  TreeDeciduous,
  Trash2,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { selectTree, signOut, leaveDemo } from "@/server/actions";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";
const groups: { label: string; links: [string, string, LucideIcon][] }[] = [
  {
    label: "GIA PHẢ",
    links: [
      ["/dashboard", "Tổng quan", LayoutDashboard],
      ["/tree", "Cây gia phả", Network],
      ["/members", "Thành viên", UsersRound],
      ["/branches", "Chi họ", GitBranch],
      ["/relationships", "Tra cứu họ hàng", Search],
    ],
  },
  {
    label: "LƯU GIỮ",
    links: [
      ["/calendar", "Lịch dòng họ", CalendarDays],
      ["/history", "Phả ký dòng họ", BookOpen],
      ["/gallery", "Thư viện ảnh", Image],
      ["/documents", "Kho tài liệu", FolderOpen],
    ],
  },
  {
    label: "QUẢN LÝ",
    links: [
      ["/activity", "Lịch sử chỉnh sửa", Activity],
      ["/trash", "Thùng rác", Trash2],
      ["/settings", "Cài đặt", Settings],
      ["/settings/backup", "Sao lưu & khôi phục", DatabaseBackup],
    ],
  },
];

function TreeSwitchMenu({
  trees,
  active,
  canCreate,
}: {
  trees: { id: string; name: string }[];
  active?: { id: string; name: string };
  canCreate: boolean;
}) {
  const status = useFormStatus();
  const nextTree = status.pending
    ? trees.find((tree) => tree.id === status.data?.get("tree"))
    : undefined;

  return (
    <details className="tree-switch" aria-busy={status.pending}>
      <summary>
        <span className="tree-symbol">
          {status.pending ? (
            <LoaderCircle className="spin" size={17} aria-hidden />
          ) : (
            <TreeDeciduous size={17} />
          )}
        </span>
        <span>
          <small role="status">
            {status.pending ? "Đang chuyển gia phả…" : "GIA PHẢ ĐANG MỞ"}
          </small>
          <strong>{nextTree?.name ?? active?.name ?? "Chọn gia phả"}</strong>
        </span>
        <ChevronsUpDown size={15} />
      </summary>
      <div className="switch-pop">
        {trees.map((tree) => (
          <button
            key={tree.id}
            type="submit"
            name="tree"
            value={tree.id}
            disabled={status.pending}
          >
            {nextTree?.id === tree.id && (
              <LoaderCircle className="spin" size={15} aria-hidden />
            )}
            {tree.name}
          </button>
        ))}
        {canCreate && !status.pending && (
          <Link href="/settings?new=1">Tham gia hoặc tạo gia phả</Link>
        )}
      </div>
    </details>
  );
}

export function Shell({
  children,
  trees,
  restrictedFamilies,
  active,
  sample,
  email,
  reminderCount,
}: {
  children: React.ReactNode;
  trees: { id: string; name: string }[];
  restrictedFamilies: boolean;
  active?: { id: string; name: string };
  sample: boolean;
  email: string | null;
  reminderCount: number;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [dark, setDark] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const title =
    groups
      .flatMap((group) => group.links)
      .find(([href]) => href === path)?.[1] ??
    (path.startsWith("/members") ? "Thành viên" : "Cài đặt");
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem("cn-theme") ?? "light";
  }, []);
  useEffect(() => {
    if (sample || !active || !supabaseUrl || !supabaseKey) return;
    const db = createBrowserClient(supabaseUrl, supabaseKey);
    let timer: ReturnType<typeof setTimeout>;
    const channel = db.channel("family:" + active.id);
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "tree_changes",
        filter: "family_tree_id=eq." + active.id,
      },
      () => {
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 350);
      },
    );
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [sample, active, router]);
  function toggleTheme() {
    const next = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("cn-theme", next ? "dark" : "light");
    setDark(next);
  }
  return (
    <div
      className={`app-shell ${collapsed ? "collapsed" : ""} ${drawer ? "drawer-open" : ""}`}
    >
      {drawer && (
        <button
          className="mobile-overlay"
          aria-label="Đóng điều hướng"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className="sidebar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">
            <TreeDeciduous size={25} />
          </span>
          <div>
            Cội Nguồn<small>GIA PHẢ ĐIỆN TỬ</small>
          </div>
        </Link>
        {restrictedFamilies && trees.length <= 1 ? (
          active && (
            <Link
              href="/tree"
              className="tree-switch fixed-family"
              title={active.name}
            >
              <span className="tree-symbol">
                <TreeDeciduous size={17} />
              </span>
              <span>
                <small>GIA PHẢ</small>
                <strong>{active.name}</strong>
              </span>
            </Link>
          )
        ) : (
          <form key={active?.id} action={selectTree}>
            <TreeSwitchMenu
              trees={trees}
              active={active}
              canCreate={!restrictedFamilies && !sample}
            />
          </form>
        )}
        <nav aria-label="Điều hướng chính">
          {groups.map((group) => (
            <section key={group.label}>
              <h2>{group.label}</h2>
              {group.links.map(([href, label, Icon]) => (
                <Link
                  key={href}
                  prefetch={false}
                  href={href}
                  title={label}
                  aria-current={
                    path === href ||
                    (href === "/members" && path.startsWith("/members/"))
                      ? "page"
                      : undefined
                  }
                  onClick={() => setDrawer(false)}
                >
                  <Icon size={18} strokeWidth={1.75} />
                  <span>{label}</span>
                </Link>
              ))}
            </section>
          ))}
        </nav>
        <div className="side-bottom">
          <button
            aria-label="Thu gọn thanh bên"
            className="collapse-control"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={18} />
            <span>{collapsed ? "Mở rộng" : "Thu gọn"}</span>
          </button>
          <button
            aria-label="Đóng điều hướng"
            className="mobile-close"
            onClick={() => setDrawer(false)}
          >
            <X size={20} />
          </button>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Mở điều hướng"
              onClick={() => setDrawer(true)}
            >
              <Menu size={21} />
            </button>
            <span>Không gian gia phả</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <div className="top-actions">
            <form className="search-global" action="/members">
              <Search size={17} />
              <input
                aria-label="Tìm kiếm thành viên"
                name="q"
                placeholder="Tìm kiếm thành viên…"
              />
            </form>
            <button
              className="icon-button"
              aria-label="Chuyển giao diện sáng tối"
              onClick={toggleTheme}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <Link
              href="/calendar"
              className="icon-button bell"
              aria-label="Nhắc lịch dòng họ"
            >
              <Bell size={19} />
              {reminderCount > 0 && <i />}
            </Link>
            <details className="profile-menu">
              <summary aria-label="Tài khoản">
                <span className="account-avatar">
                  {sample ? "CN" : (email?.slice(0, 2).toUpperCase() ?? "CN")}
                </span>
                <ChevronDown size={14} />
              </summary>
              <div className="switch-pop">
                <small>{sample ? "Khách xem mẫu" : email}</small>
                <form action={sample ? leaveDemo : signOut}>
                  <button>
                    <LogOut size={15} />
                    {sample ? "Đăng nhập" : "Đăng xuất"}
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main className="main-content" id="content">
          {children}
        </main>
      </div>
    </div>
  );
}
