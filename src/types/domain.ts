export type Role = "owner" | "admin" | "editor" | "viewer";
export type Family = {
  id: string;
  name: string;
  description: string | null;
  root_member_id: string | null;
  settings: Record<string, unknown>;
};
export type Branch = { id: string; name: string; description: string | null };
export type Person = {
  id: string;
  family_tree_id: string;
  full_name: string;
  normalized_name: string;
  gender: string;
  living_status: string;
  birth_date: string | null;
  birth_year: number | null;
  death_date: string | null;
  death_year: number | null;
  birth_date_precision: string;
  death_date_precision: string;
  branch_id: string | null;
  avatar_path: string | null;
  avatar?: string;
  saint_name: string | null;
  nickname: string | null;
  alternate_name: string | null;
  birthplace: string | null;
  hometown: string | null;
  occupation: string | null;
  biography: string | null;
  notes: string | null;
  burial_place: string | null;
  source_note: string | null;
  privacy_level: string;
  generation_override: number | null;
  generation_reason: string | null;
  sibling_order: number | null;
  updated_at: string;
  deleted_at: string | null;
};
export type Edge = {
  id: string;
  parent_id: string;
  child_id: string;
  relationship_type: string;
  union_id: string | null;
};
export type Union = { id: string; relationship_status: string };
export type Participant = { union_id: string; member_id: string };
export type FamilyEvent = {
  id: string;
  title: string;
  kind: string;
  event_date: string | null;
  lunar_day: number | null;
  lunar_month: number | null;
  lunar_year: number | null;
  lunar_leap: boolean;
  annual: boolean;
  reminder_days: number;
  description: string | null;
};
export type Article = {
  id: string;
  title: string;
  category: string;
  body: string;
};
export type Media = {
  id: string;
  name: string;
  storage_path: string;
  mime_type: string;
  description: string | null;
  album: string | null;
  taken_on: string | null;
  attribution: string | null;
  deleted_at: string | null;
  url?: string;
};
/** The values are only loaded where the full change is shown. */
export type Audit = {
  id: string;
  actor_id: string | null;
  entity: string;
  entity_id: string;
  operation: string;
  created_at: string;
  before_value?: unknown;
  after_value?: unknown;
};
export type Dataset = {
  family: Family;
  role: Role;
  people: Person[];
  branches: Branch[];
  edges: Edge[];
  unions: Union[];
  participants: Participant[];
  events: FamilyEvent[];
  memberEvents: (Omit<FamilyEvent, "reminder_days" | "description"> & {
    member_id: string;
  })[];
  articles: Article[];
  media: Media[];
  mediaLinks: { member_id: string; media_id: string }[];
};
/** The parts of a family tree one screen needs. */
export type DataFor<K extends keyof Dataset> = Pick<
  Dataset,
  "family" | "role" | K
>;
