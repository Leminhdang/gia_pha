"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, Upload } from "lucide-react";
import type { DataFor } from "@/types/domain";
import { importRecords } from "@/server/import";
import { normalizeName } from "@/lib/genealogy/graph";
import {
  exportCsv,
  exportGedcom,
  makeSnapshot,
  parseImport,
  type ImportPayload,
} from "@/lib/genealogy/portability";
import { saveFile } from "@/lib/genealogy/export-graph";
import { ActionForm } from "./forms";
import { PageTitle } from "./common";

export function BackupPage({
  data,
  sample,
}: {
  data: DataFor<"people" | "edges" | "unions" | "participants">;
  sample: boolean;
}) {
  const [preview, setPreview] = useState<ImportPayload | null>(null);
  const [error, setError] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState(false);
  const existing = data.people.filter((p) => !p.deleted_at);
  const canImport = !sample && data.role !== "viewer";
  function save(format: string) {
    const value =
      format === "csv"
        ? exportCsv(existing)
        : format === "ged"
          ? exportGedcom(data)
          : JSON.stringify(makeSnapshot(data), null, 2);
    saveFile(
      new Blob([value], {
        type:
          format === "json" ? "application/json" : "text/plain;charset=utf-8",
      }),
      "coi-nguon." + format,
    );
  }
  return (
    <>
      <PageTitle
        title="Sao lưu và khôi phục"
        description="Xuất hoặc nhập dữ liệu thành viên và quan hệ gia đình."
      />
      <section className="panel detail-panel">
        <h2>Xuất dữ liệu phả hệ</h2>
        <p>
          JSON chứa hồ sơ, cha mẹ – con và liên kết gia đình. CSV chứa danh sách
          thành viên. GEDCOM hỗ trợ thông tin phả hệ cơ bản.
        </p>
        <div className="button-row">
          {["json", "csv", "ged"].map((format) => (
            <button
              key={format}
              className="button secondary"
              onClick={() => save(format)}
            >
              <Download size={16} />{" "}
              {format === "ged" ? "GEDCOM" : format.toUpperCase()}
            </button>
          ))}
          {!sample && data.role === "owner" && (
            // Keep this as a download request instead of an App Router navigation.
            <a href="/api/backup" download className="button secondary">
              <Download size={16} /> Tải bản lưu trữ đầy đủ
            </a>
          )}
          <Link href="/tree" className="button secondary">
            Xuất bản in cây gia phả
          </Link>
        </div>
        <p className="muted">
          Bản sao lưu vận hành của Supabase cần bao gồm cơ sở dữ liệu và tệp
          trong Storage.
        </p>
      </section>
      {canImport && (
        <section className="panel detail-panel">
          <h2>Nhập bản ghi</h2>
          <label>
            <Upload size={16} /> Tệp JSON, CSV hoặc GEDCOM
            <input
              type="file"
              accept=".json,.csv,.ged"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                setPreview(null);
                setError("");
                setMapping({});
                setConfirmed(false);
                if (!file) return;
                if (file.size > 2 * 1024 * 1024) {
                  setError("Tệp nhập không được vượt quá 2 MB.");
                  return;
                }
                try {
                  setPreview(parseImport(file.name, await file.text()));
                } catch (error) {
                  setError(
                    error instanceof SyntaxError
                      ? "Tệp JSON không hợp lệ."
                      : error instanceof Error
                        ? error.message
                        : "Không thể đọc tệp.",
                  );
                }
              }}
            />
          </label>
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          {preview && (
            <div className="form-stack">
              <h3>Xem trước bản nhập</h3>
              <p>
                {preview.members.length} thành viên · {preview.edges.length}{" "}
                quan hệ · {preview.unions.length} gia đình
              </p>
              <div className="table-wrap import-preview">
                <table>
                  <thead>
                    <tr>
                      <th>Họ tên</th>
                      <th>Năm sinh</th>
                      <th>Hồ sơ có thể trùng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.members.map((row) => {
                      const matches = existing.filter(
                        (p) =>
                          p.normalized_name === normalizeName(row.full_name),
                      );
                      return (
                        <tr key={row.key}>
                          <td>{row.full_name}</td>
                          <td>{row.birth_year ?? "—"}</td>
                          <td>
                            {matches.length ? (
                              <select
                                aria-label={"Ghép hồ sơ " + row.full_name}
                                value={mapping[row.key] ?? ""}
                                onChange={(e) =>
                                  setMapping({
                                    ...mapping,
                                    [row.key]: e.target.value,
                                  })
                                }
                              >
                                <option value="">Tạo hồ sơ mới</option>
                                {matches.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    Dùng {p.full_name}
                                    {p.birth_year
                                      ? " (" + p.birth_year + ")"
                                      : ""}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                Tôi đã xem danh sách và muốn nhập những bản ghi này.
              </label>
              {confirmed && (
                <ActionForm
                  action={importRecords}
                  tree={data.family.id}
                  label="Xác nhận nhập"
                  confirm="Nhập các bản ghi đã xem trước?"
                >
                  <input
                    type="hidden"
                    name="data"
                    value={JSON.stringify({
                      ...preview,
                      members: preview.members.map((row) => ({
                        ...row,
                        existing: mapping[row.key] || undefined,
                      })),
                    })}
                  />
                </ActionForm>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
