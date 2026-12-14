import { createServerClient } from '@supabase/ssr';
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
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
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

  const authClient = await createAuthClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (user && !isMultiChatTokenValid(token, user.id)) {
    const {
      data: { session },
    } = await authClient.auth.getSession();

    if (session?.access_token) {
      const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
      token = swapped?.access_token ?? null;
    } else {
      token = null;
    }
  } else if (!user && !explicitMultiChatToken) {
    token = null;
  }

  return createSupabaseClient(MULTICHAT_SUPABASE_URL, MULTICHAT_SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    accessToken: async () => token,
  });
}
