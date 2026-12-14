import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import {
  AUTH_SUPABASE_ANON_KEY,
  AUTH_SUPABASE_URL,
  MULTICHAT_SUPABASE_KEY,
  MULTICHAT_SUPABASE_URL,
  MULTICHAT_TOKEN_COOKIE,
  exchangeCentralTokenForMultiChat,
  isMultiChatTokenValid,
} from './swapToken';

/** Central Auth server client (used ONLY for auth session verification and Central Auth user checks). */
export async function createAuthClient() {
  const cookieStore = await cookies();

  return createServerClient(AUTH_SUPABASE_URL, AUTH_SUPABASE_ANON_KEY, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // Called from a Server Component; cookie refresh is handled by proxy.ts
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: '', ...options });
        } catch {
          // Called from a Server Component; cookie refresh is handled by proxy.ts
        }
      },
    },
  });
}

/** Multi Chat App DB server client authenticated via swapped JWT cookie or an explicit token. */
export async function createClient(explicitMultiChatToken?: string | null): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  let token = explicitMultiChatToken ?? cookieStore.get(MULTICHAT_TOKEN_COOKIE)?.value ?? null;

  if (!isMultiChatTokenValid(token)) {
    const authClient = await createAuthClient();
    const {
      data: { user },
    } = await authClient.auth.getUser();
    const {
      data: { session },
    } = await authClient.auth.getSession();

    if (user && session?.access_token) {
      if (!isMultiChatTokenValid(token, user.id)) {
        const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
        token = swapped?.access_token ?? null;
      }
    } else {
      token = null;
    }
  }

  return createSupabaseClient(MULTICHAT_SUPABASE_URL, MULTICHAT_SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    accessToken: async () => token,
  });
}
