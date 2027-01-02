import { describe, expect, it } from "vitest";
import { demo } from "@/lib/genealogy/demo";
import {
  generations,
  kinship,
  nearbyFamily,
  normalizeName,
} from "@/lib/genealogy/graph";
import { layoutFamily } from "@/lib/genealogy/layout";
import { fitLabel, fitName } from "@/lib/genealogy/card-name";
import { graphSvg, latinCrossPath } from "@/lib/genealogy/export-graph";
import { dateAt, fromLunar, lunarDate, upcoming } from "@/lib/lunar";
import {
  exportCsv,
  exportGedcom,
  makeSnapshot,
  parseImport,
} from "@/lib/genealogy/portability";

describe("Gia phả", () => {
  it("tìm tên có hoặc không dấu", () =>
    expect(normalizeName("  Đỗ  Nguyễn THỊ ")).toBe("do nguyen thi"));
  it("tính đời theo dòng đã chọn, giữ người phối ngẫu ngoài dòng khi thiếu dữ liệu", () => {
    const people = demo.people.map((p) => ({
      ...p,
      generation_override: null,
    }));
    const gen = generations(people, demo.edges, "demo-0");
    expect(gen.get("demo-0")).toBe(1);
    expect(gen.get("demo-2")).toBe(2);
    expect(gen.get("demo-1")).toBeNull();
  });
  it("xác định ông nội và em ruột khi đủ dữ kiện", () => {
    const find = (id: string) => demo.people.find((p) => p.id === id)!;
    expect(
      kinship(find("demo-8"), find("demo-0"), demo.people, demo.edges).title,
    ).toBe("Ông nội");
    const first = { ...find("demo-8"), sibling_order: 1 },
      second = { ...find("demo-9"), sibling_order: 2 };
    const result = kinship(first, second, demo.people, demo.edges);
    expect(result.title).toBe("Em ruột");
    expect(result.path).toHaveLength(3);
  });
  it("mở từng nhánh từ gia đình gần và ẩn lại hậu duệ khi thu gọn", () => {
    const children = new Map([
      ["root", new Set(["a", "b"])],
      ["a", new Set(["grandchild"])],
      ["grandchild", new Set(["great-grandchild"])],
    ]);
    const parents = new Map([["root", new Set(["parent"])]]);
    const partners = new Map([["a", new Set(["spouse"])]]);
    const select = (open: string[]) => [
      ...nearbyFamily("root", new Set(open), children, parents, partners),
    ];
    expect(select([])).toEqual(["root", "parent", "a", "b"]);
    expect(select(["a", "grandchild"])).toEqual([
      "root",
      "parent",
      "a",
      "b",
      "spouse",
      "grandchild",
      "great-grandchild",
    ]);
    expect(select(["grandchild"])).toEqual(select([]));
  });
  it("bố trí các thành viên và nút gia đình", () => {
    const view = layoutFamily(
      demo.people,
      demo.edges,
      demo.participants,
      false,
    );
    expect(view.boxes.filter((b) => b.person)).toHaveLength(42);
    expect(view.boxes.some((b) => !b.person)).toBe(true);
    expect(new Set(view.lines.map((line) => line.id)).size).toBe(
      view.lines.length,
    );
  });
  it("tô màu theo nhánh, đánh dấu dâu rể và đặt con dưới cha mẹ", () => {
    const view = layoutFamily(
      demo.people,
      demo.edges,
      demo.participants,
      false,
    );
    const box = (n: number) => view.boxes.find((b) => b.id === "demo-" + n)!;
    expect(view.lineages.map((item) => item.label)).toEqual([
      "Nhánh Nguyễn Đức Lâm",
      "Nhánh Nguyễn Đức Phúc",
      "Nhánh Nguyễn Thị Thanh",
    ]);
    // Children of a daughter stay in her branch, not their father's.
    expect(box(15).tone).toBe(box(4).tone);
    expect(box(4).tone).not.toBe(box(2).tone);
    expect(box(0).tone).toBe(0);
    expect(box(5).inLaw).toBe(true);
    expect(box(7).inLaw).toBe(true);
    expect(box(2).inLaw).toBe(false);
    expect(box(1).inLaw).toBe(false);
    // A couple shares a row and its children sit below, between the parents.
    expect(box(2).y).toBe(box(5).y);
    const centre = (n: number) => box(n).x + box(n).width / 2;
    const kids = [8, 9, 10].map(centre);
    const parents = (centre(2) + centre(5)) / 2;
    expect(parents).toBeGreaterThan(Math.min(...kids));
    expect(parents).toBeLessThan(Math.max(...kids));
    expect(box(8).y).toBeGreaterThan(box(2).y);
    expect(view.frames.map((frame) => frame.label)).toContain(
      "Gia đình Nguyễn Văn Cẩn · 3 con",
    );
  });
  it("giữ khung anh chị em khi ẩn thế hệ cha mẹ và tách các gia đình khác nhau", () => {
    const fixtures = demo.people.slice(0, 6);
    const [parentA, parentB, childA, childB, childC, childD] = fixtures;
    const edges = [
      [parentA, childA],
      [parentA, childB],
      [parentB, childC],
      [parentB, childD],
    ].map(([parent, child]) => ({
      id: child.id,
      parent_id: parent.id,
      child_id: child.id,
      relationship_type: "biological" as const,
      union_id: null,
    }));
    for (const horizontal of [false, true]) {
      const view = layoutFamily(
        fixtures.slice(2),
        edges,
        [],
        horizontal,
        fixtures,
      );
      expect(view.frames.map((frame) => frame.label)).toEqual(
        expect.arrayContaining([
          "Con của " + parentA.full_name,
          "Con của " + parentB.full_name,
        ]),
      );
      expect(view.frames).toHaveLength(2);
      expect(view.lines).toHaveLength(0);
      expect(layoutFamily(fixtures, edges, [], horizontal).lines).toHaveLength(
        4,
      );
    }
  });
});
describe("Tên trên thẻ thành viên", () => {
  const long =
    "Công Tằng Tôn Nữ Nguyễn Phúc Hoàng Thị Bích Phượng Huyền Trang Thảo Nguyên";
  it("thu nhỏ và xuống dòng thay vì cắt tên dài", () => {
    expect(fitName("Nguyễn Văn An", 162)).toEqual({
      font: 14,
      lines: ["Nguyễn Văn An"],
    });
    const fitted = fitName(long, 162);
    expect(fitted.font).toBeLessThan(14);
    expect(fitted.lines.join(" ")).toBe(long);
    const solid = "A".repeat(60);
    expect(fitName(solid, 162).lines.join("")).toBe(solid);
  });
  it("hiện đủ nhãn gia đình có tên dài", () => {
    const label = "Gia đình " + long + " · 3 con";
    const { lines } = fitLabel(label, 264);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ")).toBe(label);
  });
  it("xuất đủ họ tên dài ra SVG", () => {
    const people = [{ ...demo.people[0], full_name: long }];
    const { svg } = graphSvg("Thử", layoutFamily(people, [], [], false), false);
    const lines = [...svg.matchAll(/<tspan[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(lines.join(" ")).toBe(long);
  });
  it("xuất tên thánh phía trên họ tên khi có", () => {
    const svgFor = (saint_name: string | null) =>
      graphSvg(
        "Thử",
        layoutFamily([{ ...demo.people[0], saint_name }], [], [], false),
        false,
      ).svg;
    const svg = svgFor("Giuse & Maria");
    expect(svg).toContain(">Giuse &amp; Maria</text>");
    expect(svg.indexOf("Giuse")).toBeLessThan(
      svg.indexOf(demo.people[0].full_name),
    );
    expect(svgFor(null).match(/<text/g)).toHaveLength(
      svg.match(/<text/g)!.length - 1,
    );
  });
  it("chỉ đánh dấu Thánh Giá cho người đã mất khi xuất SVG", () => {
    const svgFor = (living_status: "living" | "deceased" | "unknown") =>
      graphSvg(
        "Thử",
        layoutFamily([{ ...demo.people[0], living_status }], [], [], false),
        false,
      ).svg;
    expect(svgFor("deceased")).toContain(latinCrossPath);
    expect(svgFor("living")).not.toContain(latinCrossPath);
    expect(svgFor("unknown")).not.toContain(latinCrossPath);
  });
});
describe("Lịch âm Việt Nam", () => {
  it("đổi được ngày Tết và tháng sáu nhuận", () => {
    expect(lunarDate(dateAt("2026-02-17"))).toEqual({
      day: 1,
      month: 1,
      year: 2026,
      leap: false,
    });
    expect(fromLunar({ day: 1, month: 6, year: 2025, leap: true })).toBe(
      "2025-07-25",
    );
    expect(fromLunar({ day: 1, month: 6, year: 2026, leap: true })).toBeNull();
  });
  it("phân biệt ngày Tết Việt Nam và Trung Quốc năm 1985", () => {
    expect(lunarDate(dateAt("1985-01-21"))).toEqual({
      day: 1,
      month: 1,
      year: 1985,
      leap: false,
    });
  });
  it("lặp lại ngày giỗ đúng âm lịch", () => {
    const event = { ...demo.events[0], lunar_day: 1, lunar_month: 1 };
    expect(upcoming([event], {}, 10, "2026-02-10").map((e) => e.date)).toEqual([
      "2026-02-17",
    ]);
  });
});
describe("Nhập xuất", () => {
  it("đọc lại JSON, CSV và bản GEDCOM cơ bản", () => {
    expect(
      parseImport("coi-nguon.json", JSON.stringify(makeSnapshot(demo))).members,
    ).toHaveLength(42);
    expect(
      parseImport("coi-nguon.csv", exportCsv(demo.people)).members,
    ).toHaveLength(42);
    expect(
      parseImport("coi-nguon.ged", exportGedcom(demo)).members,
    ).toHaveLength(42);
  });
  it("từ chối tệp có quan hệ tham chiếu sai", () => {
    expect(() =>
      parseImport(
        "sample.json",
        JSON.stringify({
          version: 1,
          members: [{ key: "a", full_name: "A" }],
          edges: [{ parent: "a", child: "b", relationship_type: "biological" }],
        }),
      ),
    ).toThrow("tham chiếu sai");
  });
});
