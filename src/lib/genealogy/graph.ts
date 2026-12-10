import type { Edge, Person } from "@/types/domain";

export function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function distances(start: string, edges: Edge[], upward = false) {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const from = upward ? edge.child_id : edge.parent_id;
    const to = upward ? edge.parent_id : edge.child_id;
    const list = adjacency.get(from) ?? [];
    list.push(to);
    adjacency.set(from, list);
  }
  const depth = new Map([[start, 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const adjacent of adjacency.get(queue[i]) ?? []) {
      if (depth.has(adjacent)) continue;
      depth.set(adjacent, depth.get(queue[i])! + 1);
      queue.push(adjacent);
    }
  }
  return depth;
}

export function generations(
  people: Person[],
  edges: Edge[],
  root: string | null,
) {
  const lineage = edges.filter((edge) =>
    ["biological", "adoptive", "unknown"].includes(edge.relationship_type),
  );
  const depth = root ? distances(root, lineage) : new Map<string, number>();
  return new Map(
    people.map((person) => [
      person.id,
      person.generation_override ??
        (depth.has(person.id) ? depth.get(person.id)! + 1 : null),
    ]),
  );
}

export function kinship(
  first: Person,
  second: Person,
  people: Person[],
  edges: Edge[],
  spouses: [string, string][] = [],
) {
  if (first.id === second.id)
    return {
      title: "Cùng một người",
      path: [first.id],
      common: null,
      steps: 0,
    };
  const biological = edges.filter(
    (edge) => edge.relationship_type === "biological",
  );
  const firstAncestors = distances(first.id, biological, true);
  const secondAncestors = distances(second.id, biological, true);
  const common =
    [...firstAncestors]
      .filter(([id]) => secondAncestors.has(id))
      .sort(
        ([a, depthA], [b, depthB]) =>
          depthA + secondAncestors.get(a)! - depthB - secondAncestors.get(b)!,
      )[0]?.[0] ?? null;
  const links = new Map<string, { to: string; label: string }[]>();
  function link(from: string, to: string, label: string) {
    const list = links.get(from) ?? [];
    list.push({ to, label });
    links.set(from, list);
  }
  for (const edge of edges) {
    link(edge.child_id, edge.parent_id, "cha/mẹ");
    link(edge.parent_id, edge.child_id, "con");
  }
  for (const [a, b] of spouses) {
    link(a, b, "phối ngẫu");
    link(b, a, "phối ngẫu");
  }
  const previous = new Map<string, string | null>([[first.id, null]]);
  const queue = [first.id];
  for (let i = 0; i < queue.length && !previous.has(second.id); i++) {
    for (const { to } of links.get(queue[i]) ?? []) {
      if (previous.has(to)) continue;
      previous.set(to, queue[i]);
      queue.push(to);
    }
  }
  const path: string[] = [];
  if (previous.has(second.id))
    for (
      let cursor: string | null = second.id;
      cursor;
      cursor = previous.get(cursor) ?? null
    )
      path.unshift(cursor);
  let title = path.length ? "Xem đường quan hệ" : "Chưa tìm thấy đường quan hệ";
  const up = firstAncestors.get(second.id),
    down = secondAncestors.get(first.id);
  if (up === 1)
    title =
      second.gender === "male"
        ? "Cha"
        : second.gender === "female"
          ? "Mẹ"
          : "Cha hoặc mẹ";
  if (up === 2) {
    const parents = biological.filter(
      (edge) =>
        edge.child_id === first.id &&
        biological.some(
          (other) =>
            other.child_id === edge.parent_id && other.parent_id === second.id,
        ),
    );
    const genders = new Set(
      parents.map(
        (edge) => people.find((person) => person.id === edge.parent_id)?.gender,
      ),
    );
    const side =
      genders.size === 1 && genders.has("male")
        ? " nội"
        : genders.size === 1 && genders.has("female")
          ? " ngoại"
          : "";
    title =
      (second.gender === "male"
        ? "Ông"
        : second.gender === "female"
          ? "Bà"
          : "Ông hoặc bà") + side;
  }
  if (down)
    title =
      down === 1
        ? "Con"
        : down === 2
          ? "Cháu"
          : down === 3
            ? "Chắt"
            : "Hậu duệ";
  if (
    common &&
    firstAncestors.get(common) === 1 &&
    secondAncestors.get(common) === 1
  ) {
    const a = new Set(
      biological
        .filter((edge) => edge.child_id === first.id)
        .map((edge) => edge.parent_id),
    );
    const b = new Set(
      biological
        .filter((edge) => edge.child_id === second.id)
        .map((edge) => edge.parent_id),
    );
    const shared = [...a].filter((id) => b.has(id)).length;
    const older =
      first.sibling_order &&
      second.sibling_order &&
      first.sibling_order !== second.sibling_order
        ? second.sibling_order < first.sibling_order
        : first.birth_year &&
            second.birth_year &&
            first.birth_year !== second.birth_year
          ? second.birth_year < first.birth_year
          : null;
    const name =
      older === null
        ? "Anh, chị hoặc em"
        : older
          ? second.gender === "female"
            ? "Chị"
            : second.gender === "male"
              ? "Anh"
              : "Anh hoặc chị"
          : "Em";
    title =
      name +
      (shared >= 2
        ? " ruột"
        : a.size >= 2 && b.size >= 2
          ? " cùng cha hoặc mẹ"
          : " (chung một cha/mẹ đã ghi nhận)");
  } else if (
    common &&
    firstAncestors.get(common) === 2 &&
    secondAncestors.get(common) === 2
  )
    title = "Anh chị em họ";
  else if (
    common &&
    firstAncestors.get(common) === 2 &&
    secondAncestors.get(common) === 1
  ) {
    const parents = biological
      .filter((edge) => edge.child_id === first.id)
      .filter((edge) =>
        biological.some(
          (parent) =>
            parent.child_id === edge.parent_id && parent.parent_id === common,
        ),
      );
    const parent =
      parents.length === 1
        ? people.find((p) => p.id === parents[0].parent_id)
        : undefined;
    if (parent?.gender === "male") {
      if (second.gender === "female") title = "Cô hoặc bác";
      if (second.gender === "male") {
        const older =
          parent.sibling_order &&
          second.sibling_order &&
          parent.sibling_order !== second.sibling_order
            ? second.sibling_order < parent.sibling_order
            : parent.birth_year &&
                second.birth_year &&
                parent.birth_year !== second.birth_year
              ? second.birth_year < parent.birth_year
              : null;
        title = older === null ? "Bác hoặc chú" : older ? "Bác" : "Chú";
      }
    }
    if (parent?.gender === "female") {
      if (second.gender === "male") title = "Cậu hoặc bác";
      if (second.gender === "female") title = "Dì hoặc bác";
    }
  }
  return {
    title,
    path,
    common,
    steps: common
      ? firstAncestors.get(common)! + secondAncestors.get(common)!
      : null,
  };
}

export function nearbyFamily(
  center: string,
  expanded: ReadonlySet<string>,
  children: ReadonlyMap<string, ReadonlySet<string>>,
  parents: ReadonlyMap<string, ReadonlySet<string>>,
  partners: ReadonlyMap<string, ReadonlySet<string>>,
) {
  if (!center) return new Set<string>();
  const queue = [center, ...(parents.get(center) ?? [])];
  const visible = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const person = queue[i];
    if (person !== center && !expanded.has(person)) continue;
    for (const relative of [
      ...(partners.get(person) ?? []),
      ...(children.get(person) ?? []),
    ]) {
      if (visible.has(relative)) continue;
      visible.add(relative);
      queue.push(relative);
    }
  }
  return visible;
}
