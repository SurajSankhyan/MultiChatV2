import { createBrowserClient } from '@supabase/ssr';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  AUTH_SUPABASE_ANON_KEY,
  AUTH_SUPABASE_URL,
  MULTICHAT_SUPABASE_KEY,
  MULTICHAT_SUPABASE_URL,
  exchangeCentralTokenForMultiChat,
  isMultiChatTokenValid,
  parseJwtPayload,
} from './swapToken';

interface CachedToken {
  token: string;
  userId: string | null;
}

let cachedMultiChatToken: CachedToken | null = null;
let inFlightSwap: Promise<string | null> | null = null;
let multichatBrowserClient: SupabaseClient | null = null;
let authListenerAttached = false;

/** Central Auth browser client (used ONLY for login, signup, OAuth, and user session). */
export function createAuthClient() {
  const client = createBrowserClient(AUTH_SUPABASE_URL, AUTH_SUPABASE_ANON_KEY);

  if (typeof window !== 'undefined' && !authListenerAttached) {
    authListenerAttached = true;
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        clearMultiChatTokenCache();
        if (multichatBrowserClient) {
          Promise.resolve(multichatBrowserClient.realtime.setAuth(null)).catch(() => {});
        }
        return;
      }

      if (cachedMultiChatToken && cachedMultiChatToken.userId !== session.user.id) {
        clearMultiChatTokenCache();
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        getMultiChatAccessToken().then((token) => {
          if (token && multichatBrowserClient) {
            Promise.resolve(multichatBrowserClient.realtime.setAuth(token)).catch(() => {});
          }
        });
      }
    });
  }

  return client;
}

export function clearMultiChatTokenCache() {
  cachedMultiChatToken = null;
  inFlightSwap = null;
}

/** Clears both client-side cache and server-side Multi Chat token cookie on logout. */
export async function signOutAll() {
  const authClient = createAuthClient();
  clearMultiChatTokenCache();
  if (multichatBrowserClient) {
    Promise.resolve(multichatBrowserClient.realtime.setAuth(null)).catch(() => {});
  }
  await Promise.allSettled([
    authClient.auth.signOut(),
    fetch('/api/auth/swap-token', { method: 'DELETE' }),
  ]);
}

/** Ensures a valid swapped Multi Chat JWT is cached and returns it. */
export async function getMultiChatAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  const authClient = createAuthClient();
  const {
    data: { session },
  } = await authClient.auth.getSession();

  let sessionUserId: string | null = session?.user?.id ?? null;

  if (!sessionUserId) {
    // Recover user identity from Central Auth server validation if local cookie chunk missed
    const {
      data: { user },
    } = await authClient.auth.getUser().catch(() => ({ data: { user: null } }));
    sessionUserId = user?.id ?? null;
  }

  if (cachedMultiChatToken && sessionUserId && isMultiChatTokenValid(cachedMultiChatToken.token, sessionUserId)) {
    return cachedMultiChatToken.token;
  }

  if (inFlightSwap) return inFlightSwap;

  inFlightSwap = (async () => {
    try {
      // 1. Prefer Next.js API route (reuses/sets httpOnly cookie set by proxy or callback)
      const apiRes = await fetch('/api/auth/swap-token', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });

      if (apiRes.ok) {
        const data = (await apiRes.json()) as { access_token?: string };
        const tokenSub = data?.access_token ? parseJwtPayload(data.access_token)?.sub : null;
        if (data?.access_token && isMultiChatTokenValid(data.access_token, sessionUserId || tokenSub)) {
          cachedMultiChatToken = {
            token: data.access_token,
            userId: tokenSub || sessionUserId || null,
          };
          return cachedMultiChatToken.token;
        }
      }

      // 2. Fallback: swap directly with Multi Chat Edge Function using browser Central Auth token
      if (session?.access_token && sessionUserId) {
        const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
        if (swapped?.access_token) {
          cachedMultiChatToken = {
            token: swapped.access_token,
            userId: parseJwtPayload(swapped.access_token)?.sub || sessionUserId,
          };
          return cachedMultiChatToken.token;
        }
      }

      clearMultiChatTokenCache();
      return null;
    } catch (err) {
      console.error('[MultiChat Client] Failed to acquire swapped token:', err);
      return null;
    } finally {
      inFlightSwap = null;
    }
  })();

  return inFlightSwap;
}

/** Multi Chat App DB browser client (used for app tables, Kick/Youtube data, and Realtime). */
export function createClient(): SupabaseClient {
  if (typeof window === 'undefined') {
    return createSupabaseClient(MULTICHAT_SUPABASE_URL, MULTICHAT_SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  if (!multichatBrowserClient) {
    multichatBrowserClient = createSupabaseClient(MULTICHAT_SUPABASE_URL, MULTICHAT_SUPABASE_KEY, {
      accessToken: getMultiChatAccessToken,
    });
  }

  return multichatBrowserClient;
}
