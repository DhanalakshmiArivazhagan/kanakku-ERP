import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://rfzwiaedjtmmnbxgwbwa.supabase.co";

// ─── STEP: Paste your anon key below ───────────────────────────────────────
// Get it from: supabase.com/dashboard → your project → Project Settings → API
// It starts with "eyJ..."
const SUPABASE_ANON_KEY = "YOUR_ANON_KEY_HERE";
// ───────────────────────────────────────────────────────────────────────────

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const isConfigured = SUPABASE_ANON_KEY !== "YOUR_ANON_KEY_HERE";
