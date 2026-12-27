/** Approximate text width in ems of the bold interface font: capitals are wider. */
function ems(text: string) {
  let total = 0;
  for (const char of text.normalize("NFC"))
    total +=
      char === " " ? 0.28 : /\p{Lu}/u.test(char) ? 0.74 : 0.6;
  return total;
}

function wrap(name: string, room: number) {
  const lines: string[] = [];
  let line = "";
  for (let word of name.trim().split(/\s+/)) {
    const joined = line ? line + " " + word : word;
    if (ems(joined) <= room) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    // A single word wider than the card is broken rather than cut off.
    while (ems(word) > room) {
      let size = 1;
      while (size < word.length && ems(word.slice(0, size + 1)) <= room) size++;
      if (size >= word.length) break;
      lines.push(word.slice(0, size));
      word = word.slice(size);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Text sizes for a member's name, from the preferred one to the densest. */
const sizes = [
  { font: 14, lines: 2 },
  { font: 12, lines: 3 },
  { font: 10, lines: 4 },
  { font: 8, lines: 5 },
];

/** The label strip above a family's cards is one or two short lines high. */
const labelSizes = [
  { font: 11, lines: 1 },
  { font: 9, lines: 2 },
  { font: 8, lines: 2 },
  { font: 7, lines: 3 },
];

function fit(text: string, width: number, options: typeof sizes) {
  for (const { font, lines: most } of options) {
    const lines = wrap(text, width / font);
    if (lines.length <= most) return { font, lines };
  }
  const { font } = options.at(-1)!;
  return { font, lines: wrap(text, width / font) };
}

/** Breaks a full name into lines and picks the largest text that shows all of it. */
export const fitName = (name: string, width: number) => fit(name, width, sizes);

/** The same for a family's label, inside a frame of the given width. */
export const fitLabel = (label: string, frameWidth: number) =>
  fit(label, frameWidth - 56, labelSizes);
