import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import {
  AUTH_SUPABASE_ANON_KEY,
  AUTH_SUPABASE_URL,
  MULTICHAT_SUPABASE_KEY,
  MULTICHAT_SUPABASE_URL,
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

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // 1. Authenticate session against Central Auth
  const authSupabase = createServerClient(AUTH_SUPABASE_URL, AUTH_SUPABASE_ANON_KEY, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({
          name,
          value,
          ...options,
        });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({
          name,
          value,
          ...options,
        });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({
          name,
          value: '',
          ...options,
        });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({
          name,
          value: '',
          ...options,
        });
      },
    },
  });

  const {
    data: { user },
  } = await authSupabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isAuthPage =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/update-password');

  const PUBLIC_ROUTES = ['/', '/pricing', '/faqs', '/help', '/about', '/privacy', '/terms', '/overlay'];
  const isPublicRoute = PUBLIC_ROUTES.some(
    (route) => pathname === route || (route !== '/' && pathname.startsWith(route + '/'))
  );

  // Skip proxy checks for API routes
  if (pathname.startsWith('/api/')) {
    return response;
  }

  // Protect dashboard & app routes
  if (!user && !isAuthPage && !isPublicRoute) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/dashboard') {
      loginUrl.searchParams.set('next', pathname);
    } else {
      loginUrl.searchParams.set('next', '/dashboard');
    }
    return NextResponse.redirect(loginUrl);
  }

  // Resolve registration completeness from Central Auth metadata or Central Auth users table
  let isRegistrationComplete = Boolean(
    user?.user_metadata?.username && String(user.user_metadata.username).trim()
  );

  if (user && !isRegistrationComplete && !isPublicRoute) {
    const { data: centralUser } = await authSupabase
      .from('users')
      .select('username, country')
      .eq('id', user.id)
      .maybeSingle();

    if (
      centralUser?.username &&
      String(centralUser.username).trim() &&
      centralUser?.country &&
      String(centralUser.country).trim()
    ) {
      isRegistrationComplete = true;
    }
  }

  // Redirect OAuth users who haven't finished registration (username + country) to /signup
  if (user && !isRegistrationComplete) {
    const isAllowedIncomplete =
      isPublicRoute ||
      pathname === '/login' ||
      pathname.startsWith('/auth') ||
      pathname.startsWith('/update-password');

    if (pathname !== '/signup' && !isAllowedIncomplete) {
      const signupUrl = new URL('/signup', request.url);
      signupUrl.searchParams.set('email', user.email || '');
      return NextResponse.redirect(signupUrl);
    }
  }

  // Redirect completed users away from /login or /signup into /dashboard
  if (user && isRegistrationComplete && (pathname === '/login' || pathname === '/signup')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // ── MULTI CHAT TOKEN SWAP & BAN CHECK (No Lazy Trial System) ──────────────
  if (user && isRegistrationComplete && !isAuthPage && !isPublicRoute) {
    let multichatToken = request.cookies.get(MULTICHAT_TOKEN_COOKIE)?.value ?? null;

    if (!isMultiChatTokenValid(multichatToken, user.id)) {
      const {
        data: { session },
      } = await authSupabase.auth.getSession();

      if (session?.access_token) {
        const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
        if (swapped?.access_token) {
          multichatToken = swapped.access_token;
          request.cookies.set(MULTICHAT_TOKEN_COOKIE, multichatToken);
          response.cookies.set(MULTICHAT_TOKEN_COOKIE, multichatToken, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
            maxAge: getCookieMaxAge(multichatToken, swapped.expires_in),
          });
        }
      }
    }

    if (multichatToken) {
      const multichatSupabase = createSupabaseClient(MULTICHAT_SUPABASE_URL, MULTICHAT_SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        accessToken: async () => multichatToken,
      });

      const { data: appUser } = await multichatSupabase
        .from('users_data')
        .select('is_banned')
        .eq('id', user.id)
        .maybeSingle();

      if (appUser?.is_banned) {
        return NextResponse.redirect(new URL('/login?error=banned', request.url));
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)',
  ],
};
