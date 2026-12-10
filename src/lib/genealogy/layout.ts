import type { Dataset, Person } from "@/types/domain";
export type Box = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  person?: Person;
};
export type Line = { id: string; source: string; target: string; type: string };
export function layoutFamily(
  people: Person[],
  edges: Dataset["edges"],
  participants: Dataset["participants"],
  horizontal: boolean,
) {
  const ids = new Set(people.map((p) => p.id));
  const partners = new Map<string, string[]>();
  for (const { union_id, member_id } of participants) {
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
  const personWidth = 196,
    personHeight = 90;
  const primary = horizontal ? 278 : 174;
  const secondary = horizontal ? 124 : 230;
  const byDepth = new Map<number, Person[]>();
  for (const p of people) {
    const d = depth.get(p.id)!;
    const row = byDepth.get(d) ?? [];
    row.push(p);
    byDepth.set(d, row);
  }
  const max = Math.max(0, ...Array.from(byDepth.values(), (row) => row.length));
  const parentIds = new Map<string, string[]>();
  for (const e of links) {
    const list = parentIds.get(e.child_id) ?? [];
    list.push(e.parent_id);
    parentIds.set(e.child_id, list);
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
      const previous = (parentIds.get(p.id) ?? []).flatMap((id) =>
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
    const grouped: Person[] = [];
    for (const person of row) {
      if (!pool.delete(person.id)) continue;
      grouped.push(person);
      const queue = [person.id];
      for (let i = 0; i < queue.length; i++)
        for (const spouse of paired.get(queue[i]) ?? []) {
          const match = pool.get(spouse);
          if (match) {
            grouped.push(match);
            pool.delete(spouse);
            queue.push(spouse);
          }
        }
    }
    grouped.forEach((person, i) => {
      const side = (i + (max - grouped.length) / 2) * secondary;
      order.set(person.id, side);
      boxes.push({
        id: person.id,
        x: horizontal ? d * primary : side,
        y: horizontal ? side : d * primary,
        width: personWidth,
        height: personHeight,
        person,
      });
    });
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
    lines: [...new Map(lines.map((line) => [line.id, line])).values()],
  };
}
