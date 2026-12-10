"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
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
  TreeDeciduous,
  X,
} from "lucide-react";
import { distances, generations, normalizeName } from "@/lib/genealogy/graph";
import { layoutFamily } from "@/lib/genealogy/layout";
import { downloadGraph } from "@/lib/genealogy/export-graph";
import type { Dataset, Person } from "@/types/domain";
import { Avatar, life, statusNames, Empty } from "./common";
import { ActionForm } from "./forms";
import "@xyflow/react/dist/style.css";

type MemberNode = Node<
  {
    person: Person;
    generation: number | null;
    branch: string;
    horizontal: boolean;
    hit: boolean;
    active: boolean;
    branchMode: boolean;
  },
  "member"
>;
function MemberCard({ data }: NodeProps<MemberNode>) {
  const { person, generation, branch, horizontal, hit, active, branchMode } =
    data;
  return (
    <div
      className={
        "flow-card " +
        person.gender +
        (hit ? " hit" : "") +
        (active ? " active" : "") +
        (branchMode ? " path-card" : "")
      }
    >
      <Handle
        type="target"
        position={horizontal ? Position.Left : Position.Top}
        className="flow-handle"
      />
      <div className="flow-info">
        <Avatar person={person} />
        <div>
          <strong title={person.full_name}>{person.full_name}</strong>
          <small>{life(person) || statusNames[person.living_status]}</small>
        </div>
      </div>
      <div className="flow-meta">
        <span>
          {generation ? "Đời " + generation : "Chưa rõ đời"}
          {branch ? " · " + branch : ""}
        </span>
        {person.living_status === "deceased" && <small title="Đã mất">✦</small>}
      </div>
      <Handle
        type="source"
        position={horizontal ? Position.Right : Position.Bottom}
        className="flow-handle"
      />
    </div>
  );
}
function UnionNode({ data }: NodeProps<Node<{ horizontal: boolean }>>) {
  return (
    <div className="union-dot" title="Liên kết gia đình">
      <Handle
        type="target"
        position={data.horizontal ? Position.Left : Position.Top}
      />
      <Handle
        type="source"
        position={data.horizontal ? Position.Right : Position.Bottom}
      />
    </div>
  );
}
const nodeTypes = { member: MemberCard, union: UnionNode };
type Mode = "all" | "ancestors" | "descendants" | "branch";

function Graph({
  data,
  focusId,
  sample,
}: {
  data: Dataset;
  focusId?: string;
  sample: boolean;
}) {
  const people = useMemo(
    () => data.people.filter((p) => !p.deleted_at),
    [data.people],
  );
  const [selected, setSelected] = useState(
    focusId && people.some((p) => p.id === focusId) ? focusId : "",
  );
  const [drawer, setDrawer] = useState(Boolean(focusId));
  const [horizontal, setHorizontal] = useState(false);
  const [mode, setMode] = useState<Mode>("all");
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
  const query = normalizeName(search);
  const matches = people.filter(
    (p) => query && p.normalized_name.includes(query),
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
        !folded.has(p.id) &&
        (!branch || p.branch_id === branch) &&
        (!level || gen.get(p.id) === Number(level)) &&
        (!allowed.size || allowed.has(p.id)),
    );
  }, [
    people,
    folds,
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
    () => layoutFamily(visible, data.edges, data.participants, horizontal),
    [visible, data.edges, data.participants, horizontal],
  );
  const branches = new Map(data.branches.map((b) => [b.id, b.name]));
  const nodes: Node[] = layout.boxes.map((box) =>
    box.person
      ? {
          id: box.id,
          type: "member",
          position: { x: box.x, y: box.y },
          width: box.width,
          height: box.height,
          ariaLabel: box.person.full_name,
          data: {
            person: box.person,
            generation: gen.get(box.id) ?? null,
            branch: branches.get(box.person.branch_id ?? "") ?? "",
            horizontal,
            hit: Boolean(query && box.person.normalized_name.includes(query)),
            active: selected === box.id,
            branchMode:
              highlight && (ancestry.has(box.id) || descendants.has(box.id)),
          },
        }
      : {
          id: box.id,
          type: "union",
          position: { x: box.x, y: box.y },
          width: 10,
          height: 10,
          data: { horizontal },
          selectable: false,
          focusable: false,
        },
  );
  const edges: Edge[] = layout.lines.map((line) => {
    const path =
      highlight &&
      ((ancestry.has(line.source) && ancestry.has(line.target)) ||
        (descendants.has(line.source) && descendants.has(line.target)));
    return {
      ...line,
      type: "smoothstep",
      style: {
        stroke: path
          ? "#b99553"
          : line.type === "union"
            ? "#b2a16f"
            : "#8aa396",
        strokeWidth: path ? 3 : 1.7,
        strokeDasharray: ["biological", "union"].includes(line.type)
          ? undefined
          : "5 4",
      },
    };
  });
  function fit() {
    setTimeout(
      () => void flow.fitView({ padding: 0.17, duration: 350, maxZoom: 1 }),
      50,
    );
  }
  function focus(id: string) {
    setSelected(id);
    setDrawer(true);
    const box = layout.boxes.find((b) => b.id === id);
    if (box)
      void flow.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
        zoom: 1.08,
        duration: 450,
      });
    else {
      setBranch("");
      setLevel("");
      setMode("all");
      setFolds([]);
      setTimeout(() => {
        const node = flow.getNode(id);
        if (node)
          void flow.setCenter(node.position.x + 98, node.position.y + 45, {
            zoom: 1.08,
            duration: 450,
          });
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
  const writable = !sample && data.role !== "viewer";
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
              fit();
            }}
          >
            <ArrowDown size={16} /> Dọc
          </button>
          <button
            aria-pressed={horizontal}
            onClick={() => {
              setHorizontal(true);
              fit();
            }}
          >
            <ArrowRight size={16} /> Ngang
          </button>
        </div>
        <select
          aria-label="Chế độ xem gia phả"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as Mode);
            if (!selected)
              setSelected(data.family.root_member_id ?? people[0]?.id ?? "");
            fit();
          }}
        >
          <option value="all">Toàn bộ gia phả</option>
          <option value="ancestors">Tổ tiên</option>
          <option value="descendants">Hậu duệ</option>
          <option value="branch">Nhánh đang chọn</option>
        </select>
        <select
          aria-label="Lọc chi họ"
          value={branch}
          onChange={(e) => {
            setBranch(e.target.value);
            fit();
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
            fit();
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
        <div className="graph-actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Vừa khung"
            onClick={fit}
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
      <div className="graph-body">
        <form
          className="graph-search search-global"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches[0]) focus(matches[0].id);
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
          fitViewOptions={{ padding: 0.17, maxZoom: 1 }}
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
          <Background gap={22} size={1.15} color="var(--graph-dot)" />
          <Controls
            showInteractive={false}
            aria-label="Điều khiển cây gia phả"
          />
          <MiniMap
            pannable
            zoomable
            nodeColor={(node) =>
              node.type === "union" ? "#b99553" : "#7d9d88"
            }
            maskColor="rgba(39,68,54,.12)"
            ariaLabel="Bản đồ thu nhỏ"
          />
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
                  <Link
                    className="button secondary"
                    href={"/members/" + person.id + "/edit"}
                  >
                    Chỉnh sửa
                  </Link>
                )}
              </div>
              <div className="drawer-links">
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
                      fit();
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
                <button
                  onClick={() => {
                    setFolds(
                      folds.includes(person.id)
                        ? folds.filter((id) => id !== person.id)
                        : [...folds, person.id],
                    );
                    fit();
                  }}
                >
                  <Expand size={15} />
                  {folds.includes(person.id) ? "Mở hậu duệ" : "Thu gọn hậu duệ"}
                </button>
                {writable && (
                  <>
                    {(
                      [
                        ["parent", "male", "Thêm cha"],
                        ["parent", "female", "Thêm mẹ"],
                        ["spouse", "unknown", "Thêm vợ/chồng"],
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
      <div className="graph-legend">
        <span>
          <i /> Nam
        </span>
        <span>
          <i /> Nữ
        </span>
        <span>
          <i /> Chưa xác định
        </span>
        <span>
          <b /> Gia đình
        </span>
        <span className="legend-total">
          {visible.length} / {people.length} thành viên
        </span>
      </div>
    </div>
  );
}

export function FamilyGraph(props: {
  data: Dataset;
  focusId?: string;
  sample: boolean;
}) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  );
}
