import type { Dataset, Person } from "@/types/domain";
export type Box = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  person?: Person;
};
export const memberCardSize = { width: 216, height: 96 };
export type FamilyFrame = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: number;
};
export type Line = { id: string; source: string; target: string; type: string };
export function layoutFamily(
  people: Person[],
  edges: Dataset["edges"],
  participants: Dataset["participants"],
  horizontal: boolean,
  familyPeople: Person[] = people,
) {
  const ids = new Set(people.map((p) => p.id));
  const byPerson = new Map(familyPeople.map((person) => [person.id, person]));
  const relativesByUnion = new Map<string, string[]>();
  const partners = new Map<string, string[]>();
  for (const { union_id, member_id } of participants) {
    if (byPerson.has(member_id)) {
      const relatives = relativesByUnion.get(union_id) ?? [];
      relatives.push(member_id);
      relativesByUnion.set(union_id, relatives);
    }
    if (!ids.has(member_id)) continue;
    const list = partners.get(union_id) ?? [];
    list.push(member_id);
    partners.set(union_id, list);
  }
  const links = edges.filter(
    (e) => ids.has(e.parent_id) && ids.has(e.child_id),
  );
  const depth = new Map(people.map((p) => [p.id, 0]));
  const counts = new Map(people.map((p) => [p.id, 0]));
  const children = new Map<string, string[]>();
  for (const edge of links) {
    counts.set(edge.child_id, counts.get(edge.child_id)! + 1);
    const list = children.get(edge.parent_id) ?? [];
    list.push(edge.child_id);
    children.set(edge.parent_id, list);
  }
  const roots = people.filter((p) => !counts.get(p.id)).map((p) => p.id);
  for (let i = 0; i < roots.length; i++) {
    const id = roots[i];
    for (const child of children.get(id) ?? []) {
      depth.set(child, Math.max(depth.get(child)!, depth.get(id)! + 1));
      counts.set(child, counts.get(child)! - 1);
      if (!counts.get(child)) roots.push(child);
    }
  }
  // Align a spouse without recorded parents or children of their own with the documented lineage.
  for (const pair of partners.values())
    for (const id of pair) {
      if (links.some((edge) => edge.child_id === id)) continue;
      const spouseDepth = Math.max(...pair.map((member) => depth.get(member)!));
      const childDepth = Math.min(
        ...(children.get(id) ?? []).map((child) => depth.get(child)!),
      );
      if (spouseDepth < childDepth) depth.set(id, spouseDepth);
    }
  const order = new Map<string, number>();
  const boxes: Box[] = [];
  const frames: FamilyFrame[] = [];
  const { width: personWidth, height: personHeight } = memberCardSize;
  const primary = horizontal ? 312 : 188;
  const secondary = horizontal ? 152 : 254;
  const byDepth = new Map<number, Person[]>();
  for (const p of people) {
    const d = depth.get(p.id)!;
    const row = byDepth.get(d) ?? [];
    row.push(p);
    byDepth.set(d, row);
  }
  const max = Math.max(0, ...Array.from(byDepth.values(), (row) => row.length));
  const parentIds = new Map<string, Set<string>>();
  const childUnions = new Map<string, Set<string | null>>();
  for (const edge of edges) {
    if (!ids.has(edge.child_id) || !byPerson.has(edge.parent_id)) continue;
    const parents = parentIds.get(edge.child_id) ?? new Set<string>();
    parents.add(edge.parent_id);
    parentIds.set(edge.child_id, parents);
    const unions = childUnions.get(edge.child_id) ?? new Set<string | null>();
    unions.add(edge.union_id);
    childUnions.set(edge.child_id, unions);
  }
  const household = new Map<string, string>();
  const labels = new Map<string, string>();
  for (const [child, parents] of parentIds) {
    const unionIds = childUnions.get(child)!;
    const [union] = unionIds;
    const parentGroup =
      unionIds.size === 1 && union ? relativesByUnion.get(union) : undefined;
    const key = parentGroup?.length
      ? "children:" + union
      : "parents:" + [...parents].sort().join(",");
    const names = (parentGroup ?? [...parents]).map(
      (id) => byPerson.get(id)!.full_name,
    );
    household.set(child, key);
    labels.set(
      key,
      (parentGroup ? "Gia đình " : "Con của ") + names.join(" và "),
    );
  }
  const paired = new Map<string, Set<string>>();
  for (const pair of partners.values())
    if (pair.length === 2)
      for (const [a, b] of [pair, [pair[1], pair[0]]]) {
        const set = paired.get(a) ?? new Set<string>();
        set.add(b);
        paired.set(a, set);
      }
  for (const [d, row] of [...byDepth].sort(([a], [b]) => a - b)) {
    function anchor(p: Person) {
      const previous = [...(parentIds.get(p.id) ?? [])].flatMap((id) =>
        order.has(id) ? [order.get(id)!] : [],
      );
      return previous.length
        ? previous.reduce((a, b) => a + b, 0) / previous.length
        : Infinity;
    }
    row.sort(
      (a, b) =>
        anchor(a) - anchor(b) ||
        (a.sibling_order ?? Infinity) - (b.sibling_order ?? Infinity) ||
        a.full_name.localeCompare(b.full_name, "vi"),
    );
    const pool = new Map(row.map((p) => [p.id, p]));
    const groups = new Map<string, Person[]>();
    for (const person of row) {
      if (!pool.delete(person.id)) continue;
      const spouses = [person];
      for (let i = 0; i < spouses.length; i++) {
        for (const spouse of paired.get(spouses[i].id) ?? []) {
          const match = pool.get(spouse);
          if (!match) continue;
          spouses.push(match);
          pool.delete(spouse);
        }
      }
      const known = new Set(
        spouses.flatMap((member) => {
          const key = household.get(member.id);
          return key ? [key] : [];
        }),
      );
      const [sharedHousehold] = known;
      const couple =
        "couple:" +
        spouses
          .map((member) => member.id)
          .sort()
          .join(",");
      if (!known.size && spouses.length > 1) {
        labels.set(
          couple,
          "Gia đình " + spouses.map((member) => member.full_name).join(" và "),
        );
      }
      for (const member of spouses) {
        const key =
          household.get(member.id) ??
          (known.size === 1
            ? sharedHousehold
            : known.size === 0
              ? couple
              : member.id);
        const group = groups.get(key) ?? [];
        group.push(member);
        groups.set(key, group);
      }
    }
    let index = 0;
    for (const [key, group] of groups) {
      const firstSide = (index + (max - row.length) / 2) * secondary;
      for (const person of group) {
        const side = (index++ + (max - row.length) / 2) * secondary;
        order.set(person.id, side);
        boxes.push({
          id: person.id,
          x: horizontal ? d * primary : side,
          y: horizontal ? side : d * primary,
          width: personWidth,
          height: personHeight,
          person,
        });
      }
      const label = labels.get(key);
      if (!label || group.length < 2) continue;
      const span = (group.length - 1) * secondary;
      frames.push({
        id: d + ":" + key,
        label,
        x: (horizontal ? d * primary : firstSide) - 12,
        y: (horizontal ? firstSide : d * primary) - 32,
        width: personWidth + 24 + (horizontal ? 0 : span),
        height: personHeight + 44 + (horizontal ? span : 0),
        tone: frames.length % 3,
      });
    }
  }
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const lines: Line[] = [];
  for (const [union, pair] of partners) {
    if (pair.length !== 2) continue;
    const [a, b] = pair.map((id) => byId.get(id)!);
    const x = (a.x + a.width / 2 + b.x + b.width / 2) / 2;
    const y = (a.y + a.height / 2 + b.y + b.height / 2) / 2;
    // Reserve union anchors between same-generation partners, offset toward the next generation.
    const box = {
      id: "u:" + union,
      x: horizontal ? Math.max(a.x, b.x) + a.width + 20 : x - 5,
      y: horizontal ? y - 5 : Math.max(a.y, b.y) + a.height + 20,
      width: 10,
      height: 10,
    };
    boxes.push(box);
    for (const person of pair)
      lines.push({
        id: union + person,
        source: person,
        target: box.id,
        type: "union",
      });
  }
  const unionIds = new Set(
    boxes.filter((box) => !box.person).map((box) => box.id),
  );
  for (const edge of links) {
    const linked = edge.union_id ? "u:" + edge.union_id : "";
    const source = unionIds.has(linked) ? linked : edge.parent_id;
    const id = source + ":" + edge.child_id + ":" + edge.relationship_type;
    lines.push({
      id,
      source,
      target: edge.child_id,
      type: edge.relationship_type,
    });
  }
  return {
    boxes,
    frames,
    lines: [...new Map(lines.map((line) => [line.id, line])).values()],
  };
}
