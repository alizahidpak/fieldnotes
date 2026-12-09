export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          id: number
          past_due_grace_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          past_due_grace_days?: number
          updated_at?: string
        }
        Update: {
          id?: number
          past_due_grace_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          error: string | null
          event_id: string
          id: string
          occurred_at: string
          payload_hash: string
          processed_at: string
          provider: string
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          event_id: string
          id?: string
          occurred_at: string
          payload_hash: string
          processed_at?: string
          provider: string
          status: string
          type: string
        }
        Update: {
          error?: string | null
          event_id?: string
          id?: string
          occurred_at?: string
          payload_hash?: string
          processed_at?: string
          provider?: string
          status?: string
          type?: string
        }
        Relationships: []
      }
      content_bodies: {
        Row: {
          body: string
          content_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          content_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          content_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_bodies_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_bodies_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "content_items_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_bodies_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "content_teasers"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          cover_path: string | null
          created_at: string
          created_by: string | null
          id: string
          is_free: boolean
          is_seeded: boolean
          offset_basic_days: number
          offset_gold_days: number
          offset_premium_days: number
          published_at: string | null
          slug: string
          status: string
          summary: string
          title: string
          topic: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_free?: boolean
          is_seeded?: boolean
          offset_basic_days?: number
          offset_gold_days?: number
          offset_premium_days?: number
          published_at?: string | null
          slug: string
          status?: string
          summary: string
          title: string
          topic: string
          type: string
          updated_at?: string
        }
        Update: {
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_free?: boolean
          is_seeded?: boolean
          offset_basic_days?: number
          offset_gold_days?: number
          offset_premium_days?: number
          published_at?: string | null
          slug?: string
          status?: string
          summary?: string
          title?: string
          topic?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_media: {
        Row: {
          content_id: string
          created_at: string
          filename: string
          id: string
          is_seeded: boolean
          kind: string
          mime_type: string
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          filename: string
          id?: string
          is_seeded?: boolean
          kind: string
          mime_type: string
          size_bytes: number
          storage_path: string
        }
        Update: {
          content_id?: string
          created_at?: string
          filename?: string
          id?: string
          is_seeded?: boolean
          kind?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_media_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_media_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_media_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_teasers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          email: string
          id: string
          role?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          current_period_end: string | null
          ends_at: string | null
          id: string
          last_event_at: string
          past_due_since: string | null
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_period_end?: string | null
          ends_at?: string | null
          id?: string
          last_event_at?: string
          past_due_since?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          current_period_end?: string | null
          ends_at?: string | null
          id?: string
          last_event_at?: string
          past_due_since?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      content_items_full: {
        Row: {
          body: string | null
          cover_path: string | null
          created_by: string | null
          id: string | null
          is_free: boolean | null
          offset_basic_days: number | null
          offset_gold_days: number | null
          offset_premium_days: number | null
          published_at: string | null
          slug: string | null
          status: string | null
          summary: string | null
          title: string | null
          topic: string | null
          type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "content_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_teasers: {
        Row: {
          cover_path: string | null
          id: string | null
          is_free: boolean | null
          offset_basic_days: number | null
          offset_gold_days: number | null
          offset_premium_days: number | null
          published_at: string | null
          slug: string | null
          status: string | null
          summary: string | null
          title: string | null
          topic: string | null
          type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          id?: string | null
          is_free?: boolean | null
          offset_basic_days?: number | null
          offset_gold_days?: number | null
          offset_premium_days?: number | null
          published_at?: string | null
          slug?: string | null
          status?: string | null
          summary?: string | null
          title?: string | null
          topic?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          cover_path?: string | null
          id?: string | null
          is_free?: boolean | null
          offset_basic_days?: number | null
          offset_gold_days?: number | null
          offset_premium_days?: number | null
          published_at?: string | null
          slug?: string | null
          status?: string | null
          summary?: string | null
          title?: string | null
          topic?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_preview_access: {
        Args: { p_as_tier: string; p_content_id: string; p_now?: string }
        Returns: boolean
      }
      can_access: {
        Args: { p_content_id: string; p_now?: string; p_user_id: string }
        Returns: boolean
      }
      can_access_for_tier: {
        Args: { p_content_id: string; p_now?: string; p_tier: string }
        Returns: boolean
      }
      effective_tier: {
        Args: { p_now?: string; p_user_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
