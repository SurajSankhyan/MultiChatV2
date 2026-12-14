import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAuthClient } from '@/utils/supabase/server';
import {
  MULTICHAT_TOKEN_COOKIE,
  exchangeCentralTokenForMultiChat,
  isMultiChatTokenValid,
  parseJwtPayload,
} from '@/utils/supabase/swapToken';

function getCookieMaxAge(token: string, fallbackSeconds = 3600): number {
  const exp = parseJwtPayload(token)?.exp;
  if (!exp) return fallbackSeconds;
  return Math.max(60, Math.floor(exp - Date.now() / 1000) - 30);
}

/** Exchanges the active Central Auth session for a Multi Chat JWT and caches it in a cookie. */
export async function POST() {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const cookieStore = await cookies();
    const existingToken = cookieStore.get(MULTICHAT_TOKEN_COOKIE)?.value;

    if (isMultiChatTokenValid(existingToken, user.id)) {
      return NextResponse.json({ access_token: existingToken });
    }

    const {
      data: { session },
    } = await authClient.auth.getSession();

    if (!session?.access_token) {
      return NextResponse.json({ error: 'Missing Central Auth session token' }, { status: 401 });
    }

    const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
    if (!swapped?.access_token) {
      return NextResponse.json({ error: 'Failed to swap Central Auth token' }, { status: 502 });
    }

    const response = NextResponse.json({
      access_token: swapped.access_token,
      expires_in: swapped.expires_in,
    });

    response.cookies.set(MULTICHAT_TOKEN_COOKIE, swapped.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: getCookieMaxAge(swapped.access_token, swapped.expires_in),
    });

    return response;
  } catch (err) {
    console.error('[/api/auth/swap-token] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Clears the cached Multi Chat JWT cookie on logout. */
export async function DELETE() {
  const response = NextResponse.json({ cleared: true });
  response.cookies.set(MULTICHAT_TOKEN_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
