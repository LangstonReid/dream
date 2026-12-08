export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13";
  };
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string;
          attendee_id: string | null;
          created_at: string;
          event_id: string | null;
          id: string;
          metadata: Json | null;
          user_id: string | null;
        };
        Insert: {
          action: string;
          attendee_id?: string | null;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          metadata?: Json | null;
          user_id?: string | null;
        };
        Update: {
          action?: string;
          attendee_id?: string | null;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          metadata?: Json | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_log_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_usage_log: {
        Row: {
          cost_cents: number;
          created_at: string;
          event_id: string;
          id: string;
          input_tokens: number;
          model: string;
          output_tokens: number;
          purpose: string;
          run_id: string | null;
        };
        Insert: {
          cost_cents?: number;
          created_at?: string;
          event_id: string;
          id?: string;
          input_tokens?: number;
          model: string;
          output_tokens?: number;
          purpose: string;
          run_id?: string | null;
        };
        Update: {
          cost_cents?: number;
          created_at?: string;
          event_id?: string;
          id?: string;
          input_tokens?: number;
          model?: string;
          output_tokens?: number;
          purpose?: string;
          run_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_log_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_usage_log_run_id_fkey";
            columns: ["run_id"];
            isOneToOne: false;
            referencedRelation: "matching_runs";
            referencedColumns: ["id"];
          },
        ];
      };
      attendee_activity: {
        Row: {
          created_at: string;
          event_id: string | null;
          id: string;
          kind: string;
          other_first_name: string | null;
          person_id: string;
        };
        Insert: {
          created_at?: string;
          event_id?: string | null;
          id?: string;
          kind: string;
          other_first_name?: string | null;
          person_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string | null;
          id?: string;
          kind?: string;
          other_first_name?: string | null;
          person_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendee_activity_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendee_activity_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      attendee_demographics: {
        Row: {
          age: string | null;
          attendee_id: string;
          created_at: string;
          event_id: string;
          location: string | null;
          race: string | null;
          updated_at: string;
        };
        Insert: {
          age?: string | null;
          attendee_id: string;
          created_at?: string;
          event_id: string;
          location?: string | null;
          race?: string | null;
          updated_at?: string;
        };
        Update: {
          age?: string | null;
          attendee_id?: string;
          created_at?: string;
          event_id?: string;
          location?: string | null;
          race?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendee_demographics_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: true;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendee_demographics_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      attendee_profiles: {
        Row: {
          attendee_id: string;
          city: string | null;
          country: string | null;
          created_at: string;
          event_id: string;
          full_name: string;
          id: string;
          instagram: string | null;
          linkedin: string | null;
          occupation: string;
          one_liner: string | null;
          personal_link: string | null;
          phone: string | null;
          photo_url: string | null;
        };
        Insert: {
          attendee_id: string;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          event_id: string;
          full_name: string;
          id?: string;
          instagram?: string | null;
          linkedin?: string | null;
          occupation: string;
          one_liner?: string | null;
          personal_link?: string | null;
          phone?: string | null;
          photo_url?: string | null;
        };
        Update: {
          attendee_id?: string;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          event_id?: string;
          full_name?: string;
          id?: string;
          instagram?: string | null;
          linkedin?: string | null;
          occupation?: string;
          one_liner?: string | null;
          personal_link?: string | null;
          phone?: string | null;
          photo_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "attendee_profiles_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: true;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendee_profiles_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          code: string;
          created_at: string;
          expires_at: string | null;
          id: string;
          is_active: boolean;
        };
        Insert: {
          code: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          code?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      dreams: {
        Row: {
          attendee_id: string | null;
          category: string | null;
          copied_from_id: string | null;
          created_at: string;
          description: string;
          details: Json;
          event_id: string | null;
          id: string;
          person_id: string | null;
          tags: string[] | null;
          tenant_id: string | null;
          user_id: string | null;
        };
        Insert: {
          attendee_id?: string | null;
          category?: string | null;
          copied_from_id?: string | null;
          created_at?: string;
          description: string;
          details?: Json;
          event_id?: string | null;
          id?: string;
          person_id?: string | null;
          tags?: string[] | null;
          tenant_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          attendee_id?: string | null;
          category?: string | null;
          copied_from_id?: string | null;
          created_at?: string;
          description?: string;
          details?: Json;
          event_id?: string | null;
          id?: string;
          person_id?: string | null;
          tags?: string[] | null;
          tenant_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "dreams_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dreams_copied_from_id_fkey";
            columns: ["copied_from_id"];
            isOneToOne: false;
            referencedRelation: "dreams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dreams_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "dreams_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      email_log: {
        Row: {
          attempts: number | null;
          attendee_id: string | null;
          dedupe_key: string | null;
          email_type: string;
          error: string | null;
          error_code: string | null;
          event_id: string | null;
          id: string;
          match_id: string | null;
          provider_message_id: string | null;
          sent_at: string;
          status: string;
          to_email: string | null;
          user_id: string | null;
        };
        Insert: {
          attempts?: number | null;
          attendee_id?: string | null;
          dedupe_key?: string | null;
          email_type: string;
          error?: string | null;
          error_code?: string | null;
          event_id?: string | null;
          id?: string;
          match_id?: string | null;
          provider_message_id?: string | null;
          sent_at?: string;
          status: string;
          to_email?: string | null;
          user_id?: string | null;
        };
        Update: {
          attempts?: number | null;
          attendee_id?: string | null;
          dedupe_key?: string | null;
          email_type?: string;
          error?: string | null;
          error_code?: string | null;
          event_id?: string | null;
          id?: string;
          match_id?: string | null;
          provider_message_id?: string | null;
          sent_at?: string;
          status?: string;
          to_email?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_log_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_log_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_log_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      event_attendees: {
        Row: {
          created_at: string;
          cross_event_opt_in: boolean;
          email: string;
          email_bounced_at: string | null;
          email_opt_out_at: string | null;
          email_verified: boolean;
          event_id: string;
          id: string;
          invited_at: string;
          login_token: string | null;
          login_token_expires_at: string | null;
          name: string;
          notification_email: string | null;
          onboarding_completed: boolean;
          onboarding_completed_at: string | null;
          person_id: string | null;
          tenant_id: string;
          token: string;
          token_expires_at: string | null;
          unsubscribe_token: string;
        };
        Insert: {
          created_at?: string;
          cross_event_opt_in?: boolean;
          email: string;
          email_bounced_at?: string | null;
          email_opt_out_at?: string | null;
          email_verified?: boolean;
          event_id: string;
          id?: string;
          invited_at?: string;
          login_token?: string | null;
          login_token_expires_at?: string | null;
          name: string;
          notification_email?: string | null;
          onboarding_completed?: boolean;
          onboarding_completed_at?: string | null;
          person_id?: string | null;
          tenant_id: string;
          token: string;
          token_expires_at?: string | null;
          unsubscribe_token?: string;
        };
        Update: {
          created_at?: string;
          cross_event_opt_in?: boolean;
          email?: string;
          email_bounced_at?: string | null;
          email_opt_out_at?: string | null;
          email_verified?: boolean;
          event_id?: string;
          id?: string;
          invited_at?: string;
          login_token?: string | null;
          login_token_expires_at?: string | null;
          name?: string;
          notification_email?: string | null;
          onboarding_completed?: boolean;
          onboarding_completed_at?: string | null;
          person_id?: string | null;
          tenant_id?: string;
          token?: string;
          token_expires_at?: string | null;
          unsubscribe_token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_attendees_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_attendees_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      event_customization: {
        Row: {
          categories: Json;
          created_at: string;
          details: Json;
          event_id: string;
          look: Json;
          matching: Json;
          published_at: string;
          published_by: string | null;
          questions: Json;
          updated_at: string;
          version: number;
          words: Json;
        };
        Insert: {
          categories?: Json;
          created_at?: string;
          details?: Json;
          event_id: string;
          look?: Json;
          matching?: Json;
          published_at?: string;
          published_by?: string | null;
          questions?: Json;
          updated_at?: string;
          version?: number;
          words?: Json;
        };
        Update: {
          categories?: Json;
          created_at?: string;
          details?: Json;
          event_id?: string;
          look?: Json;
          matching?: Json;
          published_at?: string;
          published_by?: string | null;
          questions?: Json;
          updated_at?: string;
          version?: number;
          words?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "event_customization_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: true;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          accent_color: string | null;
          closed_at: string | null;
          ai_budget_cents: number;
          ai_match_surfacing_threshold: number;
          ai_max_matches_per_person: number;
          ai_spend_cents: number;
          attendee_cap: number | null;
          category: string | null;
          cover_image_url: string | null;
          created_at: string;
          cross_event_matching: boolean;
          demographics_in_matching: boolean;
          description: string | null;
          ends_at: string | null;
          event_date: string | null;
          host_name: string | null;
          id: string;
          location: string | null;
          logo_url: string | null;
          match_delivery_timing: string;
          match_timing_preference: string | null;
          matching_mode: string;
          name: string;
          onboarding_headline: string | null;
          organization_id: string;
          organizer_id: string;
          payment_completed: boolean;
          quality_calibration: Json | null;
          reply_to: string | null;
          sender_name: string | null;
          starts_at: string | null;
          status: string;
          stripe_payment_intent_id: string | null;
          stripe_setup_intent_id: string | null;
          suggested_dreams: Json | null;
          suggested_gives: Json | null;
          tenant_id: string | null;
          timezone: string | null;
          updated_at: string;
        };
        Insert: {
          accent_color?: string | null;
          closed_at?: string | null;
          ai_budget_cents?: number;
          ai_match_surfacing_threshold?: number;
          ai_max_matches_per_person?: number;
          ai_spend_cents?: number;
          attendee_cap?: number | null;
          category?: string | null;
          cover_image_url?: string | null;
          created_at?: string;
          cross_event_matching?: boolean;
          demographics_in_matching?: boolean;
          description?: string | null;
          ends_at?: string | null;
          event_date?: string | null;
          host_name?: string | null;
          id?: string;
          location?: string | null;
          logo_url?: string | null;
          match_delivery_timing?: string;
          match_timing_preference?: string | null;
          matching_mode?: string;
          name: string;
          onboarding_headline?: string | null;
          organization_id?: string;
          organizer_id: string;
          payment_completed?: boolean;
          quality_calibration?: Json | null;
          reply_to?: string | null;
          sender_name?: string | null;
          starts_at?: string | null;
          status?: string;
          stripe_payment_intent_id?: string | null;
          stripe_setup_intent_id?: string | null;
          suggested_dreams?: Json | null;
          suggested_gives?: Json | null;
          tenant_id?: string | null;
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          accent_color?: string | null;
          closed_at?: string | null;
          ai_budget_cents?: number;
          ai_match_surfacing_threshold?: number;
          ai_max_matches_per_person?: number;
          ai_spend_cents?: number;
          attendee_cap?: number | null;
          category?: string | null;
          cover_image_url?: string | null;
          created_at?: string;
          cross_event_matching?: boolean;
          demographics_in_matching?: boolean;
          description?: string | null;
          ends_at?: string | null;
          event_date?: string | null;
          host_name?: string | null;
          id?: string;
          location?: string | null;
          logo_url?: string | null;
          match_delivery_timing?: string;
          match_timing_preference?: string | null;
          matching_mode?: string;
          name?: string;
          onboarding_headline?: string | null;
          organization_id?: string;
          organizer_id?: string;
          payment_completed?: boolean;
          quality_calibration?: Json | null;
          reply_to?: string | null;
          sender_name?: string | null;
          starts_at?: string | null;
          status?: string;
          stripe_payment_intent_id?: string | null;
          stripe_setup_intent_id?: string | null;
          suggested_dreams?: Json | null;
          suggested_gives?: Json | null;
          tenant_id?: string | null;
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      gives: {
        Row: {
          attendee_id: string | null;
          category: string | null;
          copied_from_id: string | null;
          created_at: string;
          description: string;
          details: Json;
          event_id: string | null;
          id: string;
          person_id: string | null;
          tags: string[] | null;
          tenant_id: string | null;
          user_id: string | null;
        };
        Insert: {
          attendee_id?: string | null;
          category?: string | null;
          copied_from_id?: string | null;
          created_at?: string;
          description: string;
          details?: Json;
          event_id?: string | null;
          id?: string;
          person_id?: string | null;
          tags?: string[] | null;
          tenant_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          attendee_id?: string | null;
          category?: string | null;
          copied_from_id?: string | null;
          created_at?: string;
          description?: string;
          details?: Json;
          event_id?: string | null;
          id?: string;
          person_id?: string | null;
          tags?: string[] | null;
          tenant_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "gives_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gives_copied_from_id_fkey";
            columns: ["copied_from_id"];
            isOneToOne: false;
            referencedRelation: "gives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gives_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gives_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      match_conversations: {
        Row: {
          created_at: string;
          dream_intro_body: string | null;
          dream_intro_created_at: string | null;
          event_id: string;
          id: string;
          match_id: string;
          realtime_channel_key: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          dream_intro_body?: string | null;
          dream_intro_created_at?: string | null;
          event_id: string;
          id?: string;
          match_id: string;
          realtime_channel_key?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          dream_intro_body?: string | null;
          dream_intro_created_at?: string | null;
          event_id?: string;
          id?: string;
          match_id?: string;
          realtime_channel_key?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_conversations_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_conversations_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: true;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      match_message_email_notifications: {
        Row: {
          conversation_id: string;
          created_at: string;
          event_id: string;
          id: string;
          last_message_created_at: string;
          last_message_id: string;
          last_sent_at: string;
          match_id: string;
          recipient_attendee_id: string;
          updated_at: string;
        };
        Insert: {
          conversation_id: string;
          created_at?: string;
          event_id: string;
          id?: string;
          last_message_created_at: string;
          last_message_id: string;
          last_sent_at?: string;
          match_id: string;
          recipient_attendee_id: string;
          updated_at?: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          event_id?: string;
          id?: string;
          last_message_created_at?: string;
          last_message_id?: string;
          last_sent_at?: string;
          match_id?: string;
          recipient_attendee_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_message_email_notifications_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "match_conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_message_email_notifications_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_message_email_notifications_last_message_id_fkey";
            columns: ["last_message_id"];
            isOneToOne: false;
            referencedRelation: "match_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_message_email_notifications_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_message_email_notifications_recipient_attendee_id_fkey";
            columns: ["recipient_attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      match_message_reads: {
        Row: {
          attendee_id: string;
          conversation_id: string;
          id: string;
          last_read_at: string;
        };
        Insert: {
          attendee_id: string;
          conversation_id: string;
          id?: string;
          last_read_at?: string;
        };
        Update: {
          attendee_id?: string;
          conversation_id?: string;
          id?: string;
          last_read_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_message_reads_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_message_reads_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "match_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      match_messages: {
        Row: {
          body: string;
          conversation_id: string;
          created_at: string;
          deleted_at: string | null;
          event_id: string;
          id: string;
          match_id: string;
          sender_attendee_id: string;
        };
        Insert: {
          body: string;
          conversation_id: string;
          created_at?: string;
          deleted_at?: string | null;
          event_id: string;
          id?: string;
          match_id: string;
          sender_attendee_id: string;
        };
        Update: {
          body?: string;
          conversation_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          event_id?: string;
          id?: string;
          match_id?: string;
          sender_attendee_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "match_conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_messages_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_messages_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_messages_sender_attendee_id_fkey";
            columns: ["sender_attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      match_suggestions: {
        Row: {
          added_to_reach_minimum: boolean;
          attendee_a_id: string | null;
          attendee_b_id: string | null;
          band: string | null;
          confidence: number | null;
          created_at: string;
          dream_description: string | null;
          dream_id: string | null;
          event_id: string;
          give_description: string | null;
          give_id: string | null;
          helpfulness_score: number | null;
          id: string;
          is_mutual: boolean;
          one_line_explanation: string | null;
          pair_state: string;
          reasoning: string | null;
          shown: boolean | null;
          status: string;
          triggering_lens: string | null;
          user_a_id: string | null;
          user_b_id: string | null;
          verification_reason: string | null;
          verification_status: string;
          attendee_explanation: string | null;
          attendee_talking_point: string | null;
          explanation_attempts: number;
          explanation_claimed_at: string | null;
        };
        Insert: {
          added_to_reach_minimum?: boolean;
          attendee_a_id?: string | null;
          attendee_b_id?: string | null;
          band?: string | null;
          confidence?: number | null;
          created_at?: string;
          dream_description?: string | null;
          dream_id?: string | null;
          event_id: string;
          give_description?: string | null;
          give_id?: string | null;
          helpfulness_score?: number | null;
          id?: string;
          is_mutual?: boolean;
          one_line_explanation?: string | null;
          pair_state?: string;
          reasoning?: string | null;
          shown?: boolean | null;
          status?: string;
          triggering_lens?: string | null;
          user_a_id?: string | null;
          user_b_id?: string | null;
          verification_reason?: string | null;
          verification_status?: string;
          attendee_explanation?: string | null;
          attendee_talking_point?: string | null;
          explanation_attempts?: number;
          explanation_claimed_at?: string | null;
        };
        Update: {
          added_to_reach_minimum?: boolean;
          attendee_a_id?: string | null;
          attendee_b_id?: string | null;
          band?: string | null;
          confidence?: number | null;
          created_at?: string;
          dream_description?: string | null;
          dream_id?: string | null;
          event_id?: string;
          give_description?: string | null;
          give_id?: string | null;
          helpfulness_score?: number | null;
          id?: string;
          is_mutual?: boolean;
          one_line_explanation?: string | null;
          pair_state?: string;
          reasoning?: string | null;
          shown?: boolean | null;
          status?: string;
          triggering_lens?: string | null;
          user_a_id?: string | null;
          user_b_id?: string | null;
          verification_reason?: string | null;
          verification_status?: string;
          attendee_explanation?: string | null;
          attendee_talking_point?: string | null;
          explanation_attempts?: number;
          explanation_claimed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "match_suggestions_attendee_a_id_fkey";
            columns: ["attendee_a_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_suggestions_attendee_b_id_fkey";
            columns: ["attendee_b_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_suggestions_dream_id_fkey";
            columns: ["dream_id"];
            isOneToOne: false;
            referencedRelation: "dreams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_suggestions_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_suggestions_give_id_fkey";
            columns: ["give_id"];
            isOneToOne: false;
            referencedRelation: "gives";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          accepted_by_a_at: string | null;
          accepted_by_b_at: string | null;
          attendee_a_id: string | null;
          attendee_b_id: string | null;
          created_at: string;
          direction: string;
          draft_text: string | null;
          dream_id: string | null;
          event_id: string;
          followup_sent_at: string | null;
          generated_email_body: string | null;
          generated_email_subject: string | null;
          give_id: string | null;
          giver_draft_text: string | null;
          giver_email_body: string | null;
          giver_email_subject: string | null;
          id: string;
          notified_at: string | null;
          outcome_note: string | null;
          receiver_draft_text: string | null;
          receiver_email_body: string | null;
          receiver_email_subject: string | null;
          responded_at: string | null;
          status: string;
          tenant_id: string;
          unlocked_at: string | null;
          user_a_id: string | null;
          user_b_id: string | null;
          why_sentence: string | null;
          attendee_explanation: string | null;
          attendee_talking_point: string | null;
        };
        Insert: {
          accepted_by_a_at?: string | null;
          accepted_by_b_at?: string | null;
          attendee_a_id?: string | null;
          attendee_b_id?: string | null;
          created_at?: string;
          direction: string;
          draft_text?: string | null;
          dream_id?: string | null;
          event_id: string;
          followup_sent_at?: string | null;
          generated_email_body?: string | null;
          generated_email_subject?: string | null;
          give_id?: string | null;
          giver_draft_text?: string | null;
          giver_email_body?: string | null;
          giver_email_subject?: string | null;
          id?: string;
          notified_at?: string | null;
          outcome_note?: string | null;
          receiver_draft_text?: string | null;
          receiver_email_body?: string | null;
          receiver_email_subject?: string | null;
          responded_at?: string | null;
          status?: string;
          tenant_id: string;
          unlocked_at?: string | null;
          user_a_id?: string | null;
          user_b_id?: string | null;
          why_sentence?: string | null;
          attendee_explanation?: string | null;
          attendee_talking_point?: string | null;
        };
        Update: {
          accepted_by_a_at?: string | null;
          accepted_by_b_at?: string | null;
          attendee_a_id?: string | null;
          attendee_b_id?: string | null;
          created_at?: string;
          direction?: string;
          draft_text?: string | null;
          dream_id?: string | null;
          event_id?: string;
          followup_sent_at?: string | null;
          generated_email_body?: string | null;
          generated_email_subject?: string | null;
          give_id?: string | null;
          giver_draft_text?: string | null;
          giver_email_body?: string | null;
          giver_email_subject?: string | null;
          id?: string;
          notified_at?: string | null;
          outcome_note?: string | null;
          receiver_draft_text?: string | null;
          receiver_email_body?: string | null;
          receiver_email_subject?: string | null;
          responded_at?: string | null;
          status?: string;
          tenant_id?: string;
          unlocked_at?: string | null;
          user_a_id?: string | null;
          user_b_id?: string | null;
          why_sentence?: string | null;
          attendee_explanation?: string | null;
          attendee_talking_point?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "matches_attendee_a_id_fkey";
            columns: ["attendee_a_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_attendee_b_id_fkey";
            columns: ["attendee_b_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_dream_id_fkey";
            columns: ["dream_id"];
            isOneToOne: false;
            referencedRelation: "dreams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_give_id_fkey";
            columns: ["give_id"];
            isOneToOne: false;
            referencedRelation: "gives";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_embeddings: {
        Row: {
          attendee_id: string;
          created_at: string;
          dream_id: string | null;
          embedding: string;
          event_id: string;
          give_id: string | null;
          id: string;
          source_kind: string;
          text_hash: string;
          updated_at: string;
        };
        Insert: {
          attendee_id: string;
          created_at?: string;
          dream_id?: string | null;
          embedding: string;
          event_id: string;
          give_id?: string | null;
          id?: string;
          source_kind: string;
          text_hash: string;
          updated_at?: string;
        };
        Update: {
          attendee_id?: string;
          created_at?: string;
          dream_id?: string | null;
          embedding?: string;
          event_id?: string;
          give_id?: string | null;
          id?: string;
          source_kind?: string;
          text_hash?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matching_embeddings_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_embeddings_dream_id_fkey";
            columns: ["dream_id"];
            isOneToOne: false;
            referencedRelation: "dreams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_embeddings_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_embeddings_give_id_fkey";
            columns: ["give_id"];
            isOneToOne: false;
            referencedRelation: "gives";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_feedback_logs: {
        Row: {
          action: string;
          actor_id: string;
          ai_score: number | null;
          created_at: string;
          dream_id: string;
          dream_text: string;
          event_id: string;
          give_id: string;
          give_text: string;
          id: string;
          source: string;
          triggering_lens: string | null;
        };
        Insert: {
          action: string;
          actor_id: string;
          ai_score?: number | null;
          created_at?: string;
          dream_id: string;
          dream_text: string;
          event_id: string;
          give_id: string;
          give_text: string;
          id?: string;
          source: string;
          triggering_lens?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string;
          ai_score?: number | null;
          created_at?: string;
          dream_id?: string;
          dream_text?: string;
          event_id?: string;
          give_id?: string;
          give_text?: string;
          id?: string;
          source?: string;
          triggering_lens?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "matching_feedback_logs_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_run_candidates: {
        Row: {
          attempts: number;
          created_at: string;
          dream_attendee_id: string;
          dream_id: string;
          dream_text_hash: string;
          error_message: string | null;
          event_id: string;
          give_attendee_id: string;
          give_id: string;
          give_text_hash: string;
          id: string;
          retrieval_score: number;
          run_id: string;
          state: string;
          updated_at: string;
        };
        Insert: {
          attempts?: number;
          created_at?: string;
          dream_attendee_id: string;
          dream_id: string;
          dream_text_hash: string;
          error_message?: string | null;
          event_id: string;
          give_attendee_id: string;
          give_id: string;
          give_text_hash: string;
          id?: string;
          retrieval_score: number;
          run_id: string;
          state?: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          dream_attendee_id?: string;
          dream_id?: string;
          dream_text_hash?: string;
          error_message?: string | null;
          event_id?: string;
          give_attendee_id?: string;
          give_id?: string;
          give_text_hash?: string;
          id?: string;
          retrieval_score?: number;
          run_id?: string;
          state?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matching_run_candidates_dream_attendee_id_fkey";
            columns: ["dream_attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_candidates_dream_id_fkey";
            columns: ["dream_id"];
            isOneToOne: false;
            referencedRelation: "dreams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_candidates_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_candidates_give_attendee_id_fkey";
            columns: ["give_attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_candidates_give_id_fkey";
            columns: ["give_id"];
            isOneToOne: false;
            referencedRelation: "gives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_candidates_run_id_fkey";
            columns: ["run_id"];
            isOneToOne: false;
            referencedRelation: "matching_runs";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_run_needs_manual_match: {
        Row: {
          attendee_id: string;
          created_at: string;
          event_id: string;
          match_count: number;
          run_id: string;
        };
        Insert: {
          attendee_id: string;
          created_at?: string;
          event_id: string;
          match_count: number;
          run_id: string;
        };
        Update: {
          attendee_id?: string;
          created_at?: string;
          event_id?: string;
          match_count?: number;
          run_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matching_run_needs_manual_match_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "event_attendees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_needs_manual_match_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matching_run_needs_manual_match_run_id_fkey";
            columns: ["run_id"];
            isOneToOne: false;
            referencedRelation: "matching_runs";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_runs: {
        Row: {
          completed_at: string | null;
          created_at: string;
          created_by: string;
          embedding_model: string;
          error_message: string | null;
          event_id: string;
          id: string;
          persisted_candidates: number;
          processed_candidates: number;
          prompt_version: string;
          retry_count: number;
          scoring_model: string;
          spend_cents: number;
          started_at: string | null;
          status: string;
          surfaced_candidates: number;
          total_candidates: number;
          updated_at: string;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          created_by: string;
          embedding_model: string;
          error_message?: string | null;
          event_id: string;
          id?: string;
          persisted_candidates?: number;
          processed_candidates?: number;
          prompt_version: string;
          retry_count?: number;
          scoring_model: string;
          spend_cents?: number;
          started_at?: string | null;
          status?: string;
          surfaced_candidates?: number;
          total_candidates?: number;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          created_by?: string;
          embedding_model?: string;
          error_message?: string | null;
          event_id?: string;
          id?: string;
          persisted_candidates?: number;
          processed_candidates?: number;
          prompt_version?: string;
          retry_count?: number;
          scoring_model?: string;
          spend_cents?: number;
          started_at?: string | null;
          status?: string;
          surfaced_candidates?: number;
          total_candidates?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matching_runs_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      matching_scores: {
        Row: {
          created_at: string;
          dream_text_hash: string;
          give_text_hash: string;
          helpfulness_score: number;
          one_line_explanation: string;
          prompt_version: string;
          scoring_model: string;
          triggering_lens: string;
          verification_reason: string | null;
          verification_status: string;
        };
        Insert: {
          created_at?: string;
          dream_text_hash: string;
          give_text_hash: string;
          helpfulness_score: number;
          one_line_explanation: string;
          prompt_version: string;
          scoring_model: string;
          triggering_lens: string;
          verification_reason?: string | null;
          verification_status: string;
        };
        Update: {
          created_at?: string;
          dream_text_hash?: string;
          give_text_hash?: string;
          helpfulness_score?: number;
          one_line_explanation?: string;
          prompt_version?: string;
          scoring_model?: string;
          triggering_lens?: string;
          verification_reason?: string | null;
          verification_status?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          created_at: string;
          organization_id: string;
          role: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          organization_id: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          organization_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      people: {
        Row: {
          auth_user_id: string | null;
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          email: string;
          first_event_id: string | null;
          home_intro_seen_at: string | null;
          id: string;
          last_event_id: string | null;
          password_set_at: string | null;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          auth_user_id?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          email: string;
          first_event_id?: string | null;
          home_intro_seen_at?: string | null;
          id?: string;
          last_event_id?: string | null;
          password_set_at?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          auth_user_id?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          email?: string;
          first_event_id?: string | null;
          home_intro_seen_at?: string | null;
          id?: string;
          last_event_id?: string | null;
          password_set_at?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "people_first_event_id_fkey";
            columns: ["first_event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "people_last_event_id_fkey";
            columns: ["last_event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      users_profiles: {
        Row: {
          bio: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          deleted_at: string | null;
          email: string;
          host_name: string | null;
          id: string;
          is_active: boolean;
          is_deleted: boolean;
          name: string | null;
          notification_prefs: Json;
          notification_unsubscribe_token: string;
          occupation: string | null;
          personal_link: string | null;
          photo_url: string | null;
          tenant_id: string | null;
          updated_at: string;
          user_role: string;
        };
        Insert: {
          bio?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          email: string;
          host_name?: string | null;
          id: string;
          is_active?: boolean;
          is_deleted?: boolean;
          name?: string | null;
          notification_prefs?: Json;
          notification_unsubscribe_token?: string;
          occupation?: string | null;
          personal_link?: string | null;
          photo_url?: string | null;
          tenant_id?: string | null;
          updated_at?: string;
          user_role?: string;
        };
        Update: {
          bio?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          email?: string;
          host_name?: string | null;
          id?: string;
          is_active?: boolean;
          is_deleted?: boolean;
          name?: string | null;
          notification_prefs?: Json;
          notification_unsubscribe_token?: string;
          occupation?: string | null;
          personal_link?: string | null;
          photo_url?: string | null;
          tenant_id?: string | null;
          updated_at?: string;
          user_role?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_ai_match_suggestion: {
        Args: { p_event_id: string; p_suggestion_id: string };
        Returns: string;
      };
      apply_match_balance: {
        Args: {
          p_event_id: string;
          p_needs: Json;
          p_run_id: string;
          p_suggestions: Json;
        };
        Returns: undefined;
      };
      armor: {
        Args: { "": string };
        Returns: string;
      };
      auth_user_id_for_email: {
        Args: { p_email: string };
        Returns: string;
      };
      can_manage_ai_event: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      claim_explanation_batch: {
        Args: { p_event_id: string; p_limit?: number };
        Returns: {
          added_to_reach_minimum: boolean;
          attendee_a_id: string | null;
          attendee_b_id: string | null;
          attendee_explanation: string | null;
          attendee_talking_point: string | null;
          band: string | null;
          confidence: number | null;
          created_at: string;
          dream_description: string | null;
          dream_id: string | null;
          event_id: string;
          explanation_attempts: number;
          explanation_claimed_at: string | null;
          give_description: string | null;
          give_id: string | null;
          helpfulness_score: number | null;
          id: string;
          is_mutual: boolean;
          one_line_explanation: string | null;
          pair_state: string;
          reasoning: string | null;
          shown: boolean | null;
          status: string;
          triggering_lens: string | null;
          user_a_id: string | null;
          user_b_id: string | null;
          verification_reason: string | null;
          verification_status: string;
        }[];
      };
      claim_matching_candidates: {
        Args: { p_limit?: number; p_run_id: string };
        Returns: {
          attempts: number;
          created_at: string;
          dream_attendee_id: string;
          dream_id: string;
          dream_text_hash: string;
          error_message: string | null;
          event_id: string;
          give_attendee_id: string;
          give_id: string;
          give_text_hash: string;
          id: string;
          retrieval_score: number;
          run_id: string;
          state: string;
          updated_at: string;
        }[];
      };
      count_ready_attendees: {
        Args: { p_event_id: string };
        Returns: number;
      };
      create_manual_match_with_feedback: {
        Args: { p_dream_id: string; p_event_id: string; p_give_id: string };
        Returns: string;
      };
      create_manual_matches_with_feedback: {
        Args: { p_event_id: string; p_pairs: Json };
        Returns: {
          created_dream_id: string;
          created_give_id: string;
          created_match_id: string;
        }[];
      };
      dearmor: {
        Args: { "": string };
        Returns: string;
      };
      deny_ai_match_suggestion: {
        Args: { p_event_id: string; p_suggestion_id: string };
        Returns: string;
      };
      event_demographics_summary: {
        Args: { p_event_id: string };
        Returns: {
          count: number;
          field: string;
          value: string;
        }[];
      };
      gen_random_bytes: {
        Args: { "": number };
        Returns: string;
      };
      gen_random_uuid: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      gen_salt: {
        Args: { "": string };
        Returns: string;
      };
      my_sessions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          created_at: string;
          last_active: string;
          user_agent: string | null;
          is_current: boolean;
        }[];
      };
      revoke_my_session: {
        Args: { p_session_id: string };
        Returns: boolean;
      };
      ensure_organization_for_user: {
        Args: { p_user_id: string };
        Returns: string;
      };
      get_my_tenant_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      list_ready_attendees: {
        Args: { p_event_id: string };
        Returns: { attendee_id: string }[];
      };
      pgp_armor_headers: {
        Args: { "": string };
        Returns: Record<string, unknown>[];
      };
      pgp_key_id: {
        Args: { "": string };
        Returns: string;
      };
      publish_event_customization: {
        Args: {
          p_categories: Json;
          p_details: Json;
          p_event_id: string;
          p_look: Json;
          p_matching: Json;
          p_questions: Json;
          p_user_id: string;
          p_words: Json;
        };
        Returns: number;
      };
      record_ai_spend: {
        Args: {
          p_cost_cents: number;
          p_event_id: string;
          p_input_tokens: number;
          p_model: string;
          p_output_tokens: number;
          p_purpose: string;
          p_run_id: string;
        };
        Returns: {
          budget_cents: number;
          spend_cents: number;
        }[];
      };
      recover_stuck_matching_runs: {
        Args: { p_stale_minutes?: number };
        Returns: number;
      };
      release_explanation_claims: {
        Args: { p_ids: string[]; p_refund: boolean };
        Returns: undefined;
      };
      retrieve_matching_candidates: {
        Args: { p_event_id: string; p_per_dream?: number; p_run_id: string };
        Returns: number;
      };
      save_attendee_explanations: {
        Args: { p_items: Json };
        Returns: undefined;
      };
      uuid_generate_v1: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_generate_v1mc: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_generate_v3: {
        Args: { name: string; namespace: string };
        Returns: string;
      };
      uuid_generate_v4: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_generate_v5: {
        Args: { name: string; namespace: string };
        Returns: string;
      };
      uuid_nil: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_ns_dns: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_ns_oid: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_ns_url: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      uuid_ns_x500: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
