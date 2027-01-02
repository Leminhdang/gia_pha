// Generated from supabase/migrations by npm run db:types.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type Database = {
  public: {
    Tables: {
      ancestry_locks: {
        Row: {
          family_tree_id: string;
          revision: number;
        };
        Insert: {
          family_tree_id: string;
          revision: number;
        };
        Update: Partial<Database["public"]["Tables"]["ancestry_locks"]["Row"]>;
        Relationships: [
          { foreignKeyName: "ancestry_locks_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: true; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          family_tree_id: string;
          actor_id: string | null;
          operation: string;
          entity: string;
          entity_id: string;
          before_value: Json | null;
          after_value: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          actor_id?: string | null;
          operation: string;
          entity: string;
          entity_id: string;
          before_value?: Json | null;
          after_value?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]>;
        Relationships: [
          { foreignKeyName: "audit_logs_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      family_articles: {
        Row: {
          id: string;
          family_tree_id: string;
          title: string;
          category: string;
          body: string;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          title: string;
          category: string;
          body: string;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_articles"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_articles_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      family_branches: {
        Row: {
          id: string;
          family_tree_id: string;
          parent_branch_id: string | null;
          name: string;
          description: string | null;
          sort_order: number;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          parent_branch_id?: string | null;
          name: string;
          description?: string | null;
          sort_order?: number;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_branches"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_branches_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
          { foreignKeyName: "family_branches_family_tree_id_parent_branch_id_fkey"; columns: ["family_tree_id","parent_branch_id"]; isOneToOne: false; referencedRelation: "family_branches"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      family_events: {
        Row: {
          id: string;
          family_tree_id: string;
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
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          title: string;
          kind?: string;
          event_date?: string | null;
          lunar_day?: number | null;
          lunar_month?: number | null;
          lunar_year?: number | null;
          lunar_leap?: boolean;
          annual?: boolean;
          reminder_days?: number;
          description?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_events"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_events_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      family_tree_users: {
        Row: {
          id: string;
          family_tree_id: string;
          user_id: string;
          role: string;
          status: string;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          user_id: string;
          role: string;
          status?: string;
          created_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_tree_users"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_tree_users_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      family_trees: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          logo_path: string | null;
          root_member_id: string | null;
          owner_id: string;
          visibility: string;
          settings: Json;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          slug?: string;
          description?: string | null;
          logo_path?: string | null;
          root_member_id?: string | null;
          owner_id: string;
          visibility?: string;
          settings?: Json;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_trees"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_trees_id_root_member_id_fkey"; columns: ["id","root_member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      family_unions: {
        Row: {
          id: string;
          family_tree_id: string;
          relationship_status: string;
          start_date: string | null;
          end_date: string | null;
          notes: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          relationship_status?: string;
          start_date?: string | null;
          end_date?: string | null;
          notes?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["family_unions"]["Row"]>;
        Relationships: [
          { foreignKeyName: "family_unions_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      invitations: {
        Row: {
          id: string;
          family_tree_id: string;
          token_hash: string;
          email: string;
          role: string;
          expires_at: string;
          accepted_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          token_hash: string;
          email: string;
          role: string;
          expires_at: string;
          accepted_at?: string | null;
          created_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["invitations"]["Row"]>;
        Relationships: [
          { foreignKeyName: "invitations_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      media: {
        Row: {
          id: string;
          family_tree_id: string;
          storage_path: string;
          name: string;
          mime_type: string;
          description: string | null;
          taken_on: string | null;
          album: string | null;
          attribution: string | null;
          deleted_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          storage_path: string;
          name: string;
          mime_type: string;
          description?: string | null;
          taken_on?: string | null;
          album?: string | null;
          attribution?: string | null;
          deleted_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["media"]["Row"]>;
        Relationships: [
          { foreignKeyName: "media_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      member_events: {
        Row: {
          id: string;
          family_tree_id: string;
          member_id: string;
          title: string;
          kind: string;
          event_date: string | null;
          date_precision: string | null;
          lunar_day: number | null;
          lunar_month: number | null;
          lunar_year: number | null;
          lunar_leap: boolean | null;
          annual: boolean;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          member_id: string;
          title: string;
          kind: string;
          event_date?: string | null;
          date_precision?: string | null;
          lunar_day?: number | null;
          lunar_month?: number | null;
          lunar_year?: number | null;
          lunar_leap?: boolean | null;
          annual?: boolean;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["member_events"]["Row"]>;
        Relationships: [
          { foreignKeyName: "member_events_family_tree_id_member_id_fkey"; columns: ["family_tree_id","member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      member_media: {
        Row: {
          id: string;
          family_tree_id: string;
          member_id: string;
          media_id: string;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          member_id: string;
          media_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["member_media"]["Row"]>;
        Relationships: [
          { foreignKeyName: "member_media_family_tree_id_media_id_fkey"; columns: ["family_tree_id","media_id"]; isOneToOne: false; referencedRelation: "media"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "member_media_family_tree_id_member_id_fkey"; columns: ["family_tree_id","member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      member_private_details: {
        Row: {
          member_id: string;
          family_tree_id: string;
          phone: string | null;
          email: string | null;
          current_address: string | null;
          private_notes: string | null;
        };
        Insert: {
          member_id: string;
          family_tree_id: string;
          phone?: string | null;
          email?: string | null;
          current_address?: string | null;
          private_notes?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["member_private_details"]["Row"]>;
        Relationships: [
          { foreignKeyName: "member_private_details_family_tree_id_member_id_fkey"; columns: ["family_tree_id","member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      member_sources: {
        Row: {
          id: string;
          family_tree_id: string;
          member_id: string;
          source_id: string;
          fact: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          member_id: string;
          source_id: string;
          fact?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["member_sources"]["Row"]>;
        Relationships: [
          { foreignKeyName: "member_sources_family_tree_id_member_id_fkey"; columns: ["family_tree_id","member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "member_sources_family_tree_id_source_id_fkey"; columns: ["family_tree_id","source_id"]; isOneToOne: false; referencedRelation: "sources"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      members: {
        Row: {
          id: string;
          family_tree_id: string;
          branch_id: string | null;
          full_name: string;
          normalized_name: string;
          nickname: string | null;
          alternate_name: string | null;
          gender: string;
          living_status: string;
          birth_date: string | null;
          birth_year: number | null;
          birth_date_precision: string;
          death_date: string | null;
          death_year: number | null;
          death_date_precision: string;
          birthplace: string | null;
          hometown: string | null;
          occupation: string | null;
          avatar_path: string | null;
          biography: string | null;
          notes: string | null;
          burial_place: string | null;
          source_note: string | null;
          generation_override: number | null;
          generation_reason: string | null;
          sibling_order: number | null;
          privacy_level: string;
          created_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
          saint_name: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          branch_id?: string | null;
          full_name: string;
          normalized_name?: string;
          nickname?: string | null;
          alternate_name?: string | null;
          gender?: string;
          living_status?: string;
          birth_date?: string | null;
          birth_year?: number | null;
          birth_date_precision?: string;
          death_date?: string | null;
          death_year?: number | null;
          death_date_precision?: string;
          birthplace?: string | null;
          hometown?: string | null;
          occupation?: string | null;
          avatar_path?: string | null;
          biography?: string | null;
          notes?: string | null;
          burial_place?: string | null;
          source_note?: string | null;
          generation_override?: number | null;
          generation_reason?: string | null;
          sibling_order?: number | null;
          privacy_level?: string;
          created_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
          saint_name?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["members"]["Row"]>;
        Relationships: [
          { foreignKeyName: "members_family_tree_id_branch_id_fkey"; columns: ["family_tree_id","branch_id"]; isOneToOne: false; referencedRelation: "family_branches"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "members_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      notifications: {
        Row: {
          id: string;
          family_tree_id: string;
          user_id: string;
          message: string;
          read_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          user_id: string;
          message: string;
          read_at?: string | null;
          created_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: [
          { foreignKeyName: "notifications_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      parent_child_relationships: {
        Row: {
          id: string;
          family_tree_id: string;
          parent_id: string;
          child_id: string;
          union_id: string | null;
          relationship_type: string;
          notes: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          parent_id: string;
          child_id: string;
          union_id?: string | null;
          relationship_type?: string;
          notes?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["parent_child_relationships"]["Row"]>;
        Relationships: [
          { foreignKeyName: "parent_child_relationships_family_tree_id_child_id_fkey"; columns: ["family_tree_id","child_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "parent_child_relationships_family_tree_id_parent_id_fkey"; columns: ["family_tree_id","parent_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "parent_child_relationships_family_tree_id_union_id_fkey"; columns: ["family_tree_id","union_id"]; isOneToOne: false; referencedRelation: "family_unions"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "parent_child_relationships_union_id_parent_id_fkey"; columns: ["union_id","parent_id"]; isOneToOne: false; referencedRelation: "union_participants"; referencedColumns: ["union_id","member_id"]; },
        ];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_path: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id: string;
          full_name?: string;
          avatar_path?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [

        ];
      };
      share_links: {
        Row: {
          id: string;
          family_tree_id: string;
          token_hash: string;
          role: string;
          created_by: string | null;
          expires_at: string | null;
          revoked_at: string | null;
          use_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          token_hash: string;
          role: string;
          created_by?: string | null;
          expires_at?: string | null;
          revoked_at?: string | null;
          use_count?: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["share_links"]["Row"]>;
        Relationships: [
          { foreignKeyName: "share_links_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      sources: {
        Row: {
          id: string;
          family_tree_id: string;
          title: string;
          citation: string | null;
          media_id: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          title: string;
          citation?: string | null;
          media_id?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["sources"]["Row"]>;
        Relationships: [
          { foreignKeyName: "sources_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
          { foreignKeyName: "sources_family_tree_id_media_id_fkey"; columns: ["family_tree_id","media_id"]; isOneToOne: false; referencedRelation: "media"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
      tree_changes: {
        Row: {
          id: string;
          family_tree_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tree_changes"]["Row"]>;
        Relationships: [
          { foreignKeyName: "tree_changes_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      tree_layouts: {
        Row: {
          id: string;
          family_tree_id: string;
          user_id: string;
          settings: Json;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          user_id: string;
          settings?: Json;
        };
        Update: Partial<Database["public"]["Tables"]["tree_layouts"]["Row"]>;
        Relationships: [
          { foreignKeyName: "tree_layouts_family_tree_id_fkey"; columns: ["family_tree_id"]; isOneToOne: false; referencedRelation: "family_trees"; referencedColumns: ["id"]; },
        ];
      };
      union_participants: {
        Row: {
          id: string;
          family_tree_id: string;
          union_id: string;
          member_id: string;
        };
        Insert: {
          id?: string;
          family_tree_id: string;
          union_id: string;
          member_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["union_participants"]["Row"]>;
        Relationships: [
          { foreignKeyName: "union_participants_family_tree_id_member_id_fkey"; columns: ["family_tree_id","member_id"]; isOneToOne: false; referencedRelation: "members"; referencedColumns: ["family_tree_id","id"]; },
          { foreignKeyName: "union_participants_family_tree_id_union_id_fkey"; columns: ["family_tree_id","union_id"]; isOneToOne: false; referencedRelation: "family_unions"; referencedColumns: ["family_tree_id","id"]; },
        ];
      };
    };
    Views: Record<PropertyKey, never>;
    Functions: {
      accept_invite: { Args: { token: string | null }; Returns: string };
      add_union: { Args: { tree: string | null; first_member: string | null; second_member: string | null; union_status: string | null }; Returns: string };
      can_edit: { Args: { tree: string | null }; Returns: boolean };
      change_role: { Args: { tree: string | null; account: string | null; new_role: string | null; new_status: string | null }; Returns: undefined };
      create_family: { Args: { tree_name: string | null }; Returns: string };
      edit_person: { Args: { tree: string | null; person: string | null; version: string | null; record_data: Json | null; details?: Json | null; anchor?: string | null; relation?: string | null; memorial?: Json | null }; Returns: string };
      edit_person_with_lunar: { Args: { tree: string | null; person: string | null; version: string | null; record_data: Json | null; details: Json | null; anchor: string | null; relation: string | null; memorial: Json | null; lunar_dates: Json | null }; Returns: string };
      export_tree_archive: { Args: { tree: string | null }; Returns: Json };
      import_core: { Args: { tree: string | null; payload: Json | null }; Returns: number };
      invite_preview: { Args: { token: string | null }; Returns: Record<string, unknown>[] };
      make_invite: { Args: { tree: string | null; recipient: string | null; intended_role: string | null }; Returns: string };
      make_share_link: { Args: { tree: string | null; intended_role: string | null; valid_days?: number | null }; Returns: string };
      member_visible: { Args: { tree: string | null; person: string | null }; Returns: boolean };
      register_media: { Args: { tree: string | null; metadata: Json | null; person?: string | null }; Returns: string };
      restore_member_revision: { Args: { tree: string | null; revision: string | null }; Returns: string };
      revoke_invite: { Args: { tree: string | null; invitation: string | null }; Returns: undefined };
      revoke_share_link: { Args: { tree: string | null; link: string | null }; Returns: undefined };
      storage_tree: { Args: { path: string | null }; Returns: string };
      transfer_tree: { Args: { tree: string | null; account: string | null }; Returns: undefined };
      tree_accounts: { Args: { tree: string | null }; Returns: Record<string, unknown>[] };
      tree_role: { Args: { tree: string | null }; Returns: string };
    };
    Enums: Record<PropertyKey, never>;
    CompositeTypes: Record<PropertyKey, never>;
  };
};
