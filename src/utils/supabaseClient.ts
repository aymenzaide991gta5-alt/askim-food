import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://tgedkspjamhalgxlsgxu.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_zoP0W9xFDSTku218QUppQg_YqRafaJ_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
