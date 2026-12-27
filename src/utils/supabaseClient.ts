import { createClient } from '@supabase/supabase-js';

const envObj =
  typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const SUPABASE_URL =
  envObj?.VITE_SUPABASE_URL?.trim() || 'https://tgedkspjamhalgxlsgxu.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  envObj?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  'sb_publishable_zoP0W9xFDSTku218QUppQg_YqRafaJ_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
