"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import type { DataFor, Person } from "@/types/domain";
import { loadTreePersonContact } from "@/server/actions";
import { PersonForm } from "./lazy";

export function TreePersonDialog({
  data,
  person,
  onClose,
}: {
  data: DataFor<"people" | "branches" | "memberEvents">;
  person: Person;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false);
  const titleId = useId();
  const tree = data.family.id;
  const admin = data.role === "admin" || data.role === "owner";
  const [contact, setContact] = useState<Record<string, string> | null>();
  const [error, setError] = useState("");
  const dates = data.memberEvents.filter(
    (event) => event.member_id === person.id,
  );

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!admin) return;
    let active = true;
    loadTreePersonContact(tree, person.id)
      .then((result) => {
        if (!active) return;
        if (result.error) setError(result.error);
        else setContact(result.contact ?? null);
      })
      .catch(() => {
        if (active) setError("Không thể tải thông tin riêng tư. Hãy thử lại.");
      });
    return () => {
      active = false;
    };
  }, [admin, tree, person.id]);

  function close() {
    if (
      dirty.current &&
      !window.confirm("Đóng biểu mẫu và bỏ thay đổi chưa lưu?")
    )
      return;
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="tree-person-dialog"
      aria-labelledby={titleId}
      onChange={() => {
        dirty.current = true;
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="tree-person-dialog-header">
        <div>
          <h2 id={titleId}>Chỉnh sửa hồ sơ</h2>
          <p className="muted">{person.full_name}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={close}
          aria-label="Đóng biểu mẫu chỉnh sửa"
        >
          <X size={19} />
        </button>
      </header>
      <div className="tree-person-dialog-content">
        {error ? (
          <p className="notice error" role="alert">
            {error}
          </p>
        ) : admin && contact === undefined ? (
          <p role="status">Đang tải hồ sơ…</p>
        ) : (
          <PersonForm
            tree={tree}
            person={person}
            people={data.people.filter((member) => !member.deleted_at)}
            branches={data.branches}
            admin={admin}
            contact={contact}
            memorial={dates.find((event) => event.kind === "memorial")}
            birthLunar={dates.find((event) => event.kind === "birth")}
            deathLunar={dates.find((event) => event.kind === "death")}
            onSavedInTree={onClose}
          />
        )}
      </div>
    </dialog>
  );
}
