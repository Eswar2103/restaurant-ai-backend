import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";

declare global {
  namespace Express {
    interface Request {
      supabase?: SupabaseClient<Database>;
    }
  }
}

export {};
