import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type ProfileRow = {
  id: string;
  full_name: string | null;
  primary_role: string | null;
  commitment: string | null;
  proof_of_work: string | null;
  core_skills: string[] | string | null;
  calendar_link: string | null;
  contact_info: string | null;
  plan_tier: string | null;
  trial_ends_at: string | null;
  whatsapp_number: string | null;
};

type IntroRequestRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  pitch: string;
  status: string;
};

export type StorePlatform =
  | "Shopify"
  | "WooCommerce"
  | "Amazon"
  | "Demo Store";

type StoreRow = {
  id: string;
  user_id: string;
  store_name: string;
  platform: StorePlatform;
  store_url: string | null;
  api_token: string | null;
  created_at: string;
};

type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileRow;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      intro_requests: {
        Row: IntroRequestRow;
        Insert: Omit<IntroRequestRow, "id">;
        Update: Partial<IntroRequestRow>;
        Relationships: [];
      };
      stores: {
        Row: StoreRow;
        Insert: Omit<StoreRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<StoreRow>;
        Relationships: [];
      };
      user_subscriptions: {
        Row: {
          user_id: string;
          plan: string;
          status: string;
          trial_ends_at: string | null;
          ai_messages_used: number;
          ai_messages_limit: number;
          bonus_credits: number | null;
          max_stores: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          plan: string;
          status: string;
          trial_ends_at?: string | null;
          ai_messages_used?: number;
          ai_messages_limit: number;
          bonus_credits?: number | null;
          max_stores: number;
          updated_at?: string;
        };
        Update: Partial<{
          user_id: string;
          plan: string;
          status: string;
          trial_ends_at: string | null;
          ai_messages_used: number;
          ai_messages_limit: number;
          bonus_credits: number | null;
          max_stores: number;
          updated_at: string;
        }>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

let supabase: SupabaseClient<Database> | undefined;

export function createSupabaseBrowserClient() {
  if (supabase) {
    return supabase;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const projectUrl = url.replace(/\/rest\/v1\/?$/, "");
  supabase = createClient<Database>(projectUrl, anonKey);
  return supabase;
}
