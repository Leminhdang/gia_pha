import type { layoutFamily } from "./layout";
import { fitLabel, fitName } from "./card-name";
import { life } from "@/components/common";
/** A Latin cross in a 24 × 24 box, marking members who have died. */
export const latinCrossPath = "M12 4V20M7 9H17";
type Layout = ReturnType<typeof layoutFamily>;
const esc = (str: string) =>
  str.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[char]!,
  );
export function graphSvg(name: string, layout: Layout, horizontal: boolean) {
  const boxes = new Map(layout.boxes.map((box) => [box.id, box]));
  const width = Math.max(400, ...layout.boxes.map((b) => b.x + b.width + 60));
  const height = Math.max(
    200,
    ...layout.boxes.map((b) => b.y + b.height + 119),
  );
  const toneColors = [
    ["#f4ecd9", "#b99553"],
    ["#e4efe8", "#4f8f6d"],
    ["#e6edf5", "#5f87b5"],
    ["#f6e7de", "#c0774f"],
    ["#efe8f3", "#9273a8"],
    ["#e0f0f0", "#3f9a9c"],
    ["#eff0df", "#8f9640"],
  ];
  const frames = layout.frames
    .map((frame) => {
      const [fill, stroke] = toneColors[frame.tone] ?? toneColors[0];
      const siblings = frame.kind === "siblings";
      const end = frame.align === "end";
      const { font, lines } = fitLabel(frame.label, frame.width);
      const top = lines.length > 1 ? 11 : 17;
      const label = lines
        .map(
          (line, i) =>
            `<tspan x="${end ? frame.width - 12 : 12}" y="${(top + i * font * 1.15).toFixed(1)}">${esc(line)}</tspan>`,
        )
        .join("");
      return `<g transform="translate(${frame.x} ${frame.y})"><rect width="${frame.width}" height="${frame.height}" rx="16" fill="${siblings ? "none" : fill}" stroke="${stroke}"${siblings ? ' stroke-dasharray="6 5"' : ""}/><text font-size="${font}" font-weight="bold"${end ? ' text-anchor="end"' : ""}>${label}</text></g>`;
    })
    .join("");
  const lines = layout.lines
    .map((line) => {
      const a = boxes.get(line.source)!,
        b = boxes.get(line.target)!;
      const x1 = a.x + (horizontal ? a.width : a.width / 2),
        y1 = a.y + (horizontal ? a.height / 2 : a.height);
      const x2 = b.x + (horizontal ? 0 : b.width / 2),
        y2 = b.y + (horizontal ? b.height / 2 : 0);
      const path = horizontal
        ? `M${x1} ${y1} H${(x1 + x2) / 2} V${y2} H${x2}`
        : `M${x1} ${y1} V${(y1 + y2) / 2} H${x2} V${y2}`;
      return `<path d="${path}" fill="none" stroke="${(toneColors[line.tone] ?? toneColors[0])[1]}" stroke-width="2"${line.type === "biological" ? "" : ' stroke-dasharray="5 4"'}/>`;
    })
    .join("");
  const genderColors: Record<string, [string, string]> = {
    male: ["#e3edf8", "#3a6ea5"],
    female: ["#fbe6ec", "#b0476a"],
    unknown: ["#f0ebdd", "#7d6b3d"],
  };
  const nodes = layout.boxes
    .map((b) => {
      if (!b.person)
        return `<circle cx="${b.x + 5}" cy="${b.y + 5}" r="5" fill="#b99553"/>`;
      const [fill, accent] =
        genderColors[b.person.gender] ?? genderColors.unknown;
      const { font, lines } = fitName(b.person.full_name, b.width - 32);
      const step = font * 1.3;
      const saint = b.person.saint_name?.trim() ?? "";
      // The saint's name takes the top line, so the full name starts lower.
      const top = saint ? 36 : 28;
      const saintLine = saint
        ? `<text x="18" y="20" fill="#172c22" font-size="11">${esc(saint.length > 30 ? saint.slice(0, 29) + "…" : saint)}</text>`
        : "";
      const title = lines
        .map(
          (line, i) =>
            `<tspan x="18" y="${(top + i * step).toFixed(1)}">${esc(line)}</tspan>`,
        )
        .join("");
      const cross =
        b.person.living_status === "deceased"
          ? `<g transform="translate(${b.width - 16} -8)"><circle cx="12" cy="12" r="12" fill="#172c22" stroke="#fffdf7" stroke-width="2"/><path d="${latinCrossPath}" fill="none" stroke="#fffdf7" stroke-width="2.5" stroke-linecap="round"/></g>`
          : "";
      return `<g transform="translate(${b.x},${b.y})"><rect width="${b.width}" height="${b.height}" rx="12" fill="${fill}" stroke="${accent}" stroke-width="1.5"/><rect width="6" height="${b.height}" rx="3" fill="${accent}"/>${saintLine}<text fill="#172c22" font-size="${font}" font-weight="bold">${title}</text><text x="18" y="${b.height - 14}" fill="#172c22" font-size="12">${esc(life(b.person))}</text>${cross}</g>`;
    })
    .join("");
  return {
    width,
    height,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#f7f3e8"/><g fill="#214e3b" font-family="Arial,sans-serif"><text x="28" y="36" font-size="23" font-weight="bold">${esc(name)}</text><g transform="translate(28 84)">${frames}${lines}${nodes}</g></g></svg>`,
  };
}
export function saveFile(content: Blob, name: string) {
  const url = URL.createObjectURL(content);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function downloadGraph(
  name: string,
  layout: Layout,
  horizontal: boolean,
  format: string,
) {
  const { width, height, svg } = graphSvg(name, layout, horizontal);
  const vector = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  if (format === "svg") {
    saveFile(vector, "cay-gia-pha.svg");
    return;
  }
  if (format === "print") {
    const printWindow = window.open("", "_blank");
    if (!printWindow) throw Error("Hãy cho phép mở cửa sổ in.");
    const url = URL.createObjectURL(vector);
    const img = printWindow.document.createElement("img");
    img.src = url;
    img.style.maxWidth = "100%";
    img.onload = () => {
      printWindow.focus();
      printWindow.print();
      URL.revokeObjectURL(url);
    };
    printWindow.document.body.append(img);
    return;
  }
  const url = URL.createObjectURL(vector);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(
      2,
      8192 / Math.max(width, height),
      Math.sqrt(28000000 / (width * height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Không thể dựng ảnh.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (format === "pdf") {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({
        orientation: width > height ? "landscape" : "portrait",
        unit: "pt",
        format: "a3",
      });
      const w = pdf.internal.pageSize.getWidth() - 30,
        h = pdf.internal.pageSize.getHeight() - 30;
      const fit = Math.min(w / width, h / height);
      pdf.addImage(
        canvas.toDataURL("image/png"),
        "PNG",
        15,
        15,
        width * fit,
        height * fit,
      );
      pdf.save("cay-gia-pha.pdf");
    } else {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw Error("Không thể tạo ảnh PNG.");
      saveFile(blob, "cay-gia-pha.png");
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
