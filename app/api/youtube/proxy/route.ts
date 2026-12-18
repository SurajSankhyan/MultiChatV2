export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { asSupabase } from '@/lib/supabase';
import { decryptCookie } from '@/lib/cryptoCookie';
import { formatInnertubeCookie } from '@/lib/innertubeSession';

const DEFAULT_INNERTUBE_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
const UPSTREAM_TIMEOUT_MS = 10000;
const COOKIE_CACHE_TTL_MS = 45000;

const cookieCache = new Map<string, { value: string | undefined; expiresAt: number }>();

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = UPSTREAM_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Cache-Control': 'no-store, max-age=0'
};

function generateSapisidHash(cookie: string): string | null {
  const match = cookie.match(/SAPISID=([^;\s]+)/) || cookie.match(/__Secure-3PAPISID=([^;\s]+)/);
  if (!match || !match[1]) return null;
  const sapisid = match[1];
  const ts = Math.floor(Date.now() / 1000);
  const sha1 = crypto.createHash('sha1').update(`${ts} ${sapisid} https://www.youtube.com`).digest('hex');
  return `SAPISIDHASH ${ts}_${sha1}`;
}


async function fetchUserCookieFromDB(channel: string | null): Promise<{ cookie: string | undefined; cacheKey: string }> {
  const cacheKey = (channel || '__default__').toLowerCase().replace(/^@+/, '').trim() || '__default__';
  const cached = cookieCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { cookie: cached.value, cacheKey };
  }

  let userCookie = undefined;
  try {
    const { data: rows } = await asSupabase
      .from('Youtube')
      .select('youtube_cookie, custom_handle, channel_id');

    if (rows && rows.length > 0) {
      let cookieRow: any = null;
      if (channel) {
        const cleanMod = channel.toLowerCase().replace(/^@+/, '').trim();
        cookieRow = rows.find((r: any) =>
          ((r.channel_id || '').toLowerCase().trim() === cleanMod ||
           (r.custom_handle || '').toLowerCase().replace(/^@+/, '').trim() === cleanMod) &&
          (r.youtube_cookie || '').includes('SAPISID=')
        );
      }
      if (!cookieRow) {
        cookieRow = rows.find((r: any) => (r.youtube_cookie || '').includes('SAPISID=')) || rows[0];
      }

      if (cookieRow?.youtube_cookie) {
        const rawCookie = cookieRow.youtube_cookie;
        const decryptedCookie = rawCookie.includes('=') ? rawCookie : (decryptCookie(rawCookie) || rawCookie);
        userCookie = formatInnertubeCookie(decryptedCookie) || decryptedCookie;
      }
    }
  } catch (e: any) {
    console.warn('[Proxy API] Failed to fetch cookie from DB:', e.message);
  }

  const resolved = userCookie || process.env.YOUTUBE_COOKIE;
  cookieCache.set(cacheKey, { value: resolved, expiresAt: Date.now() + COOKIE_CACHE_TTL_MS });
  return { cookie: resolved, cacheKey };
}

function extractChannelFromUrl(url: string): string | null {
  try {
    const match = url.match(/youtube\.com\/@([^/?]+)/) || url.match(/youtube\.com\/channel\/([^/?]+)/);
    if (match && match[1]) return match[1];
  } catch(e) {}
  return null;
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');
  
  if (!targetUrl || (!targetUrl.startsWith('https://www.youtube.com') && !targetUrl.startsWith('https://m.youtube.com') && !targetUrl.startsWith('https://youtube.com'))) {
    return new NextResponse('Invalid target URL', { status: 400, headers: corsHeaders });
  }

  const isMobile = targetUrl.startsWith('https://m.youtube.com');
  const userAgent = isMobile 
    ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1'
    : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

  const headers = new Headers();
  headers.set('User-Agent', userAgent);
  headers.set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8');
  headers.set('Accept-Language', 'en-US,en;q=0.9');
  headers.set('Referer', isMobile ? 'https://m.youtube.com/' : 'https://www.youtube.com/');
  const channel = extractChannelFromUrl(targetUrl);
  const { cookie: dbCookie, cacheKey } = await fetchUserCookieFromDB(channel);
  if (dbCookie) {
    headers.set('Cookie', dbCookie);
    const auth = generateSapisidHash(dbCookie);
    if (auth) headers.set('Authorization', auth);
  } else {
    headers.set('Cookie', 'SOCS=CAESEwgDEgk2OTM5NjU2OTIaAmVuIAEaBgiA_LyaBg; PREF=tz=UTC&f6=40000000&hl=en');
  }

  try {
    const res = await fetchWithTimeout(targetUrl, { headers, cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      cookieCache.delete(cacheKey);
    }
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('Content-Type') || 'text/html; charset=utf-8',
        ...corsHeaders
      }
    });
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return new NextResponse(isTimeout ? 'Upstream request timed out' : err.message, {
      status: isTimeout ? 504 : 500,
      headers: corsHeaders
    });
  }
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  let targetUrl = searchParams.get('url');

  if (!targetUrl || (!targetUrl.startsWith('https://www.youtube.com') && !targetUrl.startsWith('https://m.youtube.com') && !targetUrl.startsWith('https://youtube.com'))) {
    return new NextResponse('Invalid target URL', { status: 400, headers: corsHeaders });
  }

  if (targetUrl.includes('youtubei/v1') && !targetUrl.includes('key=')) {
    targetUrl += (targetUrl.includes('?') ? '&' : '?') + `key=${DEFAULT_INNERTUBE_KEY}`;
  }

  const headers = new Headers();
  headers.set('Content-Type', 'application/json');
  headers.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36');
  headers.set('Accept-Language', 'en-US,en;q=0.9');
  headers.set('Referer', 'https://www.youtube.com/');
  headers.set('Origin', 'https://www.youtube.com');
  headers.set('X-YouTube-Client-Name', '1');
  headers.set('X-YouTube-Client-Version', '2.20250201.01.00');
  headers.set('X-Origin', 'https://www.youtube.com');
  headers.set('Sec-Fetch-Mode', 'cors');
  headers.set('Sec-Fetch-Site', 'same-origin');
  const channel = extractChannelFromUrl(targetUrl);
  const { cookie: dbCookie, cacheKey } = await fetchUserCookieFromDB(channel);
  if (dbCookie) {
    headers.set('Cookie', dbCookie);
    const auth = generateSapisidHash(dbCookie);
    if (auth) headers.set('Authorization', auth);
  } else {
    headers.set('Cookie', 'SOCS=CAESEwgDEgk2OTM5NjU2OTIaAmVuIAEaBgiA_LyaBg; PREF=tz=UTC&f6=40000000&hl=en');
  }

  try {
    const incomingBody = await request.json().catch(() => ({}));
    const resolvedClientVersion = incomingBody.context?.client?.clientVersion || '2.20260301.01.00';
    headers.set('X-YouTube-Client-Version', resolvedClientVersion);

    const body = {
      ...incomingBody,
      context: {
        ...(incomingBody.context || {}),
        client: {
          clientName: 'WEB',
          clientVersion: resolvedClientVersion,
          hl: 'en',
          gl: 'US',
          ...(incomingBody.context?.client || {})
        }
      }
    };

    const res = await fetchWithTimeout(targetUrl, { method: 'POST', headers, body: JSON.stringify(body) });
    if (res.status === 401 || res.status === 403) {
      cookieCache.delete(cacheKey);
    }
    let data = await res.json();
    
    // --- DELTA FILTERING OPTIMIZATION ---
    // Strip massive unnecessary tracking data while PRESERVING Jewels/Gift entity mutations
    if (targetUrl.includes('get_live_chat')) {
      if (data.responseContext) delete data.responseContext;
      if (data.trackingParams) delete data.trackingParams;

      // Filter frameworkUpdates to keep only gift / jewel / liveChat entity mutations
      if (data.frameworkUpdates?.entityBatchUpdate?.mutations && Array.isArray(data.frameworkUpdates.entityBatchUpdate.mutations)) {
        const relevantMutations = data.frameworkUpdates.entityBatchUpdate.mutations.filter((m: any) => {
          const str = JSON.stringify(m || '');
          return /gift|jewel|pdg|superchat|paid|ticker|virtualitem|combo/i.test(str);
        });
        if (relevantMutations.length > 0) {
          data.frameworkUpdates = { entityBatchUpdate: { mutations: relevantMutations } };
        } else {
          delete data.frameworkUpdates;
        }
      } else if (data.frameworkUpdates) {
        delete data.frameworkUpdates;
      }

      if (data.mutations && Array.isArray(data.mutations)) {
        const relevant = data.mutations.filter((m: any) => /gift|jewel|pdg|paid|virtualitem/i.test(JSON.stringify(m || '')));
        if (relevant.length > 0) data.mutations = relevant;
        else delete data.mutations;
      } else if (data.mutations) {
        delete data.mutations;
      }
      
      const actions = data.continuationContents?.liveChatContinuation?.actions;
      if (actions) {
        data.continuationContents.liveChatContinuation.actions = actions.map((action: any) => {
          if (action.addChatItemAction?.item) {
            const itemKey = Object.keys(action.addChatItemAction.item)[0];
            const item = action.addChatItemAction.item[itemKey];
            if (item) {
              // Delete heavy accessibility and tracking nodes that the frontend parser ignores
              delete item.contextMenuAccessibility;
              delete item.trackingParams;
            }
          }
          return action;
        });
      }
    }
    // ------------------------------------

    return NextResponse.json(data, {
      status: res.status,
      headers: corsHeaders
    });
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return new NextResponse(isTimeout ? 'Upstream request timed out' : err.message, {
      status: isTimeout ? 504 : 500,
      headers: corsHeaders
    });
  }
}
