import Papa from "papaparse";
import { z } from "zod";
import type { DataFor, Dataset, Person } from "@/types/domain";
const datePrecision = z.enum([
  "exact",
  "month",
  "year",
  "approximate",
  "unknown",
]);
const optional = z.string().max(30000).nullish();
export const importSchema = z
  .object({
    version: z.literal(1),
    members: z
      .array(
        z
          .object({
            key: z
              .string()
              .min(1)
              .max(90)
              .refine((s) => !s.startsWith("union:")),
            existing: z.uuid().optional(),
            full_name: z.string().trim().min(1).max(150),
            gender: z.enum(["male", "female", "unknown"]).default("unknown"),
            living_status: z
              .enum(["living", "deceased", "unknown"])
              .default("unknown"),
            privacy_level: z.enum(["family", "editors"]).default("family"),
            birth_year: z.number().int().min(1).max(9999).nullish(),
            death_year: z.number().int().min(1).max(9999).nullish(),
            birth_date: z.iso.date().nullish(),
            death_date: z.iso.date().nullish(),
            birth_date_precision: datePrecision.default("unknown"),
            death_date_precision: datePrecision.default("unknown"),
            saint_name: optional,
            nickname: optional,
            alternate_name: optional,
            birthplace: optional,
            hometown: optional,
            occupation: optional,
            biography: optional,
            notes: optional,
            burial_place: optional,
            source_note: optional,
            generation_override: z
              .number()
              .int()
              .positive()
              .max(1000)
              .nullish(),
            generation_reason: optional,
            sibling_order: z.number().int().positive().max(1000).nullish(),
          })
          .refine(
            (row) =>
              !row.generation_override ||
              Boolean(row.generation_reason?.trim()),
          ),
      )
      .min(1)
      .max(2000),
    edges: z
      .array(
        z.object({
          parent: z.string(),
          child: z.string(),
          union: z.string().nullish(),
          relationship_type: z.enum([
            "biological",
            "adoptive",
            "step",
            "guardian",
            "unknown",
          ]),
        }),
      )
      .max(4000)
      .default([]),
    unions: z
      .array(
        z.object({
          key: z.string().min(1).max(90),
          a: z.string(),
          b: z.string(),
          status: z.enum(["married", "partnered", "divorced", "unknown"]),
        }),
      )
      .max(2000)
      .default([]),
  })
  .superRefine((payload, ctx) => {
    const memberIds = new Set(payload.members.map((p) => p.key));
    const unionIds = new Set(payload.unions.map((u) => u.key));
    const add = (message: string) => ctx.addIssue({ code: "custom", message });
    if (
      memberIds.size !== payload.members.length ||
      unionIds.size !== payload.unions.length
    )
      add("Mã bản ghi bị trùng.");
    if (
      payload.unions.some(
        (u) => u.a === u.b || !memberIds.has(u.a) || !memberIds.has(u.b),
      )
    )
      add("Gia đình có tham chiếu sai.");
    if (
      payload.edges.some(
        (e) =>
          e.parent === e.child ||
          !memberIds.has(e.parent) ||
          !memberIds.has(e.child) ||
          (e.union && !unionIds.has(e.union)),
      )
    )
      add("Quan hệ có tham chiếu sai.");
  });
export type ImportPayload = z.infer<typeof importSchema>;
type Genealogy = DataFor<"people" | "edges" | "unions" | "participants">;
const activePeople = (d: Pick<Dataset, "people">) => d.people.filter((p) => !p.deleted_at);
export function makeSnapshot(d: Genealogy) {
  const ids = new Set(activePeople(d).map((p) => p.id));
  const unions = d.unions.flatMap((u) => {
    const pair = d.participants.filter(
      (p) => p.union_id === u.id && ids.has(p.member_id),
    );
    return pair.length === 2
      ? [
          {
            key: u.id,
            a: pair[0].member_id,
            b: pair[1].member_id,
            status: u.relationship_status,
          },
        ]
      : [];
  });
  const unionIds = new Set(unions.map((u) => u.key));
  return {
    version: 1,
    members: activePeople(d).map((p) => ({
      key: p.id,
      full_name: p.full_name,
      gender: p.gender,
      living_status: p.living_status,
      privacy_level: p.privacy_level,
      birth_year: p.birth_year,
      death_year: p.death_year,
      birth_date: p.birth_date,
      death_date: p.death_date,
      birth_date_precision: p.birth_date_precision,
      death_date_precision: p.death_date_precision,
      saint_name: p.saint_name,
      nickname: p.nickname,
      alternate_name: p.alternate_name,
      birthplace: p.birthplace,
      hometown: p.hometown,
      occupation: p.occupation,
      biography: p.biography,
      notes: p.notes,
      burial_place: p.burial_place,
      source_note: p.source_note,
      generation_override: p.generation_override,
      generation_reason: p.generation_reason,
      sibling_order: p.sibling_order,
    })),
    edges: d.edges
      .filter((e) => ids.has(e.parent_id) && ids.has(e.child_id))
      .map((e) => ({
        parent: e.parent_id,
        child: e.child_id,
        union: e.union_id && unionIds.has(e.union_id) ? e.union_id : null,
        relationship_type: e.relationship_type,
      })),
    unions,
  };
}

export function exportCsv(people: Person[]) {
  return (
    "\uFEFF" +
    Papa.unparse(
      people.map((p) => ({
        full_name: p.full_name,
        saint_name: p.saint_name,
        gender: p.gender,
        living_status: p.living_status,
        birth_year: p.birth_year,
        death_year: p.death_year,
        hometown: p.hometown,
      })),
      {
        columns: [
          "full_name",
          "saint_name",
          "gender",
          "living_status",
          "birth_year",
          "death_year",
          "hometown",
        ],
        escapeFormulae: true,
      },
    )
  );
}
const months = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];
function readGedDate(value: string) {
  const match =
    /^(?:(ABT|EST|CAL) )?(?:(\d{1,2}) )?(?:(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) )?(\d{1,4})$/.exec(
      value,
    );
  if (!match) return null;
  const [, approx, day, month, year] = match;
  const birthOrDeathDate = month
    ? year.padStart(4, "0") +
      "-" +
      String(months.indexOf(month) + 1).padStart(2, "0") +
      "-" +
      (day ?? "1").padStart(2, "0")
    : null;
  return {
    year: Number(year),
    date: birthOrDeathDate,
    precision: approx
      ? "approximate"
      : day && month
        ? "exact"
        : month
          ? "month"
          : "year",
  };
}
const lineText = (s: string) =>
  s.replace(/[\r\n]+/g, " ").replaceAll("@", "@@");
export function exportGedcom(data: Genealogy) {
  const d = makeSnapshot(data);
  const handles = new Map(
    d.members.map((p, i) => [p.key, "@I" + (i + 1) + "@"]),
  );
  const lines = [
    "0 HEAD",
    "1 SOUR COINGUON",
    "1 GEDC",
    "2 VERS 5.5.1",
    "2 FORM LINEAGE-LINKED",
    "1 CHAR UTF-8",
  ];
  for (const p of d.members) {
    lines.push(
      "0 " + handles.get(p.key) + " INDI",
      "1 NAME " + lineText(p.full_name),
    );
    if (p.gender !== "unknown")
      lines.push("1 SEX " + (p.gender === "male" ? "M" : "F"));
    for (const [tag, date, year, precision] of [
      ["BIRT", p.birth_date, p.birth_year, p.birth_date_precision],
      ["DEAT", p.death_date, p.death_year, p.death_date_precision],
    ] as const) {
      if (!date && !year) continue;
      const dateString = date
        ? [
            precision === "exact" || precision === "approximate"
              ? Number(date.slice(8))
              : null,
            months[Number(date.slice(5, 7)) - 1],
            date.slice(0, 4),
          ]
            .filter(Boolean)
            .join(" ")
        : String(year);
      lines.push(
        "1 " + tag,
        "2 DATE " + (precision === "approximate" ? "ABT " : "") + dateString,
      );
    }
  }
  let index = 1;
  for (const u of d.unions) {
    lines.push(
      "0 @F" + index++ + "@ FAM",
      "1 HUSB " + handles.get(u.a),
      "1 WIFE " + handles.get(u.b),
    );
    if (u.status === "divorced") lines.push("1 DIV");
    for (const child of new Set(
      d.edges
        .filter(
          (e) => e.union === u.key && e.relationship_type === "biological",
        )
        .map((e) => e.child),
    ))
      lines.push("1 CHIL " + handles.get(child));
  }
  for (const e of d.edges.filter(
    (e) => !e.union && e.relationship_type === "biological",
  ))
    lines.push(
      "0 @F" + index++ + "@ FAM",
      "1 HUSB " + handles.get(e.parent),
      "1 CHIL " + handles.get(e.child),
    );
  return lines.concat("0 TRLR").join("\r\n") + "\r\n";
}
function readGedcom(source: string) {
  const members: Record<string, unknown>[] = [];
  const families: {
    key: string;
    parents: string[];
    children: string[];
    status: "married" | "divorced";
  }[] = [];
  let person: Record<string, unknown> | undefined,
    family: (typeof families)[number] | undefined,
    event = "";
  for (const line of source.split(/\r?\n/)) {
    const record = /^0 (@[^@]+@) (INDI|FAM)$/.exec(line);
    if (line.startsWith("0 ")) {
      person = undefined;
      family = undefined;
      event = "";
    }
    if (record?.[2] === "INDI") {
      person = { key: record[1], full_name: "" };
      members.push(person);
    }
    if (record?.[2] === "FAM") {
      family = { key: record[1], parents: [], children: [], status: "married" };
      families.push(family);
    }
    if (person) {
      if (line.startsWith("1 ")) event = line.slice(2).split(" ")[0];
      if (line.startsWith("1 NAME "))
        person.full_name = line
          .slice(7)
          .replaceAll("/", "")
          .replaceAll("@@", "@")
          .trim();
      if (line.startsWith("1 SEX "))
        person.gender = { M: "male", F: "female" }[line.slice(6)] ?? "unknown";
      if (line.startsWith("1 DEAT")) person.living_status = "deceased";
      if (line.startsWith("2 DATE ") && ["BIRT", "DEAT"].includes(event)) {
        const d = readGedDate(line.slice(7));
        if (d) {
          const prefix = event === "BIRT" ? "birth" : "death";
          person[prefix + "_date"] = d.date;
          person[prefix + "_year"] = d.year;
          person[prefix + "_date_precision"] = d.precision;
        }
      }
    }
    if (family) {
      if (line.startsWith("1 HUSB ") || line.startsWith("1 WIFE "))
        family.parents.push(line.slice(7));
      if (line.startsWith("1 CHIL ")) family.children.push(line.slice(7));
      if (line.startsWith("1 DIV")) family.status = "divorced";
    }
  }
  return {
    version: 1,
    members,
    unions: families
      .filter((f) => f.parents.length === 2)
      .map((f) => ({
        key: f.key,
        a: f.parents[0],
        b: f.parents[1],
        status: f.status,
      })),
    edges: families.flatMap((f) =>
      f.children.flatMap((child) =>
        f.parents.map((parent) => ({
          parent,
          child,
          union: f.parents.length === 2 ? f.key : null,
          relationship_type: "biological",
        })),
      ),
    ),
  };
}
export function parseImport(name: string, source: string) {
  let raw: unknown;
  const cleaned = source.replace(/^\uFEFF/, "");
  if (/\.ged$/i.test(name)) raw = readGedcom(cleaned);
  else if (/\.csv$/i.test(name)) {
    const csv = Papa.parse<Record<string, string>>(cleaned, {
      header: true,
      skipEmptyLines: "greedy",
    });
    if (csv.errors.length) throw Error("Cấu trúc tệp CSV chưa hợp lệ.");
    raw = {
      version: 1,
      members: csv.data.map((row, i) => ({
        key: String(i + 1),
        full_name: row.full_name,
        saint_name: row.saint_name,
        gender: row.gender || "unknown",
        living_status: row.living_status || "unknown",
        birth_year: row.birth_year ? Number(row.birth_year) : null,
        death_year: row.death_year ? Number(row.death_year) : null,
        birth_date_precision: row.birth_year ? "year" : "unknown",
        death_date_precision: row.death_year ? "year" : "unknown",
        hometown: row.hometown,
      })),
    };
  } else if (/\.json$/i.test(name)) raw = JSON.parse(cleaned);
  else throw Error("Hãy chọn tệp JSON, CSV hoặc GEDCOM (.ged).");
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success)
    throw Error(
      parsed.error.issues
        .map((i) =>
          i.path.length ? "Trường chưa hợp lệ: " + i.path.join(".") : i.message,
        )
        .slice(0, 6)
        .join(" "),
    );
  return parsed.data;
}
