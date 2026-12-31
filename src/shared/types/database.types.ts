export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      deleted_private_names: {
        Row: {
          name_hash: string
          outing_id: string
        }
        Insert: {
          name_hash: string
          outing_id: string
        }
        Update: {
          name_hash?: string
          outing_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deleted_private_names_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_places: {
        Row: {
          created_at: string
          place_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          place_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          place_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_places_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_group_members: {
        Row: {
          group_id: string
          user_id: string
        }
        Insert: {
          group_id: string
          user_id: string
        }
        Update: {
          group_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "friend_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_groups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          friend_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          friend_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          friends: boolean
          outing_invites: boolean
          outing_updates: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          friends?: boolean
          outing_invites?: boolean
          outing_updates?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          friends?: boolean
          outing_invites?: boolean
          outing_updates?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string
          created_at: string
          data: Json
          id: string
          outing_id: string | null
          read_at: string | null
          sent_at: string | null
          subject: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          body: string
          created_at?: string
          data?: Json
          id?: string
          outing_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          subject?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string
          created_at?: string
          data?: Json
          id?: string
          outing_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          subject?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      osm_place_details: {
        Row: {
          city: string | null
          fetched_at: string
          osm_id: number
          osm_type: string
          tags: Json
        }
        Insert: {
          city?: string | null
          fetched_at?: string
          osm_id: number
          osm_type: string
          tags?: Json
        }
        Update: {
          city?: string | null
          fetched_at?: string
          osm_id?: number
          osm_type?: string
          tags?: Json
        }
        Relationships: []
      }
      outing_activities: {
        Row: {
          chosen: boolean
          created_at: string
          day: string | null
          id: string
          note: string | null
          outing_id: string
          place_id: string | null
          proposed_by: string
          title: string
          updated_at: string
        }
        Insert: {
          chosen?: boolean
          created_at?: string
          day?: string | null
          id?: string
          note?: string | null
          outing_id: string
          place_id?: string | null
          proposed_by: string
          title: string
          updated_at?: string
        }
        Update: {
          chosen?: boolean
          created_at?: string
          day?: string | null
          id?: string
          note?: string | null
          outing_id?: string
          place_id?: string | null
          proposed_by?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_activities_candidate_day"
            columns: ["outing_id", "day"]
            isOneToOne: false
            referencedRelation: "outing_days"
            referencedColumns: ["outing_id", "day"]
          },
          {
            foreignKeyName: "outing_activities_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_activities_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_activities_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_activity_votes: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          outing_id: string
          updated_at: string
          user_id: string
          vote: Database["public"]["Enums"]["activity_vote"]
        }
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          outing_id: string
          updated_at?: string
          user_id: string
          vote: Database["public"]["Enums"]["activity_vote"]
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          outing_id?: string
          updated_at?: string
          user_id?: string
          vote?: Database["public"]["Enums"]["activity_vote"]
        }
        Relationships: [
          {
            foreignKeyName: "outing_activity_votes_activity_fk"
            columns: ["activity_id", "outing_id"]
            isOneToOne: false
            referencedRelation: "outing_activities"
            referencedColumns: ["id", "outing_id"]
          },
          {
            foreignKeyName: "outing_activity_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_answers: {
        Row: {
          activity_type:
            | Database["public"]["Enums"]["outing_activity_type"]
            | null
          budget: Database["public"]["Enums"]["outing_budget"] | null
          created_at: string
          day_preferences: string[]
          eat_before: boolean | null
          id: string
          outing_id: string
          period_end: string | null
          period_start: string | null
          place_wish: string | null
          preferred_time: string | null
          updated_at: string
          user_id: string
          wishes: string[]
        }
        Insert: {
          activity_type?:
            | Database["public"]["Enums"]["outing_activity_type"]
            | null
          budget?: Database["public"]["Enums"]["outing_budget"] | null
          created_at?: string
          day_preferences?: string[]
          eat_before?: boolean | null
          id?: string
          outing_id: string
          period_end?: string | null
          period_start?: string | null
          place_wish?: string | null
          preferred_time?: string | null
          updated_at?: string
          user_id: string
          wishes?: string[]
        }
        Update: {
          activity_type?:
            | Database["public"]["Enums"]["outing_activity_type"]
            | null
          budget?: Database["public"]["Enums"]["outing_budget"] | null
          created_at?: string
          day_preferences?: string[]
          eat_before?: boolean | null
          id?: string
          outing_id?: string
          period_end?: string | null
          period_start?: string | null
          place_wish?: string | null
          preferred_time?: string | null
          updated_at?: string
          user_id?: string
          wishes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "outing_answers_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_availabilities: {
        Row: {
          created_at: string
          day: string
          end_time: string
          id: string
          outing_id: string
          start_time: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          end_time: string
          id?: string
          outing_id: string
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          end_time?: string
          id?: string
          outing_id?: string
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_availabilities_candidate_day"
            columns: ["outing_id", "day"]
            isOneToOne: false
            referencedRelation: "outing_days"
            referencedColumns: ["outing_id", "day"]
          },
          {
            foreignKeyName: "outing_availabilities_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_availabilities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_days: {
        Row: {
          created_at: string
          day: string
          from_vote: boolean
          id: string
          outing_id: string
        }
        Insert: {
          created_at?: string
          day: string
          from_vote?: boolean
          id?: string
          outing_id: string
        }
        Update: {
          created_at?: string
          day?: string
          from_vote?: boolean
          id?: string
          outing_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_days_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_participants: {
        Row: {
          id: string
          invited_at: string
          invited_by: string | null
          outing_id: string
          reminded_at: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["participant_status"]
          user_id: string
        }
        Insert: {
          id?: string
          invited_at?: string
          invited_by?: string | null
          outing_id: string
          reminded_at?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["participant_status"]
          user_id: string
        }
        Update: {
          id?: string
          invited_at?: string
          invited_by?: string | null
          outing_id?: string
          reminded_at?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["participant_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_participants_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_participants_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_planned_times: {
        Row: {
          outing_id: string
          planned_at: string | null
          step_id: string | null
        }
        Insert: {
          outing_id: string
          planned_at?: string | null
          step_id?: string | null
        }
        Update: {
          outing_id?: string
          planned_at?: string | null
          step_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outing_planned_times_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_planned_times_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "planned_outings"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_presences: {
        Row: {
          outing_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          outing_id: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          outing_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_presences_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_presences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outing_step_options: {
        Row: {
          created_at: string
          id: string
          outing_id: string
          place_id: string | null
          proposed_by: string | null
          step_id: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          outing_id: string
          place_id?: string | null
          proposed_by?: string | null
          step_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          outing_id?: string
          place_id?: string | null
          proposed_by?: string | null
          step_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_step_options_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_step_options_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_step_options_step_fk"
            columns: ["step_id", "outing_id"]
            isOneToOne: false
            referencedRelation: "planned_outings"
            referencedColumns: ["id", "outing_id"]
          },
        ]
      }
      outing_step_votes: {
        Row: {
          created_at: string
          is_group: boolean
          option_id: string
          outing_id: string
          step_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_group?: boolean
          option_id: string
          outing_id: string
          step_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_group?: boolean
          option_id?: string
          outing_id?: string
          step_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outing_step_votes_option_fk"
            columns: ["option_id", "step_id"]
            isOneToOne: false
            referencedRelation: "outing_step_options"
            referencedColumns: ["id", "step_id"]
          },
          {
            foreignKeyName: "outing_step_votes_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outing_step_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outings: {
        Row: {
          cover_image: string | null
          created_at: string
          created_by: string
          description: string | null
          guests_can_choose_day: boolean
          guests_can_edit: boolean
          guests_can_invite: boolean
          id: string
          outing_type: Database["public"]["Enums"]["outing_type"] | null
          start_date: string | null
          status: Database["public"]["Enums"]["outing_status"]
          title: string
          updated_at: string
          lasts_until: string | null
        }
        Insert: {
          cover_image?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          guests_can_choose_day?: boolean
          guests_can_edit?: boolean
          guests_can_invite?: boolean
          id?: string
          outing_type?: Database["public"]["Enums"]["outing_type"] | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["outing_status"]
          title: string
          updated_at?: string
        }
        Update: {
          cover_image?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          guests_can_choose_day?: boolean
          guests_can_edit?: boolean
          guests_can_invite?: boolean
          id?: string
          outing_type?: Database["public"]["Enums"]["outing_type"] | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["outing_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      place_google_links: {
        Row: {
          checked_at: string
          google_place_id: string | null
          source: string
          source_ref: string
          status: string
        }
        Insert: {
          checked_at?: string
          google_place_id?: string | null
          source: string
          source_ref: string
          status: string
        }
        Update: {
          checked_at?: string
          google_place_id?: string | null
          source?: string
          source_ref?: string
          status?: string
        }
        Relationships: []
      }
      place_hours_proposals: {
        Row: {
          created_at: string
          id: string
          no_count: number
          periods: Json
          place_id: string
          proposed_by: string
          status: Database["public"]["Enums"]["place_hours_status"]
          updated_at: string
          yes_count: number
        }
        Insert: {
          created_at?: string
          id?: string
          no_count?: number
          periods: Json
          place_id: string
          proposed_by: string
          status?: Database["public"]["Enums"]["place_hours_status"]
          updated_at?: string
          yes_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          no_count?: number
          periods?: Json
          place_id?: string
          proposed_by?: string
          status?: Database["public"]["Enums"]["place_hours_status"]
          updated_at?: string
          yes_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "place_hours_proposals_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      place_hours_votes: {
        Row: {
          created_at: string
          is_correct: boolean
          proposal_id: string
          voter_id: string
        }
        Insert: {
          created_at?: string
          is_correct: boolean
          proposal_id: string
          voter_id: string
        }
        Update: {
          created_at?: string
          is_correct?: boolean
          proposal_id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "place_hours_votes_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "place_hours_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      place_photo_reports: {
        Row: {
          created_at: string
          photo_id: string
          reason: string
          reported_by: string
        }
        Insert: {
          created_at?: string
          photo_id: string
          reason: string
          reported_by: string
        }
        Update: {
          created_at?: string
          photo_id?: string
          reason?: string
          reported_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "place_photo_reports_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "place_photos"
            referencedColumns: ["id"]
          },
        ]
      }
      place_photo_upload_log: {
        Row: {
          created_at: string
          photo_id: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          photo_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          photo_id?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      place_photos: {
        Row: {
          created_at: string
          height: number
          id: string
          is_hidden: boolean
          place_id: string
          report_count: number
          storage_path: string
          thumbnail_path: string
          uploaded_by: string
          width: number
        }
        Insert: {
          created_at?: string
          height: number
          id: string
          is_hidden?: boolean
          place_id: string
          report_count?: number
          storage_path: string
          thumbnail_path: string
          uploaded_by: string
          width: number
        }
        Update: {
          created_at?: string
          height?: number
          id?: string
          is_hidden?: boolean
          place_id?: string
          report_count?: number
          storage_path?: string
          thumbnail_path?: string
          uploaded_by?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "place_photos_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      place_reviews: {
        Row: {
          author_id: string
          comment: string | null
          created_at: string
          id: string
          place_id: string
          rating: number
          updated_at: string
        }
        Insert: {
          author_id: string
          comment?: string | null
          created_at?: string
          id?: string
          place_id: string
          rating: number
          updated_at?: string
        }
        Update: {
          author_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          place_id?: string
          rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "place_reviews_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      places: {
        Row: {
          address: string | null
          category: Database["public"]["Enums"]["place_category"] | null
          city: string | null
          country_code: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          images: string[] | null
          is_public: boolean
          location: unknown
          metadata: Json | null
          name: string | null
          opening_hours: string | null
          phone: string | null
          postcode: string | null
          price_range: string | null
          rating: number | null
          reviews_count: number | null
          search_vector: unknown
          source: Database["public"]["Enums"]["place_source"]
          source_id: string | null
          source_id_refreshed_at: string | null
          source_url: string | null
          street: string | null
          tags: string[] | null
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          category?: Database["public"]["Enums"]["place_category"] | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          images?: string[] | null
          is_public?: boolean
          location?: unknown
          metadata?: Json | null
          name?: string | null
          opening_hours?: string | null
          phone?: string | null
          postcode?: string | null
          price_range?: string | null
          rating?: number | null
          reviews_count?: number | null
          search_vector?: unknown
          source?: Database["public"]["Enums"]["place_source"]
          source_id?: string | null
          source_id_refreshed_at?: string | null
          source_url?: string | null
          street?: string | null
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          category?: Database["public"]["Enums"]["place_category"] | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          images?: string[] | null
          is_public?: boolean
          location?: unknown
          metadata?: Json | null
          name?: string | null
          opening_hours?: string | null
          phone?: string | null
          postcode?: string | null
          price_range?: string | null
          rating?: number | null
          reviews_count?: number | null
          search_vector?: unknown
          source?: Database["public"]["Enums"]["place_source"]
          source_id?: string | null
          source_id_refreshed_at?: string | null
          source_url?: string | null
          street?: string | null
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      planned_outings: {
        Row: {
          activity_id: string | null
          choice_status: string | null
          created_at: string
          created_by: string
          decided_option_id: string | null
          description: string | null
          duration_min: number | null
          ended_outing: boolean
          finished_at: string | null
          id: string
          notes: string | null
          outing_id: string
          place_id: string | null
          question_title: string | null
          scheduled_for: string
          started_at: string | null
          status: Database["public"]["Enums"]["planned_outing_status"]
          title: string
          updated_at: string
        }
        Insert: {
          activity_id?: string | null
          choice_status?: string | null
          created_at?: string
          created_by: string
          decided_option_id?: string | null
          description?: string | null
          duration_min?: number | null
          ended_outing?: boolean
          finished_at?: string | null
          id?: string
          notes?: string | null
          outing_id: string
          place_id?: string | null
          question_title?: string | null
          scheduled_for: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["planned_outing_status"]
          title: string
          updated_at?: string
        }
        Update: {
          activity_id?: string | null
          choice_status?: string | null
          created_at?: string
          created_by?: string
          decided_option_id?: string | null
          description?: string | null
          duration_min?: number | null
          ended_outing?: boolean
          finished_at?: string | null
          id?: string
          notes?: string | null
          outing_id?: string
          place_id?: string | null
          question_title?: string | null
          scheduled_for?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["planned_outing_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planned_outings_activity_fk"
            columns: ["activity_id", "outing_id"]
            isOneToOne: false
            referencedRelation: "outing_activities"
            referencedColumns: ["id", "outing_id"]
          },
          {
            foreignKeyName: "planned_outings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planned_outings_decided_option_fk"
            columns: ["decided_option_id", "id"]
            isOneToOne: false
            referencedRelation: "outing_step_options"
            referencedColumns: ["id", "step_id"]
          },
          {
            foreignKeyName: "planned_outings_outing_id_fkey"
            columns: ["outing_id"]
            isOneToOne: false
            referencedRelation: "outings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planned_outings_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          device_name: string | null
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          device_name?: string | null
          id?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_name?: string | null
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown
          f_table_catalog: unknown
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown
          f_table_catalog: string | null
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: { Args: never; Returns: string }
      _postgis_scripts_pgsql_version: { Args: never; Returns: string }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _postgis_stats: {
        Args: { ""?: string; att_name: string; tbl: unknown }
        Returns: string
      }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_sortablehash: { Args: { geom: unknown }; Returns: number }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      add_place_photo: {
        Args: {
          p_height: number
          p_photo_id: string
          p_place_id: string
          p_width: number
        }
        Returns: {
          created_at: string
          height: number
          id: string
          is_hidden: boolean
          place_id: string
          report_count: number
          storage_path: string
          thumbnail_path: string
          uploaded_by: string
          width: number
        }
        SetofOptions: {
          from: "*"
          to: "place_photos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      addauth: { Args: { "": string }; Returns: boolean }
      addgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
      apply_outing_planning: {
        Args: { p_outing_id: string; p_placements: Json; p_steps: Json }
        Returns: undefined
      }
      assert_can_end_outing: {
        Args: { p_outing: Database["public"]["Tables"]["outings"]["Row"] }
        Returns: undefined
      }
      can_choose_outing_day: { Args: { p_outing_id: string }; Returns: boolean }
      can_edit_outing: { Args: { p_outing_id: string }; Returns: boolean }
      can_invite_to_outing: { Args: { p_outing_id: string }; Returns: boolean }
      can_view_profile_email: { Args: { p_target: string }; Returns: boolean }
      choose_outing_activity: {
        Args: { p_activity_id: string }
        Returns: undefined
      }
      choose_step_option: {
        Args: { p_chosen: boolean; p_option_id: string }
        Returns: undefined
      }
      create_friend_group: {
        Args: { p_member_ids: string[]; p_name: string }
        Returns: string
      }
      create_outing_with_invites: {
        Args: {
          p_days: string[]
          p_invitee_ids: string[]
          p_outing_type?: Database["public"]["Enums"]["outing_type"]
          p_slots: Json
          p_title: string
        }
        Returns: string
      }
      decide_outing_step: {
        Args: { p_option_id?: string; p_step_id: string }
        Returns: undefined
      }
      delay_outing_step: {
        Args: { p_minutes: number; p_step_id: string }
        Returns: undefined
      }
      delete_place_photo: { Args: { p_photo_id: string }; Returns: undefined }
      disablelongtransactions: { Args: never; Returns: string }
      display_name_of: { Args: { p_user_id: string }; Returns: string }
      draw_outing_activity: {
        Args: { p_day?: string; p_outing_id: string }
        Returns: string
      }
      dropgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { column_name: string; table_name: string }; Returns: string }
      dropgeometrytable:
        | {
            Args: {
              catalog_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { schema_name: string; table_name: string }; Returns: string }
        | { Args: { table_name: string }; Returns: string }
      enablelongtransactions: { Args: never; Returns: string }
      enqueue_notification: {
        Args: {
          p_actor_id: string
          p_body: string
          p_data: Json
          p_outing_id?: string
          p_repeated_body?: string
          p_subject?: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: undefined
      }
      ensure_google_place: {
        Args: { p_google_place_id: string }
        Returns: string
      }
      equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      finish_outing: { Args: { p_outing_id: string }; Returns: undefined }
      geometry: { Args: { "": string }; Returns: unknown }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geomfromewkt: { Args: { "": string }; Returns: unknown }
      get_favorite_places: {
        Args: never
        Returns: {
          address: string
          category: Database["public"]["Enums"]["place_category"]
          city: string
          country_code: string
          description: string
          favorited_at: string
          id: string
          images: string[]
          latitude: number
          longitude: number
          name: string
          opening_hours: string
          phone: string
          postcode: string
          price_range: string
          rating: number
          reviews_count: number
          source: Database["public"]["Enums"]["place_source"]
          source_id: string
          source_url: string
          street: string
          tags: string[]
          website: string
        }[]
      }
      get_place_contribution_summaries: {
        Args: { p_place_ids: string[] }
        Returns: {
          average_rating: number
          confirmed_hours: Json
          photo_count: number
          place_id: string
          review_count: number
        }[]
      }
      get_profiles: {
        Args: { p_ids: string[] }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          id: string
        }[]
      }
      gettransactionid: { Args: never; Returns: unknown }
      invite_friends_to_outing: {
        Args: {
          p_invitee_ids: string[]
          p_inviter_id: string
          p_outing_id: string
        }
        Returns: number
      }
      invite_to_outing: {
        Args: { p_invitee_ids: string[]; p_outing_id: string }
        Returns: number
      }
      is_outing_attendee: { Args: { p_outing_id: string }; Returns: boolean }
      is_outing_long_past: {
        Args: { p_outing: Database["public"]["Tables"]["outings"]["Row"] }
        Returns: boolean
      }
      is_outing_member: { Args: { p_outing_id: string }; Returns: boolean }
      is_outing_organizer: {
        Args: { p_outing_id: string; p_user_id: string }
        Returns: boolean
      }
      is_outing_participant: {
        Args: { p_outing_id: string; p_user_id: string }
        Returns: boolean
      }
      is_place_photo_object_path: { Args: { p_name: string }; Returns: boolean }
      is_place_shared_with_me: {
        Args: { p_place_id: string }
        Returns: boolean
      }
      is_place_visible: { Args: { p_place_id: string }; Returns: boolean }
      is_valid_opening_periods: { Args: { p_periods: Json }; Returns: boolean }
      lasts_until: {
        Args: { "": Database["public"]["Tables"]["outings"]["Row"] }
        Returns: {
          error: true
        } & "the function public.lasts_until with parameter or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache"
      }
      link_google_place: {
        Args: {
          p_google_place_id?: string
          p_source: string
          p_source_ref: string
        }
        Returns: undefined
      }
      lock_live_outing: {
        Args: {
          p_outing_id: string
          p_status: Database["public"]["Enums"]["outing_status"]
        }
        Returns: {
          cover_image: string | null
          created_at: string
          created_by: string
          description: string | null
          guests_can_choose_day: boolean
          guests_can_edit: boolean
          guests_can_invite: boolean
          id: string
          outing_type: Database["public"]["Enums"]["outing_type"] | null
          start_date: string | null
          status: Database["public"]["Enums"]["outing_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "outings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lock_outing_step: {
        Args: { p_editors_only: boolean; p_step_id: string }
        Returns: {
          activity_id: string | null
          choice_status: string | null
          created_at: string
          created_by: string
          decided_option_id: string | null
          description: string | null
          duration_min: number | null
          ended_outing: boolean
          finished_at: string | null
          id: string
          notes: string | null
          outing_id: string
          place_id: string | null
          question_title: string | null
          scheduled_for: string
          started_at: string | null
          status: Database["public"]["Enums"]["planned_outing_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "planned_outings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      longtransactionsenabled: { Args: never; Returns: boolean }
      lower_outing_start_date: {
        Args: { p_earliest: string; p_outing_id: string }
        Returns: undefined
      }
      mark_notifications_read: { Args: { p_until: string }; Returns: undefined }
      move_outing_to_step: {
        Args: { p_outing_id: string; p_step_id: string }
        Returns: undefined
      }
      notified_step_name: {
        Args: { p_step: Database["public"]["Tables"]["planned_outings"]["Row"] }
        Returns: string
      }
      notify_moved_steps: {
        Args: { p_outing_id: string; p_step_ids: string[] }
        Returns: undefined
      }
      notify_outing_attendees: {
        Args: {
          p_at?: string
          p_outing: Database["public"]["Tables"]["outings"]["Row"]
          p_repeated_text?: string
          p_subject?: string
          p_text: string
          p_title: string
          p_type: string
        }
        Returns: undefined
      }
      notify_outing_hours: {
        Args: { p_at?: string; p_outing_id: string; p_text: string }
        Returns: undefined
      }
      osm_place_detail_tag_keys: { Args: never; Returns: string[] }
      outing_day: { Args: { p_date: string }; Returns: string }
      outing_map_places: {
        Args: { p_outing_id: string }
        Returns: {
          address: string
          category: Database["public"]["Enums"]["place_category"]
          google_place_id: string
          id: string
          is_mine: boolean
          is_public: boolean
          latitude: number
          longitude: number
          name: string
        }[]
      }
      place_outing_activity: {
        Args: {
          p_activity_id: string
          p_duration_min: number
          p_scheduled_for: string
        }
        Returns: string
      }
      place_photo_uploads_last_day: { Args: never; Returns: number }
      populate_geometry_columns:
        | { Args: { tbl_oid: unknown; use_typmod?: boolean }; Returns: number }
        | { Args: { use_typmod?: boolean }; Returns: string }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_extensions_upgrade: { Args: never; Returns: string }
      postgis_full_version: { Args: never; Returns: string }
      postgis_geos_version: { Args: never; Returns: string }
      postgis_lib_build_date: { Args: never; Returns: string }
      postgis_lib_revision: { Args: never; Returns: string }
      postgis_lib_version: { Args: never; Returns: string }
      postgis_libjson_version: { Args: never; Returns: string }
      postgis_liblwgeom_version: { Args: never; Returns: string }
      postgis_libprotobuf_version: { Args: never; Returns: string }
      postgis_libxml_version: { Args: never; Returns: string }
      postgis_proj_version: { Args: never; Returns: string }
      postgis_scripts_build_date: { Args: never; Returns: string }
      postgis_scripts_installed: { Args: never; Returns: string }
      postgis_scripts_released: { Args: never; Returns: string }
      postgis_svn_version: { Args: never; Returns: string }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_version: { Args: never; Returns: string }
      postgis_wagyu_version: { Args: never; Returns: string }
      postpone_outing: {
        Args: { p_outing_id: string; p_start_date: string }
        Returns: undefined
      }
      private_name_hash: { Args: { p_name: string }; Returns: string }
      propose_place_hours: {
        Args: { p_periods: Json; p_place_id: string }
        Returns: {
          created_at: string
          id: string
          no_count: number
          periods: Json
          place_id: string
          proposed_by: string
          status: Database["public"]["Enums"]["place_hours_status"]
          updated_at: string
          yes_count: number
        }
        SetofOptions: {
          from: "*"
          to: "place_hours_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      propose_step_option: {
        Args: { p_place_id?: string; p_step_id: string; p_title: string }
        Returns: string
      }
      register_push_token: {
        Args: { p_device_name?: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      remind_outing_guest: {
        Args: { p_outing_id: string; p_user_id: string }
        Returns: undefined
      }
      reopen_outing_activities: {
        Args: { p_day?: string; p_outing_id: string }
        Returns: undefined
      }
      reopen_outing_step: { Args: { p_step_id: string }; Returns: undefined }
      replace_outing_availabilities: {
        Args: { p_outing_id: string; p_slots: Json; p_user_id: string }
        Returns: undefined
      }
      report_place_photo: {
        Args: { p_photo_id: string; p_reason: string }
        Returns: boolean
      }
      reschedule_outing_steps: {
        Args: { p_outing_id: string; p_steps: Json }
        Returns: undefined
      }
      respond_to_outing_invitation: {
        Args: {
          p_outing_id: string
          p_slots: Json
          p_status: Database["public"]["Enums"]["participant_status"]
        }
        Returns: undefined
      }
      resume_outing: { Args: { p_outing_id: string }; Returns: undefined }
      save_step_vote: {
        Args: {
          p_option_id: string
          p_step: Database["public"]["Tables"]["planned_outings"]["Row"]
        }
        Returns: undefined
      }
      scrub_google_image_ref: { Args: { p_image: string }; Returns: string }
      scrub_osm_places: { Args: never; Returns: undefined }
      search_places: {
        Args: {
          filter_cat?: Database["public"]["Enums"]["place_category"]
          lat?: number
          lng?: number
          max_results?: number
          query?: string
          radius_m?: number
        }
        Returns: {
          address: string
          category: Database["public"]["Enums"]["place_category"]
          city: string
          distance_m: number
          id: string
          images: string[]
          latitude: number
          longitude: number
          name: string
          price_range: string
          rating: number
          reviews_count: number
          source: Database["public"]["Enums"]["place_source"]
          source_id: string
          tags: string[]
        }[]
      }
      search_profiles: {
        Args: { p_query: string }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          id: string
        }[]
      }
      set_chosen_outing_activity: {
        Args: { p_activity_id: string }
        Returns: undefined
      }
      set_my_outing_availability: {
        Args: {
          p_day: string
          p_end: string
          p_outing_id: string
          p_start: string
        }
        Returns: undefined
      }
      set_my_outing_slots: {
        Args: { p_outing_id: string; p_slots: Json }
        Returns: undefined
      }
      set_outing_date: {
        Args: { p_outing_id: string; p_start_date?: string }
        Returns: undefined
      }
      set_outing_days: {
        Args: { p_days: string[]; p_outing_id: string }
        Returns: undefined
      }
      set_outing_presence: {
        Args: { p_outing_id: string; p_status: string; p_step_id?: string }
        Returns: undefined
      }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle:
        | { Args: { line1: unknown; line2: unknown }; Returns: number }
        | {
            Args: { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
            Returns: number
          }
      st_area:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkt: { Args: { "": string }; Returns: string }
      st_asgeojson:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_asgml:
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
      st_askml:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: { Args: { format?: string; geom: unknown }; Returns: string }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_astext: { Args: { "": string }; Returns: string }
      st_astwkb:
        | {
            Args: {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: number }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer:
        | {
            Args: { geom: unknown; options?: string; radius: number }
            Returns: unknown
          }
        | {
            Args: { geom: unknown; quadsegs: number; radius: number }
            Returns: unknown
          }
      st_centroid: { Args: { "": string }; Returns: unknown }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collect: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_coorddim: { Args: { geometry: unknown }; Returns: number }
      st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_crosses: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance:
        | {
            Args: { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
            Returns: number
          }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_distancesphere:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
        | {
            Args: { geom1: unknown; geom2: unknown; radius: number }
            Returns: number
          }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_expand:
        | { Args: { box: unknown; dx: number; dy: number }; Returns: unknown }
        | {
            Args: { box: unknown; dx: number; dy: number; dz?: number }
            Returns: unknown
          }
        | {
            Args: {
              dm?: number
              dx: number
              dy: number
              dz?: number
              geom: unknown
            }
            Returns: unknown
          }
      st_force3d: { Args: { geom: unknown; zvalue?: number }; Returns: unknown }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_generatepoints:
        | { Args: { area: unknown; npoints: number }; Returns: unknown }
        | {
            Args: { area: unknown; npoints: number; seed: number }
            Returns: unknown
          }
      st_geogfromtext: { Args: { "": string }; Returns: unknown }
      st_geographyfromtext: { Args: { "": string }; Returns: unknown }
      st_geohash:
        | { Args: { geog: unknown; maxchars?: number }; Returns: string }
        | { Args: { geom: unknown; maxchars?: number }; Returns: string }
      st_geomcollfromtext: { Args: { "": string }; Returns: unknown }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: { Args: { "": string }; Returns: unknown }
      st_geomfromewkt: { Args: { "": string }; Returns: unknown }
      st_geomfromgeojson:
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": string }; Returns: unknown }
      st_geomfromgml: { Args: { "": string }; Returns: unknown }
      st_geomfromkml: { Args: { "": string }; Returns: unknown }
      st_geomfrommarc21: { Args: { marc21xml: string }; Returns: unknown }
      st_geomfromtext: { Args: { "": string }; Returns: unknown }
      st_gmltosql: { Args: { "": string }; Returns: unknown }
      st_hasarc: { Args: { geometry: unknown }; Returns: boolean }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
        SetofOptions: {
          from: "*"
          to: "valid_detail"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_length:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_letters: { Args: { font?: Json; letters: string }; Returns: unknown }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefromtext: { Args: { "": string }; Returns: unknown }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linetocurve: { Args: { geometry: unknown }; Returns: unknown }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_mlinefromtext: { Args: { "": string }; Returns: unknown }
      st_mpointfromtext: { Args: { "": string }; Returns: unknown }
      st_mpolyfromtext: { Args: { "": string }; Returns: unknown }
      st_multilinestringfromtext: { Args: { "": string }; Returns: unknown }
      st_multipointfromtext: { Args: { "": string }; Returns: unknown }
      st_multipolygonfromtext: { Args: { "": string }; Returns: unknown }
      st_node: { Args: { g: unknown }; Returns: unknown }
      st_normalize: { Args: { geom: unknown }; Returns: unknown }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_pointfromtext: { Args: { "": string }; Returns: unknown }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: { Args: { "": string }; Returns: unknown }
      st_polygonfromtext: { Args: { "": string }; Returns: unknown }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: { Args: { geom1: unknown; geom2: unknown }; Returns: string }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid:
        | { Args: { geog: unknown; srid: number }; Returns: unknown }
        | { Args: { geom: unknown; srid: number }; Returns: unknown }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid:
        | { Args: { geog: unknown }; Returns: number }
        | { Args: { geom: unknown }; Returns: number }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_transform:
        | {
            Args: { from_proj: string; geom: unknown; to_proj: string }
            Returns: unknown
          }
        | {
            Args: { from_proj: string; geom: unknown; to_srid: number }
            Returns: unknown
          }
        | { Args: { geom: unknown; to_proj: string }; Returns: unknown }
      st_triangulatepolygon: { Args: { g1: unknown }; Returns: unknown }
      st_union:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
        | {
            Args: { geom1: unknown; geom2: unknown; gridsize: number }
            Returns: unknown
          }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_wkbtosql: { Args: { wkb: string }; Returns: unknown }
      st_wkttosql: { Args: { "": string }; Returns: unknown }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      start_outing: { Args: { p_outing_id: string }; Returns: undefined }
      start_outing_step: { Args: { p_step_id: string }; Returns: undefined }
      unaccent: { Args: { "": string }; Returns: string }
      unlockrows: { Args: { "": string }; Returns: number }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
      upsert_osm_place_details: {
        Args: {
          p_city?: string
          p_osm_id: number
          p_osm_type: string
          p_tags: Json
        }
        Returns: undefined
      }
      vote_outing_slots: {
        Args: { p_outing_id: string; p_slots: Json }
        Returns: undefined
      }
      vote_place_hours: {
        Args: { p_is_correct: boolean; p_proposal_id: string }
        Returns: {
          created_at: string
          id: string
          no_count: number
          periods: Json
          place_id: string
          proposed_by: string
          status: Database["public"]["Enums"]["place_hours_status"]
          updated_at: string
          yes_count: number
        }
        SetofOptions: {
          from: "*"
          to: "place_hours_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      activity_vote: "accepted" | "maybe"
      outing_activity_type:
        | "food"
        | "drinks"
        | "sport"
        | "culture"
        | "party"
        | "nature"
        | "other"
      outing_budget: "low" | "medium" | "high"
      outing_status: "draft" | "planned" | "ongoing" | "done" | "cancelled"
      outing_type: "precise" | "one_day" | "holidays"
      participant_status: "invited" | "accepted" | "declined" | "maybe"
      place_category:
        | "resto"
        | "bar"
        | "activite"
        | "nature"
        | "culture"
        | "autre"
      place_hours_status: "pending" | "confirmed" | "rejected"
      place_source:
        | "osm"
        | "google"
        | "foursquare"
        | "here"
        | "geoapify"
        | "custom"
      planned_outing_status: "pending" | "confirmed" | "skipped" | "cancelled"
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      activity_vote: ["accepted", "maybe"],
      outing_activity_type: [
        "food",
        "drinks",
        "sport",
        "culture",
        "party",
        "nature",
        "other",
      ],
      outing_budget: ["low", "medium", "high"],
      outing_status: ["draft", "planned", "ongoing", "done", "cancelled"],
      outing_type: ["precise", "one_day", "holidays"],
      participant_status: ["invited", "accepted", "declined", "maybe"],
      place_category: [
        "resto",
        "bar",
        "activite",
        "nature",
        "culture",
        "autre",
      ],
      place_hours_status: ["pending", "confirmed", "rejected"],
      place_source: [
        "osm",
        "google",
        "foursquare",
        "here",
        "geoapify",
        "custom",
      ],
      planned_outing_status: ["pending", "confirmed", "skipped", "cancelled"],
    },
  },
} as const

