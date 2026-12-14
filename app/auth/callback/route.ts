import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  AUTH_SUPABASE_ANON_KEY,
  AUTH_SUPABASE_URL,
  MULTICHAT_TOKEN_COOKIE,
  exchangeCentralTokenForMultiChat,
  parseJwtPayload,
} from '@/utils/supabase/swapToken'

function getCookieMaxAge(token: string, fallbackSeconds = 3600): number {
  const exp = parseJwtPayload(token)?.exp;
  if (!exp) return fallbackSeconds;
  return Math.max(60, Math.floor(exp - Date.now() / 1000) - 30);
}

async function scrapeYouTubeChannel(input: string) {
  try {
    const clean = input.trim();
    let url = '';
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      url = clean;
    } else if (clean.startsWith('UC')) {
      url = 'https://www.youtube.com/channel/' + clean;
    } else {
      const handle = clean.startsWith('@') ? clean : '@' + clean;
      url = 'https://www.youtube.com/' + handle;
    }

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });

    if (!res.ok) return null;
    const html = await res.text();

    const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/);
    const imageMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
    const urlMatch = html.match(/<meta property="og:url" content="([^"]+)"/);
    const itemPropMatch = html.match(/<meta itemProp="identifier" content="(UC[a-zA-Z0-9_-]{22})"/i);
    const canonicalMatch = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/i);
    const rssMatch = html.match(/title="RSS" href="https:\/\/www\.youtube\.com\/feeds\/videos\.xml\?channel_id=(UC[a-zA-Z0-9_-]{22})"/i);
    const genericIdMatch = html.match(/(UC[a-zA-Z0-9_-]{22})/);

    const foundId = itemPropMatch?.[1] || canonicalMatch?.[1] || rssMatch?.[1] || (clean.startsWith('UC') ? clean : genericIdMatch?.[1] || '');
    const foundTitle = titleMatch ? titleMatch[1] : '';
    const foundAvatar = imageMatch ? imageMatch[1] : '';
    const channelUrl = urlMatch ? urlMatch[1] : '';

    let foundHandle = '';
    if (channelUrl.includes('/@')) {
      foundHandle = '@' + channelUrl.split('/@')[1].split('/')[0];
    } else if (clean.startsWith('@')) {
      foundHandle = clean;
    }

    if (foundTitle || foundId) {
      return {
        channelId: foundId,
        channelName: foundTitle,
        avatarUrl: foundAvatar,
        customHandle: foundHandle,
        views: 0,
        subscribers: 0
      };
    }
  } catch (err: any) {
    console.warn(`[YouTube Scrape] Failed scraping for ${input}:`, err.message);
  }
  return null;
}

async function fetchYouTubeChannel(providerToken: string, userEmail?: string, fullName?: string, userMetadata?: any) {
  // 1. Primary: Fetch via InnerTube channel resolution if username/handle or providerToken available
  if (userMetadata?.preferred_username || userMetadata?.custom_url) {
    try {
      const handle = (userMetadata.preferred_username || userMetadata.custom_url).replace(/^@+/, '');
      const { Innertube, UniversalCache } = await import('youtubei.js');
      const yt = await Innertube.create({
        cache: new UniversalCache(false),
        generate_session_locally: true
      });
      const res = await yt.resolveURL(`https://www.youtube.com/@${handle}`).catch(() => null);
      if (res?.payload?.browseId) {
        const ch = await yt.getChannel(res.payload.browseId).catch(() => null);
        if (ch) {
          return {
            channelId: res.payload.browseId,
            channelName: ch.metadata?.title || handle,
            customHandle: ch.metadata?.vanity_channel_url?.replace(/^https?:\/\/(www\.)?youtube\.com\//, '') || `@${handle}`,
            avatarUrl: ch.metadata?.avatar?.[0]?.url || '',
            views: 0,
            subscribers: 0
          };
        }
      }
    } catch (err: any) {
      console.warn('[YouTube Fetch] InnerTube handle resolution notice:', err.message);
    }
  }

  // 2. Candidate handle lookup via web scraper
  const emailHandle = userEmail ? userEmail.split('@')[0] : '';
  const nameHandle = fullName ? fullName.replace(/\s+/g, '').toLowerCase() : '';
  const candidates = Array.from(new Set([emailHandle, nameHandle])).filter(Boolean);

  for (const handleCandidate of candidates) {
    const scraped = await scrapeYouTubeChannel(handleCandidate);
    if (scraped && (scraped.channelId || scraped.channelName)) {
      return scraped;
    }
  }

  return null;
}

function getCanonicalOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const rawProto = request.headers.get('x-forwarded-proto') || '';
  if (forwardedHost) {
    const host = forwardedHost.split(',')[0].trim();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.');
    const proto = rawProto ? rawProto.split(',')[0].trim() : isLocal ? 'http' : 'https';
    return `${proto}://${host}`;
  }

  const url = new URL(request.url);
  return url.origin;
}

export async function GET(request: Request) {
  const canonicalOrigin = getCanonicalOrigin(request);
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';
  const safeNext = next.startsWith('/') ? next : '/dashboard';
  const isConnectingYoutube = searchParams.get('connect_youtube') === 'true';

  if (code) {
    const cookieStore = await cookies()
    const authSupabase = createServerClient(
      AUTH_SUPABASE_URL,
      AUTH_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          },
        },
      }
    )

    const { data: { user, session }, error } = await authSupabase.auth.exchangeCodeForSession(code)

    if (!error && user) {
      const cleanNext = (safeNext || '').split('?')[0].split('#')[0];
      if (cleanNext === '/update-password') {
        return NextResponse.redirect(`${canonicalOrigin}/update-password`);
      }

      const rawProviderToken = session?.provider_refresh_token;
      const googleRefreshToken = (rawProviderToken && rawProviderToken.startsWith('1//')) ? rawProviderToken : null;

      // 1. Fetch existing Central Auth YouTube row for this user (auto-synced to MultiChat DB)
      const { data: existingYtRow } = await authSupabase
        .from('Youtube')
        .select('*')
        .or(`id.eq.${user.id},email.eq.${user.email || ''}`)
        .limit(1)
        .maybeSingle();

      const existingChannelId = existingYtRow?.channel_id;
      const existingChannelName = existingYtRow?.channel_name;
      const existingCustomHandle = existingYtRow?.custom_handle;
      const existingAvatarUrl = existingYtRow?.avatar_url;
      const existingRefreshToken = existingYtRow?.youtube_refresh_token;
      const existingCookie = existingYtRow?.youtube_cookie;
      const existingViews = existingYtRow?.total_views;
      const existingSubs = existingYtRow?.subscribers;

      const hasFilledChannel = Boolean(
        (existingChannelId && existingChannelId.trim().length > 0 && !existingChannelId.startsWith('default')) ||
        (existingCustomHandle && existingCustomHandle.trim().length > 0 && existingCustomHandle !== '@creator') ||
        (existingCookie && existingCookie.trim().length > 0)
      );

      let channelIdVal: string | null = existingChannelId || null;
      let channelNameVal: string = existingChannelName || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || '';
      let avatarUrlVal: string = existingAvatarUrl || user.user_metadata?.avatar_url || user.user_metadata?.picture || '';
      let customHandleVal: string = existingCustomHandle || '@' + (user.email?.split('@')[0] || 'creator');
      let viewsVal: number = existingViews || 0;
      let subsVal: number = existingSubs || 0;

      // Attempt fetching live YouTube channel details IF connecting YouTube OR IF no filled channel exists
      if (isConnectingYoutube || !hasFilledChannel) {
        const ytChannel = await fetchYouTubeChannel(session?.provider_token || '', user.email, user.user_metadata?.full_name, user.user_metadata);
        if (ytChannel) {
          console.log(`[YouTube Fetch] Found YouTube channel: ${ytChannel.channelName} (ID: ${ytChannel.channelId})`);
          if (!existingChannelId && ytChannel.channelId) channelIdVal = ytChannel.channelId;
          if (!existingChannelName && ytChannel.channelName) channelNameVal = ytChannel.channelName;
          if (!existingAvatarUrl && ytChannel.avatarUrl) avatarUrlVal = ytChannel.avatarUrl;
          if (!existingCustomHandle && ytChannel.customHandle) customHandleVal = ytChannel.customHandle;
          if (!existingViews && ytChannel.views) viewsVal = ytChannel.views;
          if (!existingSubs && ytChannel.subscribers) subsVal = ytChannel.subscribers;
        }

        // Upsert into Central Auth 'Youtube' table (preserving existing connected details; synced to MultiChat DB)
        const youtubePayload: any = {
          id: existingYtRow?.id || user.id,
          email: user.email || existingYtRow?.email || '',
          channel_id: existingChannelId || channelIdVal || '',
          channel_name: existingChannelName || channelNameVal,
          avatar_url: existingAvatarUrl || avatarUrlVal,
          total_views: (existingViews !== undefined && existingViews !== null && existingViews > 0) ? existingViews : viewsVal,
          subscribers: (existingSubs !== undefined && existingSubs !== null && existingSubs > 0) ? existingSubs : subsVal,
          custom_handle: existingCustomHandle || customHandleVal,
          youtube_refresh_token: existingRefreshToken || googleRefreshToken
        };

        const { error: ytErr } = await authSupabase
          .from('Youtube')
          .upsert(youtubePayload, { onConflict: 'id' });

        if (ytErr) {
          console.error('[Auth Callback] Error updating Youtube table:', ytErr.message);
        } else {
          console.log(`[Auth Callback] Successfully updated Youtube table (Preserved existing channel: ${hasFilledChannel})`);
        }

        if (isConnectingYoutube) {
          return NextResponse.redirect(`${canonicalOrigin}${safeNext}#youtube_connected=true`);
        }
      }

      // Check registration completeness (username + country or metadata username)
      const { data: existingUser } = await authSupabase
        .from('users')
        .select('id, username, country')
        .eq('id', user.id)
        .maybeSingle();

      const hasMetadataUsername = Boolean(
        user.user_metadata?.username && String(user.user_metadata.username).trim()
      );
      const hasCompletedDbProfile = Boolean(
        existingUser?.username &&
          String(existingUser.username).trim() &&
          existingUser?.country &&
          String(existingUser.country).trim()
      );

      if (hasMetadataUsername || hasCompletedDbProfile) {
        if (
          user.user_metadata?.username &&
          (!existingUser ||
            !existingUser.username ||
            (!existingUser.country && user.user_metadata?.country))
        ) {
          const usernameMeta = user.user_metadata.username;
          const countryMeta = user.user_metadata?.country || existingUser?.country || '';
          const metaAvatar =
            user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
          await authSupabase.from('users').upsert({
            id: user.id,
            email: user.email || '',
            username: usernameMeta,
            country: countryMeta,
            ...(metaAvatar ? { avatar_url: metaAvatar } : {}),
          });
        }

        const username = existingUser?.username || user.user_metadata?.username || user.email?.split('@')[0] || 'Streamer';
        const avatar = username.charAt(0).toUpperCase();
        const divider = safeNext.includes('?') ? '&' : '?';
        const finalNext = `${safeNext}${divider}username=${encodeURIComponent(username)}&avatar=${encodeURIComponent(avatar)}`;

        const response = NextResponse.redirect(`${canonicalOrigin}${finalNext}`);
        if (session?.access_token) {
          const swapped = await exchangeCentralTokenForMultiChat(session.access_token);
          if (swapped?.access_token) {
            response.cookies.set(MULTICHAT_TOKEN_COOKIE, swapped.access_token, {
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
              path: '/',
              maxAge: getCookieMaxAge(swapped.access_token, swapped.expires_in),
            });
          }
        }
        return response;
      }

      // Incomplete Google user: redirect to /signup with verified email
      return NextResponse.redirect(
        `${canonicalOrigin}/signup?email=${encodeURIComponent(user.email || '')}&next=${encodeURIComponent(safeNext)}`
      );
    }
  }

  return NextResponse.redirect(`${canonicalOrigin}/auth/auth-code-error`)
}
