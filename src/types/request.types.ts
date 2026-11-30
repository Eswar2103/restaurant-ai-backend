import type { Request } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface UserClientRequest extends Request {
    supabase?: SupabaseClient;
}