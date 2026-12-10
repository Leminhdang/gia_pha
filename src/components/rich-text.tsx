"use client";
import { Fragment, useRef, useState } from "react";
import { Bold, Heading2, List } from "lucide-react";

function inline(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}
export function RichText({ value }: { value: string }) {
  return (
    <div className="rich-content">
      {value
        .trim()
        .split(/\n\s*\n/)
        .map((section, i) => {
          const lines = section.split("\n");
          if (lines.every((line) => line.startsWith("- ")))
            return (
              <ul key={i}>
                {lines.map((line, j) => (
                  <li key={j}>{inline(line.slice(2))}</li>
                ))}
              </ul>
            );
          if (lines.length === 1 && section.startsWith("## "))
            return <h3 key={i}>{inline(section.slice(3))}</h3>;
          return <p key={i}>{inline(section)}</p>;
        })}
    </div>
  );
}
export function RichEditor({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLTextAreaElement>(null);
  function apply(prefix: string, suffix = "", placeholder = "Nội dung") {
    const box = input.current;
    if (!box) return;
    const { selectionStart: a, selectionEnd: b } = box;
    const selected = value.slice(a, b) || placeholder;
    setValue(value.slice(0, a) + prefix + selected + suffix + value.slice(b));
    requestAnimationFrame(() => {
      box.focus();
      box.setSelectionRange(
        a + prefix.length,
        a + prefix.length + selected.length,
      );
    });
  }
  return (
    <div className="form-stack">
      <div className="segmented" aria-label="Định dạng nội dung">
        <button
          type="button"
          aria-label="Tiêu đề đoạn"
          onClick={() => apply("\n\n## ", "\n\n", "Tiêu đề")}
        >
          <Heading2 size={16} />
        </button>
        <button
          type="button"
          aria-label="In đậm"
          onClick={() => apply("**", "**")}
        >
          <Bold size={16} />
        </button>
        <button
          type="button"
          aria-label="Danh sách"
          onClick={() => apply("\n\n- ", "\n\n", "Mục danh sách")}
        >
          <List size={16} />
        </button>
      </div>
      <label>
        Nội dung
        <textarea
          ref={input}
          name="body"
          rows={8}
          required
          maxLength={30000}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {value.trim() && (
        <details>
          <summary>Xem trước bài viết</summary>
          <RichText value={value} />
        </details>
      )}
    </div>
  );
}
