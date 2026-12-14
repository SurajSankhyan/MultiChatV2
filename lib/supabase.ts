import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  AUTH_SUPABASE_ANON_KEY,
  AUTH_SUPABASE_URL,
  MULTICHAT_SUPABASE_KEY,
  MULTICHAT_SUPABASE_URL,
} from '@/utils/supabase/swapToken';
import { createClient as createBrowserMultiChatClient } from '@/utils/supabase/client';

/**
 * Legacy helper aliases rewired cleanly for the 2-Supabase architecture:
 * - Browser context reuses the swapped-JWT App DB client from `utils/supabase/client.ts`.
 * - Server/API route context uses `SUPABASE_SERVICE_ROLE_KEY` (if set) or the Multi Chat publishable/anon key.
 */
function createAppClient(): SupabaseClient {
  if (typeof window !== 'undefined') {
    return createBrowserMultiChatClient();
  }
  const serverKey = process.env.SUPABASE_SERVICE_ROLE_KEY || MULTICHAT_SUPABASE_KEY;
  return createSupabaseClient(MULTICHAT_SUPABASE_URL, serverKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const supabase = createAppClient();
export const asSupabase = supabase;
export const multichatSupabase = supabase;
export const hwSupabase = supabase;

export function createCentralAuthAdminFallback(): SupabaseClient {
  return createSupabaseClient(AUTH_SUPABASE_URL, AUTH_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
