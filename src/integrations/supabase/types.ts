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
      activity_logs: {
        Row: {
          created_at: string
          id: string
          level: string
          message: string
          metadata: Json | null
          module: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level?: string
          message: string
          metadata?: Json | null
          module: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          message?: string
          metadata?: Json | null
          module?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_sessions: {
        Row: {
          active_tab_id: number | null
          browser_memory: NonNullable<Json>
          completed_at: string | null
          created_at: string
          current_step: number
          current_url: string | null
          goal: string
          id: string
          last_activity_at: string
          observation_summary: string | null
          page_summary: string | null
          reasoning: string | null
          recovery_status: string | null
          retry_count: number
          screenshots: NonNullable<Json>
          started_at: string
          status: string
          task_tree: NonNullable<Json>
          thread_id: string | null
          timeline: NonNullable<Json>
          tool_history: NonNullable<Json>
          updated_at: string
          user_id: string
          waiting_status: string | null
        }
        ComputedFields: never
        Insert: {
          active_tab_id?: number | null
          browser_memory?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          current_step?: number
          current_url?: string | null
          goal: string
          id?: string
          last_activity_at?: string
          observation_summary?: string | null
          page_summary?: string | null
          reasoning?: string | null
          recovery_status?: string | null
          retry_count?: number
          screenshots?: NonNullable<Json>
          started_at?: string
          status?: string
          task_tree?: NonNullable<Json>
          thread_id?: string | null
          timeline?: NonNullable<Json>
          tool_history?: NonNullable<Json>
          updated_at?: string
          user_id: string
          waiting_status?: string | null
        }
        Update: {
          active_tab_id?: number | null
          browser_memory?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          current_step?: number
          current_url?: string | null
          goal?: string
          id?: string
          last_activity_at?: string
          observation_summary?: string | null
          page_summary?: string | null
          reasoning?: string | null
          recovery_status?: string | null
          retry_count?: number
          screenshots?: NonNullable<Json>
          started_at?: string
          status?: string
          task_tree?: NonNullable<Json>
          thread_id?: string | null
          timeline?: NonNullable<Json>
          tool_history?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          waiting_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_sessions_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_vms: {
        Row: {
          created_at: string
          cwd: string
          fs: NonNullable<Json>
          id: string
          installed_apps: string[]
          label: string
          session_id: string | null
          spec: NonNullable<Json>
          status: string
          terminal_history: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cwd?: string
          fs?: NonNullable<Json>
          id?: string
          installed_apps?: string[]
          label?: string
          session_id?: string | null
          spec?: NonNullable<Json>
          status?: string
          terminal_history?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          cwd?: string
          fs?: NonNullable<Json>
          id?: string
          installed_apps?: string[]
          label?: string
          session_id?: string | null
          spec?: NonNullable<Json>
          status?: string
          terminal_history?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_vms_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "agent_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_commands: {
        Row: {
          action: string
          args: NonNullable<Json>
          created_at: string
          device_id: string | null
          error: string | null
          id: string
          result: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          args?: NonNullable<Json>
          created_at?: string
          device_id?: string | null
          error?: string | null
          id?: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action?: string
          args?: NonNullable<Json>
          created_at?: string
          device_id?: string | null
          error?: string | null
          id?: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_commands_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "companion_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_devices: {
        Row: {
          created_at: string
          id: string
          kind: string
          last_seen: string | null
          name: string
          paired_at: string | null
          pairing_code: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          last_seen?: string | null
          name: string
          paired_at?: string | null
          pairing_code?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          last_seen?: string | null
          name?: string
          paired_at?: string | null
          pairing_code?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      installed_plugins: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          manifest: NonNullable<Json>
          name: string
          plugin_id: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          manifest: NonNullable<Json>
          name: string
          plugin_id: string
          user_id: string
          version: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          manifest?: NonNullable<Json>
          name?: string
          plugin_id?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      memories: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          pinned: boolean
          updated_at: string
          user_id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          label: string
          pinned?: boolean
          updated_at?: string
          user_id: string
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          pinned?: boolean
          updated_at?: string
          user_id?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string
          created_at: string
          id: string
          parts: Json | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          parts?: Json | null
          role: string
          user_id: string
        }
        Update: {
          content?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          parts?: Json | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_grants: {
        Row: {
          created_at: string
          details: Json | null
          granted: boolean
          id: string
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          granted?: boolean
          id?: string
          scope: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          granted?: boolean
          id?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plugin_call_log: {
        Row: {
          created_at: string
          decision: string
          id: string
          plugin_id: string | null
          tool_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          plugin_id?: string | null
          tool_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          plugin_id?: string | null
          tool_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plugin_call_log_plugin_id_fkey"
            columns: ["plugin_id"]
            isOneToOne: false
            referencedRelation: "plugins"
            referencedColumns: ["id"]
          },
        ]
      }
      plugins: {
        Row: {
          always_allow: boolean
          created_at: string
          enabled: boolean
          endpoint: string
          id: string
          kind: string
          name: string
          secret_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          always_allow?: boolean
          created_at?: string
          enabled?: boolean
          endpoint: string
          id?: string
          kind: string
          name: string
          secret_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          always_allow?: boolean
          created_at?: string
          enabled?: boolean
          endpoint?: string
          id?: string
          kind?: string
          name?: string
          secret_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      provider_keys: {
        Row: {
          api_key: string
          base_url: string | null
          created_at: string
          id: string
          is_default: boolean
          label: string | null
          provider: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          base_url?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          provider: string
          updated_at?: string
          user_id: string
        }
        Update: {
          api_key?: string
          base_url?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      screen_recordings: {
        Row: {
          created_at: string
          duration_ms: number | null
          id: string
          mime_type: string
          size_bytes: number | null
          storage_path: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          mime_type?: string
          size_bytes?: number | null
          storage_path: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          mime_type?: string
          size_bytes?: number | null
          storage_path?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      sub_agents: {
        Row: {
          allowed_apps: string[]
          completed_at: string | null
          created_at: string
          goal: string
          id: string
          messages: NonNullable<Json>
          name: string
          parent_session_id: string | null
          result: Json | null
          started_at: string | null
          status: string
          system_prompt: string | null
          user_id: string
          vm_id: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_apps?: string[]
          completed_at?: string | null
          created_at?: string
          goal: string
          id?: string
          messages?: NonNullable<Json>
          name: string
          parent_session_id?: string | null
          result?: Json | null
          started_at?: string | null
          status?: string
          system_prompt?: string | null
          user_id: string
          vm_id?: string | null
        }
        Update: {
          allowed_apps?: string[]
          completed_at?: string | null
          created_at?: string
          goal?: string
          id?: string
          messages?: NonNullable<Json>
          name?: string
          parent_session_id?: string | null
          result?: Json | null
          started_at?: string | null
          status?: string
          system_prompt?: string | null
          user_id?: string
          vm_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sub_agents_parent_session_id_fkey"
            columns: ["parent_session_id"]
            isOneToOne: false
            referencedRelation: "agent_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_agents_vm_id_fkey"
            columns: ["vm_id"]
            isOneToOne: false
            referencedRelation: "agent_vms"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          created_at: string
          goal: string
          id: string
          result: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal: string
          id?: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          goal?: string
          id?: string
          result?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
