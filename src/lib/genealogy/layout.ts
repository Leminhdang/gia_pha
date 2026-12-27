import type { Dataset, Person } from "@/types/domain";
export type Box = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  person?: Person;
  /** Lineage colour: 0 for founders, 1…lineageTones for each branch of descendants. */
  tone?: number;
  /** Married into the clan: no recorded parents, but a partner with recorded parents. */
  inLaw?: boolean;
};
export const memberCardSize = { width: 256, height: 116 };
/** Room for the name beside the avatar. */
export const memberNameWidth = 162;
export const lineageTones = 6;
export type FamilyFrame = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: number;
  /** household: a couple drawn together; siblings: children whose parents are hidden. */
  kind: "household" | "siblings";
  memberIds?: string[];
  parentIds?: string[];
  unionId?: string;
  /** Puts the label in the corner away from the line that comes down from the parents. */
  align: "start" | "end";
};
export type Line = {
  id: string;
  source: string;
  target: string;
  type: string;
  tone: number;
  /** Union dots take each partner from its own side: "a" faces the first partner, "b" the second. */
  targetHandle?: "a" | "b";
};
export type Lineage = { id: string; label: string; tone: number };

const male = (person: Person) => (person.gender === "male" ? 0 : 1);
const byName = new Intl.Collator("vi");
function byOrder(a: Person, b: Person) {
  return (
    (a.sibling_order ?? Infinity) - (b.sibling_order ?? Infinity) ||
    (a.birth_year ?? Infinity) - (b.birth_year ?? Infinity) ||
    byName.compare(a.full_name, b.full_name) ||
    a.id.localeCompare(b.id)
  );
}
function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key) ?? [];
  list.push(value);
  map.set(key, list);
}

/**
 * Colours every member by the branch of the clan they descend from. The branch
 * is the first ancestor, walking down from the oldest recorded forebear along
 * the father's side, whose parents had more than one child. Spouses who married
 * in take the branch of their partner. Computed on the whole family so colours
 * stay the same when the view is filtered.
 */
function lineages(
  family: Map<string, Person>,
  edges: Dataset["edges"],
  pairs: string[][],
) {
  const parents = new Map<string, Person[]>();
  const children = new Map<string, Set<string>>();
  for (const edge of edges) {
    const parent = family.get(edge.parent_id);
    if (!parent || !family.has(edge.child_id)) continue;
    push(parents, edge.child_id, parent);
    const set = children.get(edge.parent_id) ?? new Set<string>();
    set.add(edge.child_id);
    children.set(edge.parent_id, set);
  }
  const spouses = new Map<string, string[]>();
  for (const pair of pairs)
    for (const id of pair)
      for (const other of pair) if (other !== id) push(spouses, id, other);
  function trunk(id: string) {
    const path = [id];
    const seen = new Set(path);
    for (let current = id; ;) {
      // Follow the parent born into the clan (a son-in-law has no recorded parents), then the father.
      const next = [...(parents.get(current) ?? [])].sort(
        (a, b) =>
          Number(parents.has(b.id)) - Number(parents.has(a.id)) ||
          male(a) - male(b) ||
          a.id.localeCompare(b.id),
      )[0];
      if (!next || seen.has(next.id)) break;
      seen.add(next.id);
      path.unshift(next.id);
      current = next.id;
    }
    return path;
  }
  const inLaw = new Set<string>();
  const heads = new Map<string, string | null>();
  for (const id of family.keys()) {
    let path = trunk(id);
    if (path.length === 1) {
      const partner = (spouses.get(id) ?? []).find((other) =>
        parents.has(other),
      );
      if (partner) {
        inLaw.add(id);
        path = trunk(partner);
      }
    }
    let head: string | null = null;
    for (let i = 1; i < path.length && !head; i++)
      if ((children.get(path[i - 1])?.size ?? 0) > 1) head = path[i];
    if (!head && path.length > 1) head = path[1];
    heads.set(id, head);
  }
  const tones = new Map<string, number>();
  for (const head of new Set(heads.values())) {
    if (!head || tones.has(head)) continue;
    const parent = trunk(head).at(-2);
    const siblings = [...(children.get(parent ?? "") ?? [head])]
      .map((id) => family.get(id)!)
      .sort(byOrder);
    siblings.forEach((sibling, i) =>
      tones.set(sibling.id, (i % lineageTones) + 1),
    );
  }
  return {
    inLaw,
    head: (id: string) => heads.get(id) ?? null,
    tone: (id: string) => tones.get(heads.get(id) ?? "") ?? 0,
  };
}

type Household = {
  key: string;
  parents: string[];
  children: Block[];
  owner: Block;
};
type Block = {
  id: string;
  anchor: Person;
  members: Person[];
  households: Household[];
  depth: number;
  span: number;
  tone: number;
};

export function layoutFamily(
  people: Person[],
  edges: Dataset["edges"],
  participants: Dataset["participants"],
  horizontal: boolean,
  familyPeople: Person[] = people,
) {
  const ids = new Set(people.map((p) => p.id));
  const byPerson = new Map(familyPeople.map((person) => [person.id, person]));
  for (const person of people) byPerson.set(person.id, person);
  const familyUnions = new Map<string, string[]>();
  const partners = new Map<string, string[]>();
  for (const { union_id, member_id } of participants) {
    if (byPerson.has(member_id)) push(familyUnions, union_id, member_id);
    if (ids.has(member_id)) push(partners, union_id, member_id);
  }
  const unionsByPair = new Map<string, string[]>();
  const keyForPair = (pair: Iterable<string>) => [...pair].sort().join(",");
  for (const [id, pair] of familyUnions)
    if (pair.length === 2) push(unionsByPair, keyForPair(pair), id);
  function unionForChild(parents: Set<string>, recorded: Set<string | null>) {
    if (recorded.size !== 1) return undefined;
    const [union] = recorded;
    if (union) return union;
    if (parents.size !== 2) return undefined;
    const candidates = unionsByPair.get(keyForPair(parents));
    return candidates?.length === 1 ? candidates[0] : undefined;
  }
  const lineage = lineages(
    byPerson,
    edges,
    [...familyUnions.values()].filter((pair) => pair.length === 2),
  );
  const links = edges.filter(
    (e) => ids.has(e.parent_id) && ids.has(e.child_id),
  );

  // Generation rows: the longest recorded line of descent above each member.
  const depth = new Map(people.map((p) => [p.id, 0]));
  const counts = new Map(people.map((p) => [p.id, 0]));
  const children = new Map<string, string[]>();
  for (const edge of links) {
    counts.set(edge.child_id, counts.get(edge.child_id)! + 1);
    push(children, edge.parent_id, edge.child_id);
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
  const born = new Set(links.map((edge) => edge.child_id));
  for (const pair of partners.values())
    for (const id of pair) {
      if (born.has(id)) continue;
      const spouseDepth = Math.max(...pair.map((member) => depth.get(member)!));
      const childDepth = Math.min(
        ...(children.get(id) ?? []).map((child) => depth.get(child)!),
      );
      if (spouseDepth < childDepth) depth.set(id, spouseDepth);
    }

  // Which household each visible member was born into, among visible parents.
  const visibleParents = new Map<string, Set<string>>();
  const visibleUnions = new Map<string, Set<string | null>>();
  for (const edge of links) {
    const set = visibleParents.get(edge.child_id) ?? new Set<string>();
    set.add(edge.parent_id);
    visibleParents.set(edge.child_id, set);
    const unions = visibleUnions.get(edge.child_id) ?? new Set();
    unions.add(edge.union_id);
    visibleUnions.set(edge.child_id, unions);
  }
  const home = new Map<string, { key: string; parents: string[] }>();
  for (const [child, set] of visibleParents) {
    const union = unionForChild(set, visibleUnions.get(child)!);
    const pair = union ? partners.get(union) : undefined;
    const together =
      visibleUnions.get(child)!.size === 1 &&
      pair &&
      [...set].every((id) => pair.includes(id));
    home.set(
      child,
      together
        ? { key: "u:" + union, parents: pair }
        : { key: "p:" + [...set].sort().join(","), parents: [...set] },
    );
  }

  // Households whose parents are filtered out, so their children still read as siblings.
  const hiddenHome = new Map<string, string>();
  const labels = new Map<string, string>();
  const frameParents = new Map<
    string,
    { parentIds: string[]; unionId?: string }
  >();
  {
    const parentIds = new Map<string, Set<string>>();
    const childUnions = new Map<string, Set<string | null>>();
    for (const edge of edges) {
      if (!ids.has(edge.child_id) || !byPerson.has(edge.parent_id)) continue;
      const set = parentIds.get(edge.child_id) ?? new Set<string>();
      set.add(edge.parent_id);
      parentIds.set(edge.child_id, set);
      const unions = childUnions.get(edge.child_id) ?? new Set();
      unions.add(edge.union_id);
      childUnions.set(edge.child_id, unions);
    }
    for (const [child, set] of parentIds) {
      const unionIds = childUnions.get(child)!;
      const union = unionForChild(set, unionIds);
      const group = union ? familyUnions.get(union) : undefined;
      const key = group?.length
        ? "children:" + union
        : "parents:" + [...set].sort().join(",");
      const names = (group ?? [...set])
        .map((id) => byPerson.get(id)!)
        .sort((a, b) => male(a) - male(b))
        .map((person) => person.full_name);
      hiddenHome.set(child, key);
      labels.set(key, "Con của " + names.join(" và "));
      frameParents.set(key, { parentIds: [...set], unionId: union });
    }
  }

  // Blocks: a member born into the visible tree, with the spouses who married in beside them.
  const blockOf = new Map<string, Block>();
  const blocks: Block[] = [];
  function block(anchor: Person, members: Person[]) {
    const created: Block = {
      id: anchor.id,
      anchor,
      members,
      households: [],
      depth: Math.max(...members.map((member) => depth.get(member.id)!)),
      span: 0,
      tone: lineage.tone(anchor.id),
    };
    for (const member of members) blockOf.set(member.id, created);
    blocks.push(created);
    return created;
  }
  const spousesOf = new Map<string, string[]>();
  for (const pair of partners.values())
    if (pair.length === 2) {
      push(spousesOf, pair[0], pair[1]);
      push(spousesOf, pair[1], pair[0]);
    }
  const sorted = [...people].sort(byOrder);
  for (const person of sorted) if (home.has(person.id)) block(person, [person]);
  const married = new Map<string, Person[]>();
  for (const person of sorted) {
    if (home.has(person.id)) continue;
    const partner = (spousesOf.get(person.id) ?? []).find((id) => home.has(id));
    if (partner) push(married, partner, person);
  }
  for (const [partner, spouses] of married) {
    const host = blockOf.get(partner)!;
    for (const spouse of spouses) blockOf.set(spouse.id, host);
    host.members =
      host.anchor.gender === "female"
        ? [...spouses.reverse(), host.anchor]
        : [host.anchor, ...spouses];
  }
  for (const person of sorted) {
    if (blockOf.has(person.id)) continue;
    // A founding couple: members without visible parents, joined through marriage.
    const group = [person];
    const seen = new Set([person.id]);
    for (let i = 0; i < group.length; i++)
      for (const id of spousesOf.get(group[i].id) ?? [])
        if (!seen.has(id) && !blockOf.has(id)) {
          seen.add(id);
          group.push(byPerson.get(id)!);
        }
    group.sort((a, b) => male(a) - male(b) || byOrder(a, b));
    block(group[0], group);
  }

  // Attach each household of children below the block of one parent, preferring the father.
  const households = new Map<string, Household>();
  for (const person of sorted) {
    const born = home.get(person.id);
    if (!born) continue;
    let household = households.get(born.key);
    if (!household) {
      const owner = born.parents
        .map((id) => byPerson.get(id)!)
        .sort(
          (a, b) =>
            male(a) - male(b) ||
            Number(blockOf.get(b.id)!.anchor === b) -
              Number(blockOf.get(a.id)!.anchor === a),
        )[0];
      household = {
        key: born.key,
        parents: born.parents,
        children: [],
        owner: blockOf.get(owner.id)!,
      };
      households.set(born.key, household);
      household.owner.households.push(household);
    }
    household.children.push(blockOf.get(person.id)!);
  }
  for (const item of blocks) {
    const position = (household: Household) =>
      Math.min(
        ...household.parents.map((id) => {
          const index = item.members.findIndex((member) => member.id === id);
          return index < 0 ? Infinity : index;
        }),
      );
    item.households.sort(
      (a, b) => position(a) - position(b) || a.key.localeCompare(b.key),
    );
  }

  const { width: personWidth, height: personHeight } = memberCardSize;
  const primary = horizontal ? 356 : 220;
  const card = horizontal ? personHeight : personWidth;
  const coupleGap = horizontal ? 16 : 20;
  const siblingGap = horizontal ? 26 : 36;
  const familyGap = horizontal ? 48 : 72;
  const rootGap = horizontal ? 76 : 112;
  const ownSpan = (item: Block) =>
    item.members.length * card + (item.members.length - 1) * coupleGap;
  const hasChildren = (item: Block) =>
    item.households.some((household) => household.children.length);
  const between = (a: Block, b: Block) =>
    hasChildren(a) || hasChildren(b) ? familyGap : siblingGap;
  function row(list: Block[]) {
    return list.reduce(
      (total, item, i) =>
        total + item.span + (i ? between(list[i - 1], item) : 0),
      0,
    );
  }
  const measured = new Set<Block>();
  function measure(item: Block) {
    if (measured.has(item)) return;
    measured.add(item);
    for (const household of item.households)
      household.children.forEach(measure);
    item.span = Math.max(
      ownSpan(item),
      row(item.households.flatMap((h) => h.children)),
    );
  }

  const boxes: Box[] = [];
  const frames: FamilyFrame[] = [];
  const placed = new Set<Block>();
  const childCount = new Map<string, Set<string>>();
  for (const edge of edges)
    if (byPerson.has(edge.child_id) && byPerson.has(edge.parent_id)) {
      const set = childCount.get(edge.parent_id) ?? new Set<string>();
      set.add(edge.child_id);
      childCount.set(edge.parent_id, set);
    }
  function place(item: Block, start: number, parentDepth: number) {
    if (placed.has(item)) return;
    placed.add(item);
    const level = Math.max(item.depth, parentDepth + 1);
    const span = ownSpan(item);
    const first = start + (item.span - span) / 2;
    const line = level * primary;
    item.members.forEach((person, i) => {
      const side = first + i * (card + coupleGap);
      boxes.push({
        id: person.id,
        x: horizontal ? line : side,
        y: horizontal ? side : line,
        width: personWidth,
        height: personHeight,
        person,
        tone: item.tone,
        inLaw: lineage.inLaw.has(person.id),
      });
    });
    if (item.members.length > 1) {
      const kids = new Set(
        item.members.flatMap((member) => [
          ...(childCount.get(member.id) ?? []),
        ]),
      );
      frames.push({
        id: "household:" + item.id,
        label:
          "Gia đình " +
          item.anchor.full_name +
          (kids.size ? " · " + kids.size + " con" : ""),
        x: (horizontal ? line : first) - 12,
        y: (horizontal ? first : line) - 32,
        width: (horizontal ? personWidth : span) + 24,
        height: (horizontal ? span : personHeight) + 44,
        tone: item.tone,
        kind: "household",
        memberIds: item.members.map((member) => member.id),
        align: !horizontal && item.members[0] === item.anchor ? "end" : "start",
      });
    }
    const list = item.households.flatMap((household) => household.children);
    let cursor = start + (item.span - row(list)) / 2;
    list.forEach((child, i) => {
      if (i) cursor += between(list[i - 1], child);
      place(child, cursor, level);
      cursor += child.span;
    });
  }

  // Lay out every tree side by side, keeping siblings with hidden parents together.
  const owned = new Set(
    blocks.flatMap((item) =>
      item.households.flatMap((household) => household.children),
    ),
  );
  const tops = blocks
    .filter((item) => !owned.has(item))
    .sort(
      (a, b) =>
        a.depth - b.depth ||
        (hiddenHome.get(a.anchor.id) ?? "").localeCompare(
          hiddenHome.get(b.anchor.id) ?? "",
        ) ||
        byOrder(a.anchor, b.anchor),
    );
  // Blocks only reachable through a cycle in the records are laid out as their own trees.
  for (const item of blocks) if (owned.has(item)) measure(item);
  for (const item of tops) measure(item);
  let cursor = 0;
  let previous: string | undefined;
  const groups: { key: string; blocks: Block[] }[] = [];
  for (const item of [...tops, ...blocks]) {
    if (placed.has(item)) continue;
    const key = hiddenHome.get(item.anchor.id);
    if (placed.size) cursor += key && key === previous ? familyGap : rootGap;
    place(item, cursor, -1);
    cursor += item.span;
    if (key && key === previous) groups.at(-1)!.blocks.push(item);
    else if (key) groups.push({ key, blocks: [item] });
    previous = key;
  }
  const boxOf = new Map(boxes.map((b) => [b.id, b]));
  for (const group of groups) {
    const members = group.blocks.flatMap((item) => item.members);
    if (group.blocks.length < 2) continue;
    const cards = members.map((member) => boxOf.get(member.id)!);
    const left = Math.min(...cards.map((b) => b.x));
    const top = Math.min(...cards.map((b) => b.y));
    const right = Math.max(...cards.map((b) => b.x + b.width));
    const bottom = Math.max(...cards.map((b) => b.y + b.height));
    const nested = group.blocks.some((item) => item.members.length > 1);
    const pad = nested ? 24 : 12;
    const head = nested ? 58 : 32;
    frames.unshift({
      id: "siblings:" + group.key,
      label: labels.get(group.key)!,
      x: left - pad,
      y: top - head,
      width: right - left + pad * 2,
      height: bottom - top + head + pad,
      tone: group.blocks[0].tone,
      kind: "siblings",
      ...frameParents.get(group.key),
      align: "start",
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
    const tone = households.get("u:" + union)?.owner ?? blockOf.get(a.id)!;
    const first = horizontal ? (a.y <= b.y ? a : b) : a.x <= b.x ? a : b;
    for (const person of [a, b])
      lines.push({
        id: union + person.id,
        source: person.id,
        target: box.id,
        type: "union",
        tone: tone.tone,
        targetHandle: person === first ? "a" : "b",
      });
  }
  const unionIds = new Set(
    boxes.filter((box) => !box.person).map((box) => box.id),
  );
  for (const edge of links) {
    const parentHome = home.get(edge.child_id);
    const linked = edge.union_id
      ? "u:" + edge.union_id
      : (parentHome?.key ?? "");
    const source = unionIds.has(linked) ? linked : edge.parent_id;
    const id = source + ":" + edge.child_id + ":" + edge.relationship_type;
    lines.push({
      id,
      source,
      target: edge.child_id,
      type: edge.relationship_type,
      tone: byId.get(edge.child_id)!.tone ?? 0,
    });
  }

  const shown = new Map<number, Lineage>();
  for (const item of blocks) {
    const head = lineage.head(item.anchor.id);
    if (!head || !item.tone || shown.has(item.tone)) continue;
    shown.set(item.tone, {
      id: head,
      label: "Nhánh " + byPerson.get(head)!.full_name,
      tone: item.tone,
    });
  }
  return {
    boxes,
    frames,
    lines: [...new Map(lines.map((line) => [line.id, line])).values()],
    lineages: [...shown.values()].sort((a, b) => a.tone - b.tone),
  };
}
