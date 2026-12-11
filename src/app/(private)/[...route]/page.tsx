import { restrictedFamilies } from "@/server/family-config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, TreeDeciduous } from "lucide-react";
import { context, dataset, personContact } from "@/server/data";
import { database } from "@/lib/supabase/server";
import { Dashboard } from "@/components/dashboard";
import { FamilyGraph } from "@/components/tree";
import { Empty, PageTitle } from "@/components/common";
import { MemberList, PersonProfile, type Query } from "@/components/members";
import { PersonForm } from "@/components/person-form";
import {
  ActivityPage,
  Branches,
  Calendar,
  History,
  MediaPage,
  Relationships,
  SettingsPage,
  Trash,
  UsersPage,
  editable,
  type Account,
} from "@/components/sections";
import { BackupPage } from "@/components/backup";
import { ActionForm } from "@/components/forms";
import { JoinFamilyPanel } from "@/components/join-family";
import { z } from "zod";

const routes = new Set([
  "dashboard",
  "tree",
  "members",
  "members/new",
  "branches",
  "relationships",
  "calendar",
  "history",
  "gallery",
  "documents",
  "activity",
  "trash",
  "settings",
  "settings/users",
  "settings/backup",
]);
export default async function PrivatePage({
  params,
  searchParams,
}: {
  params: Promise<{ route?: string[] }>;
  searchParams: Promise<Query>;
}) {
  const [{ route = [] }, query] = await Promise.all([params, searchParams]);
  const path = route.join("/");
  const memberRoute =
    route[0] === "members" &&
    (route.length === 2 || (route.length === 3 && route[2] === "edit"));
  if (!routes.has(path) && !memberRoute) notFound();
  const [ctx, data] = await Promise.all([context(), dataset()]);
  const sample = ctx.sample;
  if (restrictedFamilies && !data)
    return (
      <>
        <PageTitle
          title="Bạn chưa có quyền xem gia phả"
          description="Tài khoản của bạn chưa được thêm vào gia phả nào."
        />
        <JoinFamilyPanel title="Nhận lời mời vào gia phả" />
      </>
    );
  if (path === "settings")
    return (
      <SettingsPage
        data={data}
        sample={sample}
        query={query}
        restrictedFamilies={Boolean(restrictedFamilies)}
      />
    );
  if (!data)
    return (
      <>
        <PageTitle
          title="Chào mừng bạn"
          description="Tài khoản của bạn chưa thuộc gia phả nào."
        />
        <JoinFamilyPanel />
        <section className="panel detail-panel first-tree">
          <span className="stat-icon green">
            <TreeDeciduous size={24} />
          </span>
          <h2>Hoặc lập gia phả mới</h2>
          <p>
            Chỉ tạo khi bạn muốn bắt đầu một gia phả riêng. Để xem gia phả dòng
            họ đã có, hãy dùng liên kết mời ở trên.
          </p>
          <ActionForm op="createTree" label="Tạo gia phả">
            <label>
              Tên gia phả
              <input name="name" maxLength={150} required />
            </label>
          </ActionForm>
        </section>
      </>
    );
  switch (path) {
    case "dashboard":
      return <Dashboard data={data} sample={sample} />;
    case "tree":
      return (
        <>
          <PageTitle
            title="Cây gia phả"
            description="Xem các thế hệ và khám phá mối liên hệ giữa các thành viên."
          >
            {editable(data, sample) && (
              <Link href="/members/new" className="button primary">
                <Plus size={17} /> Thêm thành viên
              </Link>
            )}
          </PageTitle>
          <FamilyGraph
            key={data.family.id}
            data={data}
            focusId={query.focus}
            sample={sample}
          />
        </>
      );
    case "members":
      return <MemberList data={data} query={query} sample={sample} />;
    case "branches":
      return <Branches data={data} sample={sample} />;
    case "relationships":
      return <Relationships data={data} query={query} sample={sample} />;
    case "calendar":
      return <Calendar data={data} query={query} sample={sample} />;
    case "history":
      return <History data={data} sample={sample} />;
    case "gallery":
    case "documents":
      return (
        <MediaPage
          data={data}
          query={query}
          sample={sample}
          documents={path === "documents"}
        />
      );
    case "activity":
      return <ActivityPage data={data} sample={sample} />;
    case "trash":
      return <Trash data={data} sample={sample} />;
    case "settings/backup":
      return <BackupPage data={data} sample={sample} />;
    case "settings/users": {
      const admin = !sample && ["owner", "admin"].includes(data.role);
      if (!admin)
        return (
          <UsersPage
            data={data}
            users={[]}
            links={[]}
            invites={[]}
            sample={sample}
          />
        );
      const db = await database();
      const tree = data.family.id;
      const moment = new Date().toISOString();
      const [users, links, invites] = await Promise.all([
        db.rpc("tree_accounts", { tree }),
        db
          .from("share_links")
          .select("id,role,expires_at,use_count,created_at")
          .eq("family_tree_id", tree)
          .is("revoked_at", null)
          .or(`expires_at.is.null,expires_at.gt."${moment}"`)
          .order("created_at", { ascending: false }),
        db
          .from("invitations")
          .select("id,email,role,expires_at,created_at")
          .eq("family_tree_id", tree)
          .is("accepted_at", null)
          .gt("expires_at", moment)
          .order("created_at", { ascending: false }),
      ]);
      if (users.error || links.error || invites.error)
        throw Error("Không thể tải người dùng.");
      return (
        <UsersPage
          data={data}
          users={users.data as Account[]}
          links={links.data}
          invites={invites.data}
          sample={sample}
        />
      );
    }
  }
  if (memberRoute) {
    const creation = path === "members/new";
    const edit = route[2] === "edit";
    if ((creation || edit) && !editable(data, sample))
      return (
        <section className="panel">
          <Empty>Bạn không có quyền chỉnh sửa hồ sơ.</Empty>
        </section>
      );
    const person = data.people.find((p) => p.id === route[1] && !p.deleted_at);
    if (!creation && !person) notFound();
    const admin = !sample && ["owner", "admin"].includes(data.role);
    const contact =
      admin && person && z.uuid().safeParse(person.id).success
        ? await personContact(data.family.id, person.id)
        : null;
    if (person && !edit)
      return (
        <PersonProfile
          data={data}
          person={person}
          tab={query.tab ?? "overview"}
          sample={sample}
          details={contact}
        />
      );
    const relation = ["parent", "child", "spouse"].includes(
      query.relation ?? "",
    )
      ? query.relation
      : undefined;
    const anchor =
      creation &&
      relation &&
      data.people.some((p) => !p.deleted_at && p.id === query.anchor)
        ? query.anchor
        : undefined;
    const gender = ["male", "female", "unknown"].includes(query.gender ?? "")
      ? query.gender
      : undefined;
    const dates = data.memberEvents.filter((e) => e.member_id === person?.id);
    const memorial = dates.find((e) => e.kind === "memorial");
    return (
      <PersonForm
        tree={data.family.id}
        people={data.people
          .filter((p) => !p.deleted_at)
          .map(({ id, full_name }) => ({ id, full_name }))}
        branches={data.branches}
        person={person}
        contact={contact}
        admin={admin}
        anchor={anchor}
        relation={relation}
        gender={gender}
        memorial={memorial}
        birthLunar={dates.find((e) => e.kind === "birth")}
        deathLunar={dates.find((e) => e.kind === "death")}
      />
    );
  }
  notFound();
}
