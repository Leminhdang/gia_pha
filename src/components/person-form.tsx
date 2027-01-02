"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { normalizeName } from "@/lib/genealogy/graph";
import type { Branch, Person } from "@/types/domain";
import { ActionForm } from "./forms";
import { genderNames, PageTitle, statusNames } from "./common";

type LunarFields = {
  lunar_day: number | null;
  lunar_month: number | null;
  lunar_year: number | null;
  lunar_leap: boolean;
};
type Props = {
  tree: string;
  branches: Branch[];
  people: Pick<Person, "id" | "full_name">[];
  person?: Person;
  contact?: Record<string, string> | null;
  admin: boolean;
  anchor?: string;
  relation?: string;
  gender?: string;
  memorial?: LunarFields;
  birthLunar?: LunarFields;
  deathLunar?: LunarFields;
  onSavedInTree?: () => void;
};
const inputFields = [
  ["saint_name", "Tên thánh"],
  ["nickname", "Tên thường gọi"],
  ["alternate_name", "Tên khác hoặc tên húy"],
  ["birthplace", "Nơi sinh"],
  ["hometown", "Quê quán"],
  ["occupation", "Nghề nghiệp"],
  ["burial_place", "Nơi an táng"],
  ["source_note", "Nguồn thông tin"],
] as const;
const precisions = [
  ["unknown", "Chưa rõ"],
  ["exact", "Ngày chính xác"],
  ["month", "Tháng và năm"],
  ["year", "Chỉ có năm"],
  ["approximate", "Ước chừng"],
];
function DateFields({
  prefix,
  title,
  person,
  onYear,
}: {
  prefix: "birth" | "death";
  title: string;
  person?: Person;
  onYear: (year: number | null) => void;
}) {
  const [precision, setPrecision] = useState(
    person?.[`${prefix}_date_precision`] ?? "unknown",
  );
  const date = person?.[`${prefix}_date`] ?? "";
  return (
    <div className="date-fields">
      <label>
        {title} · độ chính xác
        <select
          name={prefix + "_date_precision"}
          value={precision}
          onChange={(e) => {
            setPrecision(e.target.value);
            onYear(null);
          }}
        >
          {precisions.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {(precision === "exact" || precision === "approximate") && (
        <label>
          {title}
          <input
            type="date"
            name={prefix + "_date"}
            defaultValue={date}
            required={precision === "exact"}
            onChange={(e) =>
              onYear(e.target.value ? Number(e.target.value.slice(0, 4)) : null)
            }
          />
        </label>
      )}
      {precision === "month" && (
        <label>
          {title}
          <input
            type="month"
            name={prefix + "_month"}
            defaultValue={date.slice(0, 7)}
            required
            onChange={(e) =>
              onYear(e.target.value ? Number(e.target.value.slice(0, 4)) : null)
            }
          />
        </label>
      )}
      {(precision === "year" || precision === "approximate") && (
        <label>
          {title} · năm
          <input
            type="number"
            name={prefix + "_year"}
            min={1}
            max={9999}
            required={precision === "year"}
            defaultValue={person?.[`${prefix}_year`] ?? ""}
            onChange={(e) =>
              onYear(e.target.value ? Number(e.target.value) : null)
            }
          />
        </label>
      )}
    </div>
  );
}
export function PersonForm({
  tree,
  branches,
  people,
  person,
  contact,
  admin,
  anchor,
  relation,
  gender,
  memorial,
  birthLunar,
  deathLunar,
  onSavedInTree,
}: Props) {
  const [name, setName] = useState(person?.full_name ?? "");
  const { register } = useForm<{ full_name: string }>({
    defaultValues: { full_name: person?.full_name ?? "" },
  });
  const [birth, setBirth] = useState(person?.birth_year ?? null);
  const [death, setDeath] = useState(person?.death_year ?? null);
  const candidates = useMemo(
    () =>
      name.trim().length < 4
        ? []
        : people
            .filter(
              (p) =>
                p.id !== person?.id &&
                normalizeName(p.full_name) === normalizeName(name),
            )
            .slice(0, 4),
    [people, person?.id, name],
  );
  return (
    <>
      {!onSavedInTree && (
        <PageTitle
          title={person ? "Chỉnh sửa hồ sơ" : "Thêm thành viên"}
          description={
            anchor
              ? "Hồ sơ sẽ được liên kết với thành viên đã chọn sau khi lưu."
              : "Điền những thông tin đã biết về thành viên."
          }
        />
      )}
      <ActionForm
        op="person"
        tree={tree}
        label={person ? "Lưu hồ sơ" : "Thêm thành viên"}
        dirtyCheck
        onSuccess={onSavedInTree}
      >
        {onSavedInTree && <input type="hidden" name="stay_on_tree" value="1" />}
        {person && (
          <>
            <input type="hidden" name="id" value={person.id} />
            <input type="hidden" name="version" value={person.updated_at} />
          </>
        )}
        {anchor && (
          <>
            <input type="hidden" name="anchor" value={anchor} />
            <input type="hidden" name="relation" value={relation} />
          </>
        )}
        <section className="panel detail-panel form-stack">
          <h2>Thông tin cá nhân</h2>
          <div className="form-grid">
            <label>
              Họ và tên <span aria-hidden="true">*</span>
              <input
                {...register("full_name", {
                  required: true,
                  maxLength: 150,
                  onChange: (e) => setName(e.target.value),
                })}
                defaultValue={person?.full_name ?? ""}
                required
                maxLength={150}
              />
            </label>
            <label>
              Giới tính
              <select
                name="gender"
                defaultValue={person?.gender ?? gender ?? "unknown"}
              >
                {Object.entries(genderNames).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                name="living_status"
                defaultValue={person?.living_status ?? "unknown"}
              >
                {Object.entries(statusNames).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Chi họ
              <select name="branch_id" defaultValue={person?.branch_id ?? ""}>
                <option value="">Chưa phân chi</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            {inputFields.map(([key, title]) => (
              <label key={key}>
                {title}
                <input
                  name={key}
                  defaultValue={person?.[key] ?? ""}
                  maxLength={
                    key === "saint_name" ||
                    key === "nickname" ||
                    key === "alternate_name"
                      ? 150
                      : 2000
                  }
                />
              </label>
            ))}
            <label>
              Ảnh đại diện
              <input
                type="file"
                name="avatar"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
          </div>
          {candidates.length > 0 && (
            <div className="notice">
              Có hồ sơ trùng tên:{" "}
              {candidates.map((p) => (
                <Link
                  className="text-link"
                  key={p.id}
                  href={"/members/" + p.id}
                >
                  {p.full_name}{" "}
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="panel detail-panel form-stack">
          <h2>Ngày sinh, ngày mất và ngày giỗ</h2>
          <div className="form-grid">
            <DateFields
              prefix="birth"
              title="Ngày sinh"
              person={person}
              onYear={setBirth}
            />
            <DateFields
              prefix="death"
              title="Ngày mất"
              person={person}
              onYear={setDeath}
            />
            <label>
              Ngày giỗ âm lịch
              <input
                type="number"
                name="lunar_day"
                min={1}
                max={30}
                defaultValue={memorial?.lunar_day ?? ""}
              />
            </label>
            <label>
              Tháng giỗ âm lịch
              <input
                type="number"
                name="lunar_month"
                min={1}
                max={12}
                defaultValue={memorial?.lunar_month ?? ""}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="lunar_leap"
                defaultChecked={memorial?.lunar_leap}
              />{" "}
              Ngày giỗ thuộc tháng nhuận
            </label>
          </div>
          <details>
            <summary>Ngày sinh và ngày mất theo âm lịch</summary>
            <div className="form-grid">
              {(
                [
                  ["birth", "Sinh", birthLunar],
                  ["death", "Mất", deathLunar],
                ] as const
              ).map(([prefix, label, lunar]) => (
                <fieldset key={prefix} className="date-fields">
                  <legend>{label} âm lịch</legend>
                  <label>
                    Ngày {label.toLowerCase()} âm lịch
                    <input
                      type="number"
                      min={1}
                      max={30}
                      name={prefix + "_lunar_day"}
                      defaultValue={lunar?.lunar_day ?? ""}
                    />
                  </label>
                  <label>
                    Tháng {label.toLowerCase()} âm lịch
                    <input
                      type="number"
                      min={1}
                      max={12}
                      name={prefix + "_lunar_month"}
                      defaultValue={lunar?.lunar_month ?? ""}
                    />
                  </label>
                  <label>
                    Năm {label.toLowerCase()} âm lịch
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      name={prefix + "_lunar_year"}
                      defaultValue={lunar?.lunar_year ?? ""}
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name={prefix + "_lunar_leap"}
                      defaultChecked={lunar?.lunar_leap}
                    />{" "}
                    Tháng nhuận
                  </label>
                </fieldset>
              ))}
            </div>
          </details>
          {birth !== null && death !== null && birth > death && (
            <p className="notice" role="status">
              Năm mất sớm hơn năm sinh. Hãy kiểm tra lại phả liệu.
            </p>
          )}
        </section>
        <section className="panel detail-panel form-stack">
          <h2>Thế hệ và quyền riêng tư</h2>
          <div className="form-grid">
            <label>
              Đời thứ (ghi đè)
              <input
                type="number"
                min={1}
                max={1000}
                name="generation_override"
                defaultValue={person?.generation_override ?? ""}
              />
            </label>
            <label>
              Lý do ghi đè đời thứ
              <input
                name="generation_reason"
                defaultValue={person?.generation_reason ?? ""}
              />
            </label>
            <label>
              Thứ tự anh chị em
              <input
                type="number"
                min={1}
                max={1000}
                name="sibling_order"
                defaultValue={person?.sibling_order ?? ""}
              />
            </label>
            <label>
              Ai được xem hồ sơ
              <select
                name="privacy_level"
                defaultValue={person?.privacy_level ?? "family"}
              >
                <option value="family">Người có quyền xem gia phả</option>
                <option value="editors">Biên tập viên và quản trị viên</option>
              </select>
            </label>
          </div>
        </section>
        {admin && (
          <section className="panel detail-panel form-stack">
            <h2>Liên hệ riêng tư</h2>
            <div className="form-grid">
              <label>
                Số điện thoại
                <input
                  type="tel"
                  name="phone"
                  maxLength={60}
                  defaultValue={contact?.phone ?? ""}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  defaultValue={contact?.email ?? ""}
                />
              </label>
              <label>
                Nơi ở hiện tại
                <input
                  name="current_address"
                  defaultValue={contact?.current_address ?? ""}
                />
              </label>
              <label>
                Ghi chú riêng
                <input
                  name="private_notes"
                  defaultValue={contact?.private_notes ?? ""}
                />
              </label>
            </div>
          </section>
        )}
        <section className="panel detail-panel form-stack">
          <h2>Tiểu sử và ghi chú</h2>
          <label>
            Tiểu sử
            <textarea
              name="biography"
              rows={5}
              maxLength={30000}
              defaultValue={person?.biography ?? ""}
            />
          </label>
          <label>
            Ghi chú
            <textarea
              name="notes"
              rows={3}
              maxLength={30000}
              defaultValue={person?.notes ?? ""}
            />
          </label>
        </section>
      </ActionForm>
    </>
  );
}
