export const AUTH_SUPABASE_URL =
  process.env.NEXT_PUBLIC_AUTH_SUPABASE_URL || 'https://bwwdzkhtnaepamsfivds.supabase.co';

export const AUTH_SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_AUTH_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ3d2R6a2h0bmFlcGFtc2ZpdmRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4MzUxNjMsImV4cCI6MjA5ODQxMTE2M30.60vipeZzzdplww-8fuRD_LYvQ-2oawfNm-kx2ur3So0';

const DEFAULT_MULTICHAT_SUPABASE_URL = 'https://ashezgjtjmtdchkrcuyx.supabase.co';
const DEFAULT_MULTICHAT_SUPABASE_KEY = 'sb_publishable_HO6j15QFTlTh92Tpn9PzSQ_rTQKVwN8';

function normalizeOrigin(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

function getJwtRef(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const parsed = JSON.parse(atob(padded)) as { ref?: string };
    return parsed?.ref || null;
  } catch {
    return null;
  }
}

const rawAppUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const isAppUrlSameAsAuth =
  !rawAppUrl || normalizeOrigin(rawAppUrl) === normalizeOrigin(AUTH_SUPABASE_URL);

export const MULTICHAT_SUPABASE_URL = isAppUrlSameAsAuth
  ? DEFAULT_MULTICHAT_SUPABASE_URL
  : rawAppUrl;

const rawAppKey = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''
).trim();
const authKeyRef = getJwtRef(AUTH_SUPABASE_ANON_KEY);
const rawAppKeyRef = rawAppKey ? getJwtRef(rawAppKey) : null;
const isAppKeyMismatched =
  isAppUrlSameAsAuth ||
  !rawAppKey ||
  rawAppKey === AUTH_SUPABASE_ANON_KEY ||
  (authKeyRef !== null && rawAppKeyRef === authKeyRef);

export const MULTICHAT_SUPABASE_KEY = isAppKeyMismatched
  ? DEFAULT_MULTICHAT_SUPABASE_KEY
  : rawAppKey;

export const MULTICHAT_TOKEN_COOKIE = 'sb_multichat_token';
export const SWAP_TOKEN_URL = `${MULTICHAT_SUPABASE_URL}/functions/v1/swap-token`;

interface JwtPayload {
  sub?: string;
  exp?: number;
  email?: string;
}

/** Decodes the payload segment of a JWT without external dependencies. */
export function parseJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

/** Returns true when a swapped Multi Chat JWT exists, isn't near expiry, and matches userId. */
export function isMultiChatTokenValid(
  token: string | null | undefined,
  expectedUserId?: string | null
): boolean {
  if (!token) return false;
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return false;
  if (payload.exp * 1000 <= Date.now() + 60_000) return false;
  if (expectedUserId && payload.sub !== expectedUserId) return false;
  return true;
}

/** Exchanges a Central Auth access token for a Multi Chat JWT via the swap-token Edge Function. */
export async function exchangeCentralTokenForMultiChat(
  centralAccessToken: string
): Promise<{ access_token: string; expires_in: number } | null> {
  if (!centralAccessToken) return null;

  try {
    const res = await fetch(SWAP_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${centralAccessToken}`,
        apikey: MULTICHAT_SUPABASE_KEY,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[swap-token] Edge function returned error:', res.status, errText);
      return null;
    }

    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data?.access_token) {
      console.error('[swap-token] Missing access_token in response');
      return null;
    }

    return {
      access_token: data.access_token,
      expires_in: typeof data.expires_in === 'number' ? data.expires_in : 3600,
    };
  } catch (err) {
    console.error('[swap-token] Failed to exchange Central Auth token:', err);
    return null;
  }
}
