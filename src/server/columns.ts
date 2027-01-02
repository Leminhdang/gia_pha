import type { Audit, Dataset } from "@/types/domain";

/** Every key of T must be listed, so a new field cannot be forgotten in the query. */
const columns = <T>(keys: Record<keyof T, true>) => Object.keys(keys).join(",");
type Row<K extends keyof Dataset> = Dataset[K] extends (infer T)[] ? T : never;
type AuditSummary = Omit<Audit, "before_value" | "after_value">;

const calendarFields = {
  id: true,
  title: true,
  kind: true,
  event_date: true,
  lunar_day: true,
  lunar_month: true,
  lunar_year: true,
  lunar_leap: true,
  annual: true,
} as const;

/** Explicit columns keep bookkeeping fields out of queries and out of the browser. */
export const selected = {
  members: columns<Omit<Row<"people">, "avatar">>({
    id: true,
    family_tree_id: true,
    full_name: true,
    normalized_name: true,
    gender: true,
    living_status: true,
    birth_date: true,
    birth_year: true,
    death_date: true,
    death_year: true,
    birth_date_precision: true,
    death_date_precision: true,
    branch_id: true,
    avatar_path: true,
    saint_name: true,
    nickname: true,
    alternate_name: true,
    birthplace: true,
    hometown: true,
    occupation: true,
    biography: true,
    notes: true,
    burial_place: true,
    source_note: true,
    privacy_level: true,
    generation_override: true,
    generation_reason: true,
    sibling_order: true,
    updated_at: true,
    deleted_at: true,
  }),
  family_branches: columns<Row<"branches">>({
    id: true,
    name: true,
    description: true,
  }),
  parent_child_relationships: columns<Row<"edges">>({
    id: true,
    parent_id: true,
    child_id: true,
    relationship_type: true,
    union_id: true,
  }),
  family_unions: columns<Row<"unions">>({
    id: true,
    relationship_status: true,
  }),
  union_participants: columns<Row<"participants">>({
    union_id: true,
    member_id: true,
  }),
  family_events: columns<Row<"events">>({
    ...calendarFields,
    reminder_days: true,
    description: true,
  }),
  member_events: columns<Row<"memberEvents">>({
    ...calendarFields,
    member_id: true,
  }),
  family_articles: columns<Row<"articles">>({
    id: true,
    title: true,
    category: true,
    body: true,
  }),
  media: columns<Omit<Row<"media">, "url">>({
    id: true,
    name: true,
    storage_path: true,
    mime_type: true,
    description: true,
    album: true,
    taken_on: true,
    attribution: true,
    deleted_at: true,
  }),
  member_media: columns<Row<"mediaLinks">>({
    member_id: true,
    media_id: true,
  }),
};
export const auditSummary = columns<AuditSummary>({
  id: true,
  actor_id: true,
  entity: true,
  entity_id: true,
  operation: true,
  created_at: true,
});
export const auditDetail = auditSummary + ",before_value,after_value";
