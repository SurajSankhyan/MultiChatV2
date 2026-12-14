import { createServerClient } from '@supabase/ssr';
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
  const pathname = request.nextUrl.pathname;

  // Fast-path: bypass SSR auth checks for stateless stream/proxy/overlay routes
  const isStatelessStreamRoute =
    pathname === '/overlay' ||
    pathname.startsWith('/overlay/') ||
    pathname.startsWith('/ytproxy/') ||
    pathname.startsWith('/api/overlay/') ||
    pathname.startsWith('/api/youtube/proxy') ||
    pathname.startsWith('/api/youtube/live-info') ||
    pathname.startsWith('/api/kick/stream') ||
    pathname.startsWith('/api/kickstats/') ||
    pathname.startsWith('/api/twitch-badges/') ||
    pathname.startsWith('/api/twitch/');

  if (isStatelessStreamRoute) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // 1. Authenticate session against Central Auth
  const authSupabase = createServerClient(AUTH_SUPABASE_URL, AUTH_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        if (headers) {
          Object.entries(headers).forEach(([key, value]) => {
            response.headers.set(key, value);
          });
        }
      },
    },
  });

  const redirectWithCookies = (url: string | URL) => {
    const redirectResponse = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  };

  const clearAuthCookiesOn = (res: NextResponse) => {
    res.cookies.set(MULTICHAT_TOKEN_COOKIE, '', { path: '/', maxAge: 0 });
    request.cookies.getAll().forEach((c) => {
      if (c.name.startsWith('sb-')) {
        res.cookies.set(c.name, '', { path: '/', maxAge: 0 });
      }
    });
    return res;
  };

  const {
    data: { user },
    error: authUserError,
  } = await authSupabase.auth.getUser();

  if (authUserError && !user) {
    clearAuthCookiesOn(response);
  }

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
    return clearAuthCookiesOn(redirectWithCookies(loginUrl));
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
      return redirectWithCookies(signupUrl);
    }
  }

  // Redirect completed users away from /login or /signup into /dashboard
  if (user && isRegistrationComplete && (pathname === '/login' || pathname === '/signup')) {
    return redirectWithCookies(new URL('/dashboard', request.url));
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
        return clearAuthCookiesOn(NextResponse.redirect(new URL('/login?error=banned', request.url)));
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
