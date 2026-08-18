import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || supabaseKey;

let supabase: any = null;
let supabaseAdmin: any = null;

if (supabaseUrl && (supabaseKey || supabaseServiceRoleKey)) {
  const clientKey = (supabaseKey || supabaseServiceRoleKey)!;
  supabase = createClient(supabaseUrl, clientKey, {
    auth: { persistSession: false },
  });

  const adminKey = (supabaseServiceRoleKey || clientKey)!;
  supabaseAdmin = createClient(supabaseUrl, adminKey, {
    auth: { persistSession: false },
  });
}

export { supabase, supabaseAdmin };
