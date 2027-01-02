"use client";
import {
  memo,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  ViewportPortal,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Download,
  Expand,
  Focus,
  GitBranch,
  Link2,
  Maximize2,
  Plus,
  Search,
  SlidersHorizontal,
  TreeDeciduous,
  X,
} from "lucide-react";
import {
  distances,
  generations,
  nearbyFamily,
  normalizeName,
} from "@/lib/genealogy/graph";
import { fitLabel, fitName } from "@/lib/genealogy/card-name";
import {
  layoutFamily,
  memberCardSize,
  memberNameWidth,
} from "@/lib/genealogy/layout";
import { downloadGraph, latinCrossPath } from "@/lib/genealogy/export-graph";
import type { DataFor, Person } from "@/types/domain";
import { Avatar, life, statusNames, Empty } from "./common";
import { ActionForm } from "./forms";
import { TreePersonDialog } from "./tree-person-dialog";
import {
  TreeRelativeDialog,
  type RelativeDraft,
  type RelativeTarget,
} from "./tree-relative-dialog";
import "@xyflow/react/dist/style.css";

type TreeData = DataFor<
  "people" | "edges" | "branches" | "participants" | "memberEvents"
>;
type MemberNode = Node<
  {
    person: Person;
    generation: number | null;
    branch: string;
    horizontal: boolean;
    hit: boolean;
    active: boolean;
    branchMode: boolean;
    centered: boolean;
    tone: number;
    inLaw: boolean;
    childControl?: { label: string; open: boolean; toggle: () => void };
  },
  "member"
>;
function MemberCard({ data }: NodeProps<MemberNode>) {
  const {
    person,
    generation,
    branch,
    horizontal,
    hit,
    active,
    branchMode,
    centered,
    tone,
    inLaw,
    childControl,
  } = data;
  return (
    <div
      data-tone={tone}
      className={
        "flow-card " +
        person.gender +
        (hit ? " hit" : "") +
        (active ? " active" : "") +
        (centered ? " centered" : "") +
        (branchMode ? " path-card" : "")
      }
    >
      <Handle
        type="target"
        position={horizontal ? Position.Left : Position.Top}
        className="flow-handle"
      />
      {person.living_status === "deceased" && (
        <span
          className="flow-deceased"
          role="img"
          aria-label="Đã mất"
          title="Đã mất"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={latinCrossPath} />
          </svg>
        </span>
      )}
      <div className="flow-info">
        <Avatar person={person} />
        <div>
          {person.saint_name && (
            <span className="flow-saint" title={person.saint_name}>
              {person.saint_name}
            </span>
          )}
          <strong
            title={person.full_name}
            style={{
              fontSize: fitName(person.full_name, memberNameWidth).font,
            }}
          >
            {person.full_name}
          </strong>
          <small>{life(person) || statusNames[person.living_status]}</small>
        </div>
      </div>
      <div className="flow-meta">
        <span className="flow-generation">
          {generation ? "Đời " + generation : "Chưa rõ đời"}
        </span>
        {inLaw && (
          <span className="flow-inlaw" title="Kết hôn vào dòng họ">
            {person.gender === "female"
              ? "Dâu"
              : person.gender === "male"
                ? "Rể"
                : "Phối ngẫu"}
          </span>
        )}
        {branch && !childControl && (
          <span className="flow-branch" title={branch}>
            {branch}
          </span>
        )}
        {childControl && (
          <button
            type="button"
            className="flow-children nodrag nopan"
            aria-label={childControl.label + " của " + person.full_name}
            aria-expanded={childControl.open}
            onClick={(event) => {
              event.stopPropagation();
              childControl.toggle();
            }}
          >
            <ChevronDown size={13} /> {childControl.label}
          </button>
        )}
      </div>
      <Handle
        type="source"
        position={horizontal ? Position.Right : Position.Bottom}
        className="flow-handle"
      />
    </div>
  );
}
type UnionBox = Node<
  {
    horizontal: boolean;
    addChild?: { label: string; open: () => void };
  },
  "union"
>;
function UnionNode({ data }: NodeProps<UnionBox>) {
  return (
    <div
      className="union-dot"
      title={data.addChild?.label ?? "Liên kết gia đình"}
    >
      {data.addChild && (
        <button
          className="union-add-child nodrag nopan"
          type="button"
          aria-label={data.addChild.label}
          onClick={(event) => {
            event.stopPropagation();
            data.addChild?.open();
          }}
        >
          <Plus size={12} />
        </button>
      )}
      <Handle
        id="a"
        type="target"
        position={data.horizontal ? Position.Top : Position.Left}
      />
      <Handle
        id="b"
        type="target"
        position={data.horizontal ? Position.Bottom : Position.Right}
      />
      <Handle
        type="source"
        position={data.horizontal ? Position.Right : Position.Bottom}
      />
    </div>
  );
}
const nodeTypes = { member: memo(MemberCard), union: memo(UnionNode) };
type Mode = "nearby" | "all" | "ancestors" | "descendants" | "branch";

function Graph({
  data,
  focusId,
  sample,
}: {
  data: TreeData;
  focusId?: string;
  sample: boolean;
}) {
  const people = useMemo(
    () => data.people.filter((p) => !p.deleted_at),
    [data.people],
  );
  const root = people.find(
    (person) => person.id === data.family.root_member_id,
  );
  const defaultCenter = root?.id ?? people[0]?.id ?? "";
  const initialFocus =
    focusId && people.some((person) => person.id === focusId) ? focusId : "";
  const [selected, setSelected] = useState(initialFocus);
  const [centerId, setCenterId] = useState(initialFocus || defaultCenter);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [drawer, setDrawer] = useState(Boolean(focusId));
  const [editing, setEditing] = useState<string | null>(null);
  const [relative, setRelative] = useState<RelativeDraft | null>(null);
  const [horizontal, setHorizontal] = useState(false);
  const [mode, setMode] = useState<Mode>("nearby");
  const [branch, setBranch] = useState("");
  const [level, setLevel] = useState("");
  const [search, setSearch] = useState("");
  const [folds, setFolds] = useState<string[]>([]);
  const [highlight, setHighlight] = useState(false);
  const [exportAll, setExportAll] = useState(false);
  const [error, setError] = useState("");
  const [full, setFull] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const flow = useReactFlow();
  const person = people.find((p) => p.id === selected);
  const editedPerson = people.find((p) => p.id === editing);
  const gen = useMemo(
    () => generations(people, data.edges, data.family.root_member_id),
    [people, data.edges, data.family.root_member_id],
  );
  const ancestry = useMemo(
    () =>
      selected
        ? distances(selected, data.edges, true)
        : new Map<string, number>(),
    [selected, data.edges],
  );
  const descendants = useMemo(
    () =>
      selected ? distances(selected, data.edges) : new Map<string, number>(),
    [selected, data.edges],
  );
  const kin = useMemo(() => {
    const ids = new Set(people.map((p) => p.id));
    const children = new Map<string, Set<string>>();
    const parents = new Map<string, Set<string>>();
    const partners = new Map<string, Set<string>>();
    const unions = new Map<string, string[]>();
    function add(map: Map<string, Set<string>>, from: string, to: string) {
      const list = map.get(from) ?? new Set<string>();
      list.add(to);
      map.set(from, list);
    }
    for (const { parent_id: parent, child_id: child } of data.edges) {
      if (!ids.has(parent) || !ids.has(child)) continue;
      add(children, parent, child);
      add(parents, child, parent);
    }
    for (const { union_id: union, member_id: member } of data.participants) {
      if (!ids.has(member)) continue;
      const members = unions.get(union) ?? [];
      members.push(member);
      unions.set(union, members);
    }
    for (const pair of unions.values()) {
      if (pair.length !== 2) continue;
      add(partners, pair[0], pair[1]);
      add(partners, pair[1], pair[0]);
    }
    return { children, parents, partners };
  }, [people, data.edges, data.participants]);
  const center =
    people.find((member) => member.id === centerId)?.id ?? defaultCenter;
  const nearby = useMemo(
    () =>
      nearbyFamily(center, expanded, kin.children, kin.parents, kin.partners),
    [center, expanded, kin],
  );
  const query = normalizeName(useDeferredValue(search));
  const matches = useMemo(
    () => (query ? people.filter((p) => p.normalized_name.includes(query)) : []),
    [people, query],
  );
  const visible = useMemo(() => {
    const folded = new Set<string>();
    for (const id of folds)
      for (const child of distances(id, data.edges).keys())
        if (id !== child) folded.add(child);
    const allowed = new Set<string>();
    if (mode !== "all" && selected) {
      if (mode === "ancestors" || mode === "branch")
        for (const id of ancestry.keys()) allowed.add(id);
      if (mode === "descendants" || mode === "branch")
        for (const id of descendants.keys()) allowed.add(id);
      if (mode === "branch") {
        const linked = new Set(
          data.participants
            .filter((p) => allowed.has(p.member_id))
            .map((p) => p.union_id),
        );
        for (const p of data.participants)
          if (linked.has(p.union_id)) allowed.add(p.member_id);
      }
    }
    return people.filter(
      (p) =>
        (mode === "nearby" ? nearby.has(p.id) : !folded.has(p.id)) &&
        (!branch || p.branch_id === branch) &&
        (!level || gen.get(p.id) === Number(level)) &&
        (!allowed.size || allowed.has(p.id)),
    );
  }, [
    people,
    folds,
    nearby,
    branch,
    level,
    mode,
    selected,
    ancestry,
    descendants,
    data.edges,
    data.participants,
    gen,
  ]);
  const layout = useMemo(
    () =>
      layoutFamily(visible, data.edges, data.participants, horizontal, people),
    [visible, data.edges, data.participants, horizontal, people],
  );
  const writable = !sample && data.role !== "viewer";
  const byPerson = useMemo(
    () => new Map(people.map((member) => [member.id, member])),
    [people],
  );
  const unionTargets = useMemo(() => {
    const targets = new Map<string, RelativeTarget>();
    const unionMembers = new Map<string, string[]>();
    for (const participant of data.participants) {
      if (!byPerson.has(participant.member_id)) continue;
      const members = unionMembers.get(participant.union_id) ?? [];
      members.push(participant.member_id);
      unionMembers.set(participant.union_id, members);
    }
    for (const [id, memberIds] of unionMembers) {
      if (memberIds.length !== 2) continue;
      targets.set(id, {
        id,
        memberIds,
        label: memberIds
          .map((member) => byPerson.get(member)!.full_name)
          .join(" và "),
      });
    }
    return targets;
  }, [byPerson, data.participants]);
  const targetsByMember = useMemo(() => {
    const targets = new Map<string, RelativeTarget[]>();
    for (const target of unionTargets.values())
      for (const id of target.memberIds)
        targets.set(id, [...(targets.get(id) ?? []), target]);
    return targets;
  }, [unionTargets]);
  function couplesAmong(memberIds: string[]) {
    const members = new Set(memberIds);
    return [
      ...new Set(memberIds.flatMap((id) => targetsByMember.get(id) ?? [])),
    ].filter((target) => target.memberIds.every((id) => members.has(id)));
  }
  const addChild = useCallback((targets: RelativeTarget[]) => {
    if (targets.length) setRelative({ relation: "child", targets });
  }, []);
  function addSpouse(member: Person) {
    setRelative({
      relation: "spouse",
      targets: [
        { id: member.id, memberIds: [member.id], label: member.full_name },
      ],
    });
  }
  function frameTargets(
    frame: (typeof layout.frames)[number],
  ): RelativeTarget[] {
    if (frame.memberIds) return couplesAmong(frame.memberIds);
    const recorded = frame.unionId && unionTargets.get(frame.unionId);
    if (recorded) return [recorded];
    if (frame.parentIds?.length === 2) return couplesAmong(frame.parentIds);
    if (frame.parentIds?.length === 1) {
      const parent = byPerson.get(frame.parentIds[0]);
      if (parent)
        return [
          { id: parent.id, memberIds: [parent.id], label: parent.full_name },
        ];
    }
    return [];
  }
  const fit = useCallback(
    (view: Mode) => {
      setTimeout(
        () =>
          void flow.fitView({
            padding: 0.15,
            duration: 350,
            minZoom: view === "nearby" ? 0.5 : 0.03,
            maxZoom: 1,
          }),
        50,
      );
    },
    [flow],
  );
  // Cards without the search, selection and highlight marks, so those only touch the cards they change.
  const cards = useMemo(() => {
    const branches = new Map(data.branches.map((b) => [b.id, b.name]));
    function childControl(id: string) {
      if (mode !== "nearby" || id === center) return;
      const open = expanded.has(id);
      const count = [...(kin.children.get(id) ?? [])].filter(
        (child) => !nearby.has(child),
      ).length;
      if (!open && !count) return;
      return {
        open,
        label: open ? "Thu gọn con" : "Mở " + count + " người con",
        toggle: () => {
          setExpanded((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
          fit(mode);
        },
      };
    }
    return layout.boxes.map((box): MemberNode | UnionBox => {
      const position = { x: box.x, y: box.y };
      if (box.person)
        return {
          id: box.id,
          type: "member",
          position,
          width: box.width,
          height: box.height,
          ariaLabel: box.person.full_name,
          data: {
            person: box.person,
            generation: gen.get(box.id) ?? null,
            branch: branches.get(box.person.branch_id ?? "") ?? "",
            horizontal,
            hit: false,
            active: false,
            centered: mode === "nearby" && box.id === center,
            tone: box.tone ?? 0,
            inLaw: Boolean(box.inLaw),
            childControl: childControl(box.id),
            branchMode: false,
          },
        };
      const union = writable ? unionTargets.get(box.id.slice(2)) : undefined;
      return {
        id: box.id,
        type: "union",
        position,
        width: 10,
        height: 10,
        data: {
          horizontal,
          addChild: union && {
            label: "Thêm con cho " + union.label,
            open: () => addChild([union]),
          },
        },
        selectable: false,
        focusable: false,
      };
    });
  }, [
    data.branches,
    layout,
    gen,
    horizontal,
    mode,
    center,
    expanded,
    nearby,
    kin,
    writable,
    unionTargets,
    addChild,
    fit,
  ]);
  const nodes = useMemo(
    () =>
      cards.map((node) => {
        if (node.type !== "member") return node;
        const hit = Boolean(
          query && node.data.person.normalized_name.includes(query),
        );
        const active = selected === node.id;
        const branchMode =
          highlight && (ancestry.has(node.id) || descendants.has(node.id));
        return hit || active || branchMode
          ? { ...node, data: { ...node.data, hit, active, branchMode } }
          : node;
      }),
    [cards, query, selected, highlight, ancestry, descendants],
  );
  const edges = useMemo(
    () =>
      layout.lines.map((line): Edge => {
        const path =
          highlight &&
          ((ancestry.has(line.source) && ancestry.has(line.target)) ||
            (descendants.has(line.source) && descendants.has(line.target)));
        return {
          ...line,
          type: "smoothstep",
          style: {
            stroke: path ? "#b99553" : `var(--tone-${line.tone})`,
            strokeOpacity: path || line.type !== "union" ? 1 : 0.7,
            strokeWidth: path ? 3 : 2,
            strokeDasharray: ["biological", "union"].includes(line.type)
              ? undefined
              : "5 4",
          },
        };
      }),
    [layout, highlight, ancestry, descendants],
  );
  function showNearby(id: string) {
    setCenterId(id);
    setMode("nearby");
    setExpanded(new Set());
    setBranch("");
    setLevel("");
    fit("nearby");
  }
  function focus(id: string) {
    setSearch("");
    setSelected(id);
    setDrawer(true);
    const box = layout.boxes.find((b) => b.id === id);
    if (box)
      void flow.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
        zoom: 1.08,
        duration: 450,
      });
    else if (mode === "nearby") showNearby(id);
    else {
      setBranch("");
      setLevel("");
      setMode("all");
      setFolds([]);
      setTimeout(() => {
        const node = flow.getNode(id);
        if (node)
          void flow.setCenter(
            node.position.x + memberCardSize.width / 2,
            node.position.y + memberCardSize.height / 2,
            {
              zoom: 1.08,
              duration: 450,
            },
          );
      }, 100);
    }
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setFull(false);
      } else if (shell.current?.requestFullscreen) {
        await shell.current.requestFullscreen();
        setFull(true);
      } else setFull(!full);
    } catch {
      setFull(!full);
    }
  }

  return (
    <div
      className={`tree-shell panel ${full ? "tree-full" : ""}`}
      ref={shell}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setDrawer(false);
          setFull(false);
        }
      }}
    >
      <div className="graph-toolbar">
        <div className="segmented" aria-label="Hướng cây">
          <button
            aria-pressed={!horizontal}
            onClick={() => {
              setHorizontal(false);
              fit(mode);
            }}
          >
            <ArrowDown size={16} /> Dọc
          </button>
          <button
            aria-pressed={horizontal}
            onClick={() => {
              setHorizontal(true);
              fit(mode);
            }}
          >
            <ArrowRight size={16} /> Ngang
          </button>
        </div>
        <select
          aria-label="Chế độ xem gia phả"
          value={mode}
          onChange={(e) => {
            const view = e.target.value as Mode;
            setMode(view);
            if (view !== "all" && view !== "nearby" && !selected)
              setSelected(center);
            fit(view);
          }}
        >
          <option value="nearby">Gia đình gần</option>
          <option value="all">Toàn bộ gia phả</option>
          <option value="ancestors">Tổ tiên</option>
          <option value="descendants">Hậu duệ</option>
          <option value="branch">Nhánh đang chọn</option>
        </select>
        <details className="graph-filters">
          <summary className="button secondary">
            <SlidersHorizontal size={15} /> Lọc
          </summary>
          <div className="switch-pop">
            <select
              aria-label="Lọc chi họ"
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                fit(mode);
              }}
            >
              <option value="">Mọi chi họ</option>
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc thế hệ"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                fit(mode);
              }}
            >
              <option value="">Mọi thế hệ</option>
              {Array.from(
                new Set(
                  [...gen.values()].filter(
                    (value): value is number => value !== null,
                  ),
                ),
              )
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    Đời {n}
                  </option>
                ))}
            </select>
          </div>
        </details>
        <div className="graph-actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Vừa khung"
            onClick={() => fit(mode)}
          >
            <Focus size={18} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Toàn màn hình"
            onClick={fullscreen}
          >
            <Maximize2 size={17} />
          </button>
          <details className="export-menu">
            <summary className="button secondary">
              <Download size={16} /> Xuất <ChevronDown size={14} />
            </summary>
            <div className="switch-pop">
              <label className="check">
                <input
                  type="checkbox"
                  checked={exportAll}
                  onChange={(e) => setExportAll(e.target.checked)}
                />{" "}
                Xuất toàn bộ
              </label>
              {["svg", "png", "pdf", "print"].map((format) => (
                <button
                  key={format}
                  onClick={async () => {
                    setError("");
                    try {
                      await downloadGraph(
                        data.family.name,
                        exportAll
                          ? layoutFamily(
                              people,
                              data.edges,
                              data.participants,
                              horizontal,
                            )
                          : layout,
                        horizontal,
                        format,
                      );
                    } catch {
                      setError(
                        "Không thể xuất cây. Kiểm tra quyền tải tệp hoặc mở cửa sổ in.",
                      );
                    }
                  }}
                >
                  {format === "print" ? "In gia phả" : format.toUpperCase()}
                </button>
              ))}
            </div>
          </details>
        </div>
      </div>
      {mode === "nearby" && center && (
        <div className="graph-center-bar">
          <span>
            Đang xem quanh{" "}
            <strong>
              {people.find((member) => member.id === center)?.full_name}
            </strong>
          </span>
          {root && center !== root.id && (
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setDrawer(false);
                showNearby(root.id);
              }}
            >
              Về thủy tổ
            </button>
          )}
        </div>
      )}
      <div
        className={
          mode === "nearby" ? "graph-body graph-body-nearby" : "graph-body"
        }
      >
        <form
          className="graph-search search-global"
          onSubmit={(e) => {
            e.preventDefault();
            const typed = normalizeName(search);
            const match =
              typed && people.find((p) => p.normalized_name.includes(typed));
            if (match) focus(match.id);
          }}
        >
          <Search size={17} />
          <input
            aria-label="Tìm trên cây"
            placeholder="Tìm trên cây…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {query && (
            <div className="search-results">
              {matches.length ? (
                matches.slice(0, 8).map((p) => (
                  <button type="button" key={p.id} onClick={() => focus(p.id)}>
                    {p.full_name}
                  </button>
                ))
              ) : (
                <small>Không tìm thấy thành viên.</small>
              )}
            </div>
          )}
        </form>
        {error && (
          <p className="notice error export-error" role="alert">
            {error}
          </p>
        )}
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          onlyRenderVisibleElements
          fitView
          fitViewOptions={{ padding: 0.17, minZoom: 0.55, maxZoom: 1 }}
          minZoom={0.03}
          maxZoom={2.5}
          onNodeClick={(_, node) => {
            if (!node.id.startsWith("u:")) {
              setSelected(node.id);
              setDrawer(true);
            }
          }}
          onNodeDoubleClick={(_, node) => focus(node.id)}
        >
          <ViewportPortal>
            <div className="family-frame-layer">
              {layout.frames.map((frame) => {
                const targets = writable ? frameTargets(frame) : [];
                const { font: fontSize } = fitLabel(frame.label, frame.width);
                return (
                  <div
                    key={frame.id}
                    className="family-frame"
                    data-tone={frame.tone}
                    data-kind={frame.kind}
                    data-align={frame.align}
                    style={{
                      left: frame.x,
                      top: frame.y,
                      width: frame.width,
                      height: frame.height,
                    }}
                  >
                    {targets.length ? (
                      <button
                        className="family-frame-action nodrag nopan"
                        type="button"
                        style={{ fontSize }}
                        title={"Thêm thành viên · " + frame.label}
                        aria-label={"Thêm thành viên vào " + frame.label}
                        onClick={(event) => {
                          event.stopPropagation();
                          addChild(targets);
                        }}
                      >
                        <Plus size={12} /> <span>{frame.label}</span>
                      </button>
                    ) : (
                      <span style={{ fontSize }} title={frame.label}>
                        {frame.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </ViewportPortal>
          <Background gap={22} size={1.15} color="var(--graph-dot)" />
          <Controls
            showInteractive={false}
            aria-label="Điều khiển cây gia phả"
          />
          {mode !== "nearby" && (
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) =>
                node.type === "union"
                  ? "var(--tone-0)"
                  : `var(--tone-${(node.data as { tone?: number }).tone ?? 0})`
              }
              maskColor="rgba(39,68,54,.12)"
              ariaLabel="Bản đồ thu nhỏ"
            />
          )}
        </ReactFlow>
        {!visible.length && (
          <div className="graph-empty">
            <Empty>
              {people.length
                ? "Không có hồ sơ phù hợp với bộ lọc."
                : "Chưa có thành viên trên cây."}
            </Empty>
          </div>
        )}
        {drawer && person && (
          <aside className="graph-drawer" aria-label="Chi tiết thành viên">
            <div className="section-top">
              <div className="person-link">
                <Avatar person={person} />
                <div>
                  {person.saint_name && <small>{person.saint_name}</small>}
                  <strong>{person.full_name}</strong>
                  <small>
                    {life(person) || statusNames[person.living_status]}
                  </small>
                </div>
              </div>
              <button
                className="icon-button"
                aria-label="Đóng chi tiết"
                onClick={() => setDrawer(false)}
              >
                <X size={19} />
              </button>
            </div>
            <div className="drawer-content">
              <p>
                {person.biography ||
                  person.hometown ||
                  statusNames[person.living_status]}
              </p>
              <div className="button-row">
                <Link className="button primary" href={"/members/" + person.id}>
                  Xem hồ sơ
                </Link>
                {writable && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setEditing(person.id)}
                  >
                    Chỉnh sửa
                  </button>
                )}
              </div>
              {writable && (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => addSpouse(person)}
                >
                  <Plus size={15} /> Thêm vợ/chồng
                </button>
              )}
              <div className="drawer-links">
                {mode !== "nearby" || person.id !== center ? (
                  <button type="button" onClick={() => showNearby(person.id)}>
                    <Focus size={15} /> Xem gia đình quanh người này
                  </button>
                ) : null}
                {(
                  [
                    ["ancestors", "Xem tổ tiên"],
                    ["descendants", "Xem hậu duệ"],
                    ["branch", "Xem nhánh từ người này"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => {
                      setMode(key);
                      fit(key);
                    }}
                  >
                    <GitBranch size={15} />
                    {label}
                  </button>
                ))}
                <button
                  onClick={() => setHighlight(!highlight)}
                  aria-pressed={highlight}
                >
                  <TreeDeciduous size={15} />{" "}
                  {highlight
                    ? "Bỏ tô đường huyết hệ"
                    : "Tô đường tổ tiên và hậu duệ"}
                </button>
                {mode !== "nearby" && (
                  <button
                    onClick={() => {
                      setFolds(
                        folds.includes(person.id)
                          ? folds.filter((id) => id !== person.id)
                          : [...folds, person.id],
                      );
                      fit(mode);
                    }}
                  >
                    <Expand size={15} />
                    {folds.includes(person.id)
                      ? "Mở hậu duệ"
                      : "Thu gọn hậu duệ"}
                  </button>
                )}
                {writable && (
                  <>
                    {(
                      [
                        ["parent", "male", "Thêm cha"],
                        ["parent", "female", "Thêm mẹ"],
                        ["child", "male", "Thêm con trai"],
                        ["child", "female", "Thêm con gái"],
                        ["child", "unknown", "Thêm con"],
                      ] as const
                    ).map(([relation, gender, label]) => (
                      <Link
                        key={label}
                        href={`/members/new?anchor=${person.id}&relation=${relation}&gender=${gender}`}
                      >
                        <Plus size={15} />
                        {label}
                      </Link>
                    ))}
                    <Link href={"/relationships?first=" + person.id + "#link"}>
                      <Link2 size={15} />
                      Liên kết thành viên đã có
                    </Link>
                    <ActionForm
                      op="deletePerson"
                      tree={data.family.id}
                      confirm="Chuyển thành viên này vào thùng rác?"
                      label="Xóa thành viên"
                    >
                      <input type="hidden" name="id" value={person.id} />
                    </ActionForm>
                  </>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
      {writable && editedPerson && (
        <TreePersonDialog
          key={editedPerson.id}
          data={data}
          person={editedPerson}
          onClose={() => setEditing(null)}
        />
      )}
      {writable && relative && (
        <TreeRelativeDialog
          tree={data.family.id}
          draft={relative}
          onClose={() => setRelative(null)}
          onSaved={(memberIds) => {
            setRelative(null);
            setExpanded((current) => new Set([...current, ...memberIds]));
            fit(mode);
          }}
        />
      )}
      <div className="graph-legend">
        <span>
          <i className="male" /> Nam
        </span>
        <span>
          <i className="female" /> Nữ
        </span>
        <span>
          <i className="unknown" /> Chưa xác định
        </span>
        <span>
          <svg className="legend-cross" viewBox="0 0 24 24" aria-hidden="true">
            <path d={latinCrossPath} />
          </svg>{" "}
          Đã mất
        </span>
        <span>
          <b /> Gia đình
        </span>
        {layout.lineages.length > 0 && (
          <span className="legend-lineages" aria-label="Màu theo nhánh">
            {layout.lineages.map((item) => (
              <span key={item.id} data-tone={item.tone} title={item.label}>
                <em /> {item.label}
              </span>
            ))}
          </span>
        )}
        <span className="legend-total">
          {visible.length} / {people.length} thành viên
        </span>
      </div>
    </div>
  );
}

export function FamilyGraph(props: {
  data: TreeData;
  focusId?: string;
  sample: boolean;
}) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  );
}
