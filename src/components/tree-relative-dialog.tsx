"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { addTreeRelative } from "@/server/actions";
import { ActionForm } from "./forms";
import { genderNames } from "./common";

export type RelativeTarget = {
  id: string;
  label: string;
  memberIds: string[];
};
export type RelativeDraft = {
  relation: "child" | "spouse";
  targets: RelativeTarget[];
};

export function TreeRelativeDialog({
  tree,
  draft,
  onClose,
  onSaved,
}: {
  tree: string;
  draft: RelativeDraft;
  onClose: () => void;
  onSaved: (memberIds: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [targetId, setTargetId] = useState(draft.targets[0].id);
  const dirty = useRef(false);
  const target = draft.targets.find((item) => item.id === targetId)!;
  const title = draft.relation === "child" ? "Thêm con" : "Thêm vợ/chồng";

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    if (
      !dirty.current ||
      window.confirm("Đóng biểu mẫu và bỏ thay đổi chưa lưu?")
    )
      onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="tree-person-dialog tree-relative-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onChange={() => {
        dirty.current = true;
      }}
    >
      <header className="tree-person-dialog-header">
        <div>
          <h2 id={titleId}>{title}</h2>
          {draft.targets.length === 1 && (
            <p className="muted">{target.label}</p>
          )}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Đóng biểu mẫu thêm thành viên"
          onClick={close}
        >
          <X size={19} />
        </button>
      </header>
      <div className="tree-person-dialog-content">
        <ActionForm
          tree={tree}
          action={addTreeRelative}
          label={title}
          onSuccess={() => onSaved(target.memberIds)}
        >
          <input type="hidden" name="relation" value={draft.relation} />
          <input
            type="hidden"
            name={target.memberIds.length === 2 ? "union" : "anchor"}
            value={target.id}
          />
          {draft.targets.length > 1 && (
            <label>
              Cặp cha mẹ
              <select
                value={target.id}
                onChange={(event) => setTargetId(event.target.value)}
              >
                {draft.targets.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Họ và tên
            <input name="full_name" required maxLength={150} />
          </label>
          <div className="form-grid">
            <label>
              Giới tính
              <select name="gender" defaultValue="unknown">
                {Object.entries(genderNames).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Năm sinh
              <input name="birth_year" type="number" min={1} max={9999} />
            </label>
          </div>
        </ActionForm>
      </div>
    </dialog>
  );
}
