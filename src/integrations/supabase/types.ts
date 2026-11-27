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
      applications: {
        Row: {
          created_at: string
          id: string
          initiated_by: string
          job_id: string
          seeker_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          initiated_by?: string
          job_id: string
          seeker_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          initiated_by?: string
          job_id?: string
          seeker_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          application_id: string | null
          body: string
          created_at: string
          id: string
          kind: string
          media_path: string | null
          recipient_id: string
          sender_id: string
          urgent_assignment_id: string | null
        }
        Insert: {
          application_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind: string
          media_path?: string | null
          recipient_id: string
          sender_id: string
          urgent_assignment_id?: string | null
        }
        Update: {
          application_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          media_path?: string | null
          recipient_id?: string
          sender_id?: string
          urgent_assignment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_urgent_assignment_id_fkey"
            columns: ["urgent_assignment_id"]
            isOneToOne: false
            referencedRelation: "urgent_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      job_roles: {
        Row: {
          code_prefix: string
          icon: string
          id: string
          name_en: string
          name_te: string
          sort_order: number
        }
        Insert: {
          code_prefix: string
          icon: string
          id: string
          name_en: string
          name_te: string
          sort_order: number
        }
        Update: {
          code_prefix?: string
          icon?: string
          id?: string
          name_en?: string
          name_te?: string
          sort_order?: number
        }
        Relationships: []
      }
      jobs: {
        Row: {
          created_at: string
          custom_title: string
          employer_id: string
          experience: string
          id: string
          job_code: string
          last_date: string | null
          place: string
          posts_count: number
          qualification: string
          role_id: string
          salary_max: number
          salary_min: number
          shift: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_title?: string
          employer_id: string
          experience?: string
          id?: string
          job_code?: string
          last_date?: string | null
          place: string
          posts_count?: number
          qualification?: string
          role_id: string
          salary_max: number
          salary_min: number
          shift: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_title?: string
          employer_id?: string
          experience?: string
          id?: string
          job_code?: string
          last_date?: string | null
          place?: string
          posts_count?: number
          qualification?: string
          role_id?: string
          salary_max?: number
          salary_min?: number
          shift?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "job_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          available_from: string | null
          available_today_date: string | null
          available_today_place: string
          available_today_titles: string[]
          created_at: string
          custom_title: string
          device_key_hash: string
          employer_type: string
          expected_salary: number | null
          experience_years: number
          id: string
          is_available: boolean
          languages: string
          member_code: string
          name: string
          past_work: string
          phone: string
          phone_verified_at: string | null
          place: string
          preferred_shift: string
          public_seq: number
          qualification: string
          role: string
          skills: string
          titles: string[]
          updated_at: string
          wa_code: string | null
          wa_has_proof: boolean
          wa_profile: Json | null
          wa_proof_override: boolean
          wa_proof_status: string | null
        }
        Insert: {
          available_from?: string | null
          available_today_date?: string | null
          available_today_place?: string
          available_today_titles?: string[]
          created_at?: string
          custom_title?: string
          device_key_hash: string
          employer_type?: string
          expected_salary?: number | null
          experience_years?: number
          id?: string
          is_available?: boolean
          languages?: string
          member_code: string
          name: string
          past_work?: string
          phone: string
          phone_verified_at?: string | null
          place: string
          preferred_shift?: string
          public_seq?: number
          qualification?: string
          role: string
          skills?: string
          titles?: string[]
          updated_at?: string
          wa_code?: string | null
          wa_has_proof?: boolean
          wa_profile?: Json | null
          wa_proof_override?: boolean
          wa_proof_status?: string | null
        }
        Update: {
          available_from?: string | null
          available_today_date?: string | null
          available_today_place?: string
          available_today_titles?: string[]
          created_at?: string
          custom_title?: string
          device_key_hash?: string
          employer_type?: string
          expected_salary?: number | null
          experience_years?: number
          id?: string
          is_available?: boolean
          languages?: string
          member_code?: string
          name?: string
          past_work?: string
          phone?: string
          phone_verified_at?: string | null
          place?: string
          preferred_shift?: string
          public_seq?: number
          qualification?: string
          role?: string
          skills?: string
          titles?: string[]
          updated_at?: string
          wa_code?: string | null
          wa_has_proof?: boolean
          wa_profile?: Json | null
          wa_proof_override?: boolean
          wa_proof_status?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          enabled: boolean
          endpoint: string
          id: string
          member_id: string
          p256dh: string
        }
        Insert: {
          auth: string
          created_at?: string
          enabled?: boolean
          endpoint: string
          id?: string
          member_id: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          enabled?: boolean
          endpoint?: string
          id?: string
          member_id?: string
          p256dh?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          application_id: string | null
          created_at: string
          details: string
          id: string
          message_id: string | null
          reason: string
          reported_id: string
          reporter_id: string
          urgent_assignment_id: string | null
        }
        Insert: {
          application_id?: string | null
          created_at?: string
          details?: string
          id?: string
          message_id?: string | null
          reason: string
          reported_id: string
          reporter_id: string
          urgent_assignment_id?: string | null
        }
        Update: {
          application_id?: string | null
          created_at?: string
          details?: string
          id?: string
          message_id?: string | null
          reason?: string
          reported_id?: string
          reporter_id?: string
          urgent_assignment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_urgent_assignment_id_fkey"
            columns: ["urgent_assignment_id"]
            isOneToOne: false
            referencedRelation: "urgent_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_ratings: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          rated_id: string
          rater_id: string
          rating: number
        }
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          rated_id: string
          rater_id: string
          rating: number
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          rated_id?: string
          rater_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "shift_ratings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "urgent_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_ratings_rated_id_fkey"
            columns: ["rated_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_ratings_rater_id_fkey"
            columns: ["rater_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      urgent_assignments: {
        Row: {
          accepted_at: string
          id: string
          seeker_id: string
          shift_id: string
          status: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string
          id?: string
          seeker_id: string
          shift_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string
          id?: string
          seeker_id?: string
          shift_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "urgent_assignments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "urgent_assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "urgent_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      urgent_shifts: {
        Row: {
          created_at: string
          employer_id: string
          end_time: string
          id: string
          needed_count: number
          note: string
          pay_per_shift: number
          place: string
          role_id: string
          shift_date: string
          start_time: string
          status: string
          updated_at: string
          urgent_code: string
        }
        Insert: {
          created_at?: string
          employer_id: string
          end_time: string
          id?: string
          needed_count: number
          note?: string
          pay_per_shift: number
          place: string
          role_id: string
          shift_date: string
          start_time: string
          status?: string
          updated_at?: string
          urgent_code?: string
        }
        Update: {
          created_at?: string
          employer_id?: string
          end_time?: string
          id?: string
          needed_count?: number
          note?: string
          pay_per_shift?: number
          place?: string
          role_id?: string
          shift_date?: string
          start_time?: string
          status?: string
          updated_at?: string
          urgent_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "urgent_shifts_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "urgent_shifts_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "job_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_login_challenges: {
        Row: {
          code: string
          consumed_at: string | null
          created_at: string
          device_key_hash: string
          expires_at: string
          id: string
          role: string
          verified_name: string | null
          verified_phone: string | null
          wa_profile: Json | null
        }
        Insert: {
          code: string
          consumed_at?: string | null
          created_at?: string
          device_key_hash: string
          expires_at: string
          id?: string
          role: string
          verified_name?: string | null
          verified_phone?: string | null
          wa_profile?: Json | null
        }
        Update: {
          code?: string
          consumed_at?: string | null
          created_at?: string
          device_key_hash?: string
          expires_at?: string
          id?: string
          role?: string
          verified_name?: string | null
          verified_phone?: string | null
          wa_profile?: Json | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_urgent_shift: {
        Args: { p_seeker_id: string; p_shift_id: string }
        Returns: {
          accepted: boolean
          assignment_id: string
          reason: string
        }[]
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
