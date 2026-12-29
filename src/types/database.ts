/**
 * Hand-written Supabase `Database` type for the Movie Diary schema.
 *
 * Mirrors `supabase/migrations/0001_initial_schema.sql` and spec §5.2. Keep in
 * sync when the schema changes; later tasks consume these table types and the
 * `is_allowed_user` function signature.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AllowedUserRole = "owner" | "partner";

export type Database = {
  public: {
    Tables: {
      allowed_users: {
        Row: {
          created_at: string;
          email: string;
          role: AllowedUserRole;
          username: string | null;
        };
        Insert: {
          created_at?: string;
          email: string;
          role: AllowedUserRole;
          username?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          role?: AllowedUserRole;
          username?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          accent_color: string | null;
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
        };
        Insert: {
          accent_color?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
        };
        Update: {
          accent_color?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      movies: {
        Row: {
          created_at: string;
          genres: string[] | null;
          id: string;
          imdb_id?: string | null;
          media_type?: "movie" | "tv";
          original_title: string | null;
          overview: string | null;
          poster_path: string | null;
          poster_storage_path: string | null;
          runtime_min: number | null;
          title: string;
          tmdb_id: number | null;
          tmdb_rating?: number | null;
          year: number | null;
        };
        Insert: {
          created_at?: string;
          genres?: string[] | null;
          id?: string;
          imdb_id?: string | null;
          media_type?: "movie" | "tv";
          original_title?: string | null;
          overview?: string | null;
          poster_path?: string | null;
          poster_storage_path?: string | null;
          runtime_min?: number | null;
          title: string;
          tmdb_id?: number | null;
          tmdb_rating?: number | null;
          year?: number | null;
        };
        Update: {
          created_at?: string;
          genres?: string[] | null;
          id?: string;
          imdb_id?: string | null;
          media_type?: "movie" | "tv";
          original_title?: string | null;
          overview?: string | null;
          poster_path?: string | null;
          poster_storage_path?: string | null;
          runtime_min?: number | null;
          title?: string;
          tmdb_id?: number | null;
          tmdb_rating?: number | null;
          year?: number | null;
        };
        Relationships: [];
      };
      entries: {
        Row: {
          blind_rating: boolean;
          created_at: string;
          created_by: string;
          id: string;
          movie_id: string;
          occasion: string | null;
          shared_note: string | null;
          updated_at: string;
          watched_on: string;
          watched_where: string | null;
        };
        Insert: {
          blind_rating?: boolean;
          created_at?: string;
          created_by: string;
          id?: string;
          movie_id: string;
          occasion?: string | null;
          shared_note?: string | null;
          updated_at?: string;
          watched_on: string;
          watched_where?: string | null;
        };
        Update: {
          blind_rating?: boolean;
          created_at?: string;
          created_by?: string;
          id?: string;
          movie_id?: string;
          occasion?: string | null;
          shared_note?: string | null;
          updated_at?: string;
          watched_on?: string;
          watched_where?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "entries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entries_movie_id_fkey";
            columns: ["movie_id"];
            isOneToOne: false;
            referencedRelation: "movies";
            referencedColumns: ["id"];
          },
        ];
      };
      ratings: {
        Row: {
          entry_id: string;
          id: string;
          note: string | null;
          score: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          entry_id: string;
          id?: string;
          note?: string | null;
          score: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          entry_id?: string;
          id?: string;
          note?: string | null;
          score?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ratings_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ratings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      entry_photos: {
        Row: {
          caption: string | null;
          created_at: string;
          entry_id: string;
          id: string;
          storage_path: string;
        };
        Insert: {
          caption?: string | null;
          created_at?: string;
          entry_id: string;
          id?: string;
          storage_path: string;
        };
        Update: {
          caption?: string | null;
          created_at?: string;
          entry_id?: string;
          id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entry_photos_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
        ];
      };
      watchlist: {
        Row: {
          added_by: string;
          created_at: string;
          id: string;
          movie_id: string;
          note: string | null;
          watched_entry_id: string | null;
        };
        Insert: {
          added_by: string;
          created_at?: string;
          id?: string;
          movie_id: string;
          note?: string | null;
          watched_entry_id?: string | null;
        };
        Update: {
          added_by?: string;
          created_at?: string;
          id?: string;
          movie_id?: string;
          note?: string | null;
          watched_entry_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "watchlist_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "watchlist_movie_id_fkey";
            columns: ["movie_id"];
            isOneToOne: false;
            referencedRelation: "movies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "watchlist_watched_entry_id_fkey";
            columns: ["watched_entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_allowed_user: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      create_diary_entry: {
        Args: {
          p_movie_id: string;
          p_watched_on: string;
          p_watched_where: string | null;
          p_occasion: string | null;
          p_shared_note: string | null;
          p_blind_rating: boolean;
          p_score: number | null;
          p_rating_note: string | null;
          p_photos: Json;
        };
        Returns: string;
      };
      create_diary_entry_from_watchlist: {
        Args: {
          p_movie_id: string;
          p_watched_on: string;
          p_watched_where: string | null;
          p_occasion: string | null;
          p_shared_note: string | null;
          p_blind_rating: boolean;
          p_score: number | null;
          p_rating_note: string | null;
          p_photos: Json;
          p_watchlist_id: string;
        };
        Returns: string;
      };
      update_diary_entry: {
        Args: {
          p_entry_id: string;
          p_watched_on: string;
          p_watched_where: string | null;
          p_occasion: string | null;
          p_shared_note: string | null;
          p_blind_rating: boolean;
          p_removed_photo_ids: string[];
          p_photos: Json;
        };
        Returns: string[];
      };
      get_timeline_page_data: {
        Args: {
          p_q?: string | null;
          p_year?: number | null;
          p_genre?: string | null;
          p_min_score?: number | null;
          p_max_score?: number | null;
          p_page?: number;
          p_page_size?: number;
          p_month_day?: string | null;
        };
        Returns: Json;
      };
      get_diary_stats_summary: {
        Args: {
          p_year?: number | null;
          p_partner_id?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type PublicSchema = Database["public"];

export type TableName = keyof PublicSchema["Tables"];

export type Tables<T extends TableName> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends TableName> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends TableName> =
  PublicSchema["Tables"][T]["Update"];

export type AllowedUser = Tables<"allowed_users">;
export type Profile = Tables<"profiles">;
export type Movie = Tables<"movies">;
export type Entry = Tables<"entries">;
export type Rating = Tables<"ratings">;
export type EntryPhoto = Tables<"entry_photos">;
export type WatchlistItem = Tables<"watchlist">;
