export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { getInnertubeInstance, formatInnertubeCookie } from '@/lib/innertubeSession';
import { asSupabase } from '@/lib/supabase';
import { decryptCookie } from '@/lib/cryptoCookie';

const DEFAULT_INNERTUBE_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders
  });
}

function parseCandidateTimestamp(candidateTime: any): { startTime: number | null; isExact: boolean } {
  if (!candidateTime) return { startTime: null, isExact: false };

  if (candidateTime instanceof Date || (candidateTime && typeof candidateTime.getTime === 'function')) {
    const ms = candidateTime.getTime();
    if (!isNaN(ms) && ms > 0 && ms <= Date.now() + 60000) {
      return { startTime: ms, isExact: true };
    }
  }

  if (typeof candidateTime === 'number') {
    const ms = candidateTime < 10000000000 ? candidateTime * 1000 : candidateTime;
    return { startTime: ms, isExact: true };
  }

  if (typeof candidateTime === 'string') {
    const trimmed = candidateTime.trim();
    if (/^[0-9]{10,13}$/.test(trimmed)) {
      const rawNum = parseInt(trimmed, 10);
      const ms = rawNum < 10000000000 ? rawNum * 1000 : rawNum;
      return { startTime: ms, isExact: true };
    }

    let parseable = trimmed;
    if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(trimmed)) {
      parseable = trimmed.replace(' ', 'T') + 'Z';
    }
    const parsed = Date.parse(parseable);
    if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 60000) {
      return { startTime: parsed, isExact: true };
    }
  }

  return { startTime: null, isExact: false };
}

function parseRelativeStartDateText(text: any): number | null {
  if (!text || typeof text !== 'string') return null;
  const clean = text.replace(/[\u00A0\u202F]/g, ' ').trim();
  // Match YouTube live strings like "Started streaming 58 minutes ago", "Started streaming 1 hour ago", "Started streaming 42 seconds ago"
  const relMatch = clean.match(/(?:started\s+streaming|streamed\s+live|started)\s+(?:(\d+(?:[.,]\d+)?)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)\s+ago|just\s+now|moments?\s+ago)/i) ||
                   clean.match(/^(\d+(?:[.,]\d+)?)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)\s+ago$/i);
  if (relMatch) {
    if (/just\s+now|moments?\s+ago/i.test(relMatch[0])) {
      return Date.now();
    }
    const num = parseFloat((relMatch[1] || '0').replace(/,/g, ''));
    const unit = (relMatch[2] || '').toLowerCase();
    if (!isNaN(num) && num >= 0) {
      let multMs = 0;
      if (unit.startsWith('sec')) multMs = 1000;
      else if (unit.startsWith('min')) multMs = 60 * 1000;
      else if (unit.startsWith('h')) multMs = 3600 * 1000;
      else if (unit.startsWith('d')) multMs = 86400 * 1000;
      if (multMs > 0) {
        return Math.max(1000, Date.now() - Math.round(num * multMs));
      }
    }
  }
  // Match absolute date forms like "Started streaming on Dec 14, 2026"
  const dateOnly = clean.replace(/^(?:started\s+streaming|streamed\s+live)\s+(?:on\s+)?/i, '').trim();
  if (dateOnly && dateOnly !== clean) {
    const parsed = Date.parse(dateOnly);
    if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 60000) {
      return parsed;
    }
  }
  return null;
}

function extractLikesFromYtInitialData(dataJson: any, rawJsonStr?: string): number {
  if (dataJson?.contents) {
    try {
      const results = dataJson.contents.twoColumnWatchNextResults?.results?.results?.contents;
      if (Array.isArray(results)) {
        const videoPrimaryInfo = results.find((c: any) => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
        const actions = videoPrimaryInfo?.videoActions?.menuRenderer?.topLevelButtons;
        if (Array.isArray(actions)) {
          const likeBtnVm = actions.find((a: any) => a.segmentedLikeDislikeButtonViewModel)
            ?.segmentedLikeDislikeButtonViewModel?.likeButtonViewModel?.likeButtonViewModel
            ?.toggleButtonViewModel?.toggleButtonViewModel?.defaultButtonViewModel?.buttonViewModel;

          const accText = likeBtnVm?.accessibilityText || '';
          const accMatch = typeof accText === 'string' && accText.match(/along\s+with\s+([0-9.,\s\u00A0KMBkmb]+)\s+other/i);
          if (accMatch && accMatch[1]) {
            const parsedAcc = parseViewerCountString(accMatch[1]);
            if (parsedAcc > 0) return parsedAcc;
          }
          if (likeBtnVm?.title) {
            const parsedTitle = parseViewerCountString(String(likeBtnVm.title));
            if (parsedTitle > 0) return parsedTitle;
          }
        }
      }
    } catch (e) {}
  }

  if (rawJsonStr) {
    const accMatch = rawJsonStr.match(/"accessibilityText"\s*:\s*"like\s+this\s+video\s+along\s+with\s+([0-9.,\s\u00A0KMBkmb]+)\s+other/i);
    if (accMatch && accMatch[1]) {
      const parsed = parseViewerCountString(accMatch[1]);
      if (parsed > 0) return parsed;
    }
  }

  return 0;
}

function parseViewerCountString(str: any): number {
  if (!str || typeof str !== 'string') return 0;
  const clean = str.replace(/[\u00A0\u202F]/g, ' ').trim();
  const match = clean.match(/([0-9]+(?:[.,\s][0-9]+)*)\s*([KMBkmb])?/);
  if (!match) return 0;
  let numPart = match[1];
  const unit = (match[2] || '').toLowerCase();
  if (unit) {
    numPart = numPart.replace(/,/g, '.').replace(/\s/g, '');
  } else {
    numPart = numPart.replace(/[\s,]/g, '');
  }
  const num = parseFloat(numPart);
  if (isNaN(num)) return 0;
  if (unit === 'k') return Math.round(num * 1000);
  if (unit === 'm') return Math.round(num * 1000000);
  if (unit === 'b') return Math.round(num * 1000000000);
  return Math.round(num);
}

function parsePlayerJson(json: any) {
  if (!json || json.error) return null;
  const mf = json.microformat?.playerMicroformatRenderer;
  const liveDetails = mf?.liveBroadcastDetails;
  const candidateTime = liveDetails?.actualStartTime || liveDetails?.startTimestamp;
  
  const { startTime, isExact } = parseCandidateTimestamp(candidateTime);

  const isLive = Boolean(
    (json.videoDetails?.isLive === true || liveDetails?.isLiveNow === true) &&
    !liveDetails?.actualEndTime &&
    !json.playabilityStatus?.errorScreen
  );
  // Only use genuine concurrent viewer fields (NEVER cumulative videoDetails.viewCount)
  const rawViewers = liveDetails?.concurrentViewers || liveDetails?.viewerCount || null;
  const viewers = isLive && rawViewers ? (parseInt(rawViewers, 10) || 0) : 0;
  const title = json.videoDetails?.title || '';
  const author = json.videoDetails?.author || '';

  let isShorts = json.microformat?.playerMicroformatRenderer?.isShortsEligible || false;
  if (!isShorts) {
    const formats = json.streamingData?.adaptiveFormats || json.streamingData?.formats || [];
    for (const fmt of formats) {
      if (fmt.width && fmt.height && fmt.height > fmt.width) {
        isShorts = true;
        break;
      }
    }
  }
  const hasFormats = Boolean((json.streamingData?.adaptiveFormats?.length || json.streamingData?.formats?.length));
  const isExactOrientation = Boolean(isShorts || hasFormats || json.microformat?.playerMicroformatRenderer?.isShortsEligible !== undefined);

  const uptimeSeconds = (isLive && startTime) ? Math.max(0, Math.floor((Date.now() - startTime) / 1000)) : null;

  return {
    success: true,
    isLive,
    startTime: isLive ? startTime : null,
    isExact,
    startTimestamp: isLive ? (candidateTime || (startTime ? new Date(startTime).toISOString() : null)) : null,
    uptimeSeconds,
    viewers,
    likes: parseInt(json.videoDetails?.likeCount, 10) || 0,
    title,
    author,
    isShorts,
    isExactOrientation
  };
}

function parseHtmlMetadata(html: string) {
  if (!html || typeof html !== 'string') return null;

  let playerJson: any = null;
  try {
    const playerMatch = html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                        html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});/);
    if (playerMatch && playerMatch[1]) {
      playerJson = JSON.parse(playerMatch[1]);
    }
  } catch (e) {}

  let dataJson: any = null;
  let rawDataJsonStr = '';
  try {
    const dataMatch = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                      html.match(/ytInitialData\s*=\s*(\{.*?\});/);
    if (dataMatch && dataMatch[1]) {
      rawDataJsonStr = dataMatch[1];
      dataJson = JSON.parse(dataMatch[1]);
    }
  } catch (e) {}

  const primaryInfo = dataJson?.contents?.twoColumnWatchNextResults?.results?.results?.contents
    ?.find((c: any) => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
  const vvr = primaryInfo?.viewCount?.videoViewCountRenderer;
  const vvrText = (vvr?.viewCount?.simpleText || vvr?.viewCount?.runs?.map((r: any) => r.text).join('') || '').toLowerCase();
  const dateTextStr = primaryInfo?.dateText?.simpleText || primaryInfo?.dateText?.runs?.map((r: any) => r.text).join('') || '';
  const isEndedByPrimary = Boolean(
    (vvr && !vvr.isLive && /\bviews?\b/i.test(vvrText) && !/watching|waiting/i.test(vvrText)) ||
    /streamed\s+live/i.test(dateTextStr)
  );

  const isExplicitOffline = 
    isEndedByPrimary ||
    html.includes('"status":"LIVE_STREAM_OFFLINE"') ||
    html.includes('"reason":"This live stream has ended."') ||
    html.includes('This live stream has ended') ||
    html.includes('liveChatReplayRenderer') ||
    html.includes('"isLiveNow":false') ||
    html.includes('"isLive":false');

  const mf = playerJson?.microformat?.playerMicroformatRenderer;
  const liveDetails = mf?.liveBroadcastDetails;

  const isLive = !isExplicitOffline && (
    playerJson?.videoDetails?.isLive === true ||
    liveDetails?.isLiveNow === true ||
    vvr?.isLive === true ||
    html.includes('"isLive":true') || 
    html.includes('"isLiveNow":true') ||
    html.includes('BADGE_STYLE_TYPE_LIVE_NOW') ||
    html.includes('"label":"LIVE"') ||
    (html.includes('liveChatRenderer') && !html.includes('liveChatReplayRenderer'))
  );

  const startDateMatch = html.match(/itemprop="startDate"\s+content="([^"]+)"/i) || 
                         html.match(/<meta\s+itemprop="startDate"\s+content="([^"]+)"/i) ||
                         html.match(/"actualStartTime"\s*:\s*"([^"]+)"/i) ||
                         html.match(/"startTimestamp"\s*:\s*"([^"]+)"/i);
  
  let candidateTime: any = liveDetails?.actualStartTime || liveDetails?.startTimestamp || (startDateMatch ? startDateMatch[1] : null);
  let { startTime, isExact } = parseCandidateTimestamp(candidateTime);

  if (!startTime && isLive) {
    const relMs = parseRelativeStartDateText(dateTextStr);
    if (relMs) {
      startTime = relMs;
      isExact = false;
    }
  }

  let viewers = 0;
  if (isLive) {
    // 1. Strict concurrent viewers from player microformat (NEVER use cumulative videoDetails.viewCount)
    const candidateViewers = liveDetails?.concurrentViewers || liveDetails?.viewerCount || null;
    if (candidateViewers) {
      const parsedV = parseInt(candidateViewers, 10);
      if (!isNaN(parsedV) && parsedV > 0) viewers = parsedV;
    }

    // 2. Concurrent viewers from ytInitialData videoViewCountRenderer (only when live / watching now)
    if (!viewers && vvr && (vvr.isLive === true || /watching|waiting/i.test(vvrText))) {
      const vText = vvr.originalViewCount || vvr.extraShortViewCount?.simpleText || vvr.viewCount?.simpleText || vvr.viewCount?.runs?.map((r: any) => r.text).join('') || '';
      const parsedV = parseViewerCountString(String(vText));
      if (parsedV > 0) viewers = parsedV;
    }

    // 3. Direct regex for "concurrentViewers" or live "originalViewCount" in html
    if (!viewers && !isEndedByPrimary) {
      const directMatch = html.match(/"concurrentViewers"\s*:\s*"?(\d+)"?/i) ||
                          (!vvr ? html.match(/"originalViewCount"\s*:\s*"?(\d+)"?/i) : null);
      if (directMatch && directMatch[1]) {
        const parsedV = parseInt(directMatch[1], 10);
        if (!isNaN(parsedV) && parsedV > 0) viewers = parsedV;
      }
    }

    // 4. Try "viewCountText" / "shortViewCountText" ONLY if not playerJson total views
    if (!viewers) {
      const textBlocks = ['"shortViewCountText"', '"viewCountText"'];
      for (const block of textBlocks) {
        const idx = html.indexOf(block);
        if (idx !== -1) {
          const sub = html.substring(idx, idx + 350);
          const m = sub.match(/"(?:simpleText|text)"\s*:\s*"([^"]+)"/i);
          if (m && m[1]) {
            const parsedV = parseViewerCountString(m[1]);
            if (parsedV > 0) {
              viewers = parsedV;
              break;
            }
          }
        }
      }
    }

    // 5. Try regex matching watching pattern across languages
    if (!viewers) {
      const watchingMatch = html.match(/([0-9.,\s\u00A0KMBkmb]+)\s*(?:watching|watching\s+now|waiting|en\s+direct|en\s+vivo|spectateurs|zuschauer|espectadores|लोग\s+देख\s+रहे\s+हैं|視聴中)/i);
      if (watchingMatch && watchingMatch[1]) {
        const parsedV = parseViewerCountString(watchingMatch[1]);
        if (parsedV > 0) viewers = parsedV;
      }
    }
  }

  let likes = extractLikesFromYtInitialData(dataJson, rawDataJsonStr || html);
  if (!likes) {
    const likeMatch = html.match(/"likeCount"\s*:\s*"([0-9.,KMBkmb]+)"/i) || 
                      html.match(/"likeCount"\s*:\s*([0-9]+)/i) ||
                      html.match(/"label"\s*:\s*"([0-9.,\s\u00A0KMBkmb]+)\s+likes?"/i) ||
                      html.match(/"defaultText"\s*:\s*\{\s*"accessibility"\s*:\s*\{\s*"accessibilityData"\s*:\s*\{\s*"label"\s*:\s*"([0-9.,\s\u00A0KMBkmb]+)\s+likes?"/i);
    if (likeMatch && likeMatch[1]) {
      const parsedL = parseViewerCountString(likeMatch[1]);
      if (parsedL > 0) likes = parsedL;
    }
  }

  let title = playerJson?.videoDetails?.title ||
              primaryInfo?.title?.runs?.map((r: any) => r.text).join('') ||
              primaryInfo?.title?.simpleText || '';
  if (!title) {
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      const cleanedTitle = titleMatch[1].replace(/\s*-\s*YouTube$/i, '').trim();
      if (cleanedTitle && cleanedTitle.toLowerCase() !== 'youtube') {
        title = cleanedTitle;
      }
    }
  }

  // Detect Shorts strictly from THIS video's canonical URL or playerJson (never scan sidebar recommendations)
  const canonicalIsShorts = /<link\s+rel="canonical"\s+href="[^"]*\/shorts\//i.test(html);
  let isShorts = Boolean(canonicalIsShorts || mf?.isShortsEligible === true);
  const formats = playerJson?.streamingData?.adaptiveFormats || playerJson?.streamingData?.formats || [];
  if (!isShorts && formats.length > 0) {
    for (const fmt of formats) {
      if (fmt?.width && fmt?.height && fmt.height > fmt.width) {
        isShorts = true;
        break;
      }
    }
  }
  const isExactOrientation = Boolean(isShorts || formats.length > 0 || mf?.isShortsEligible !== undefined);

  const uptimeSeconds = (isLive && startTime) ? Math.max(0, Math.floor((Date.now() - startTime) / 1000)) : null;

  return {
    success: true,
    isLive,
    startTime: isLive ? startTime : null,
    isExact: Boolean(isLive && startTime && isExact),
    startTimestamp: isLive ? (candidateTime || (startTime ? new Date(startTime).toISOString() : null)) : null,
    uptimeSeconds,
    viewers: isLive ? viewers : 0,
    likes,
    title,
    author: playerJson?.videoDetails?.author || '',
    isShorts,
    isExactOrientation
  };
}

async function fetchUserCookieFromDB(channel: string | null): Promise<string | undefined> {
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
    console.warn('[Live-Info API] Failed to fetch cookie from DB:', e.message);
  }
  return userCookie || process.env.YOUTUBE_COOKIE;
}

function extractLiveVideoFromChannelHtml(html: string, expectedChannelId?: string | null): string | null {
  if (!html) return null;

  // 1. Parse ytInitialPlayerResponse directly (present when /live resolves to an active watch page)
  try {
    const playerMatch = html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                        html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});/);
    if (playerMatch && playerMatch[1]) {
      const playerJson = JSON.parse(playerMatch[1]);
      const vd = playerJson?.videoDetails;
      const mf = playerJson?.microformat?.playerMicroformatRenderer;
      const liveDetails = mf?.liveBroadcastDetails;
      const playStatus = playerJson?.playabilityStatus?.status;

      if (vd?.videoId && playStatus !== 'LIVE_STREAM_OFFLINE') {
        const isActuallyLive = Boolean(
          (vd.isLive === true || liveDetails?.isLiveNow === true) &&
          liveDetails?.isLiveNow !== false &&
          !liveDetails?.actualEndTime
        );
        if (isActuallyLive) {
          if (expectedChannelId && vd.channelId && vd.channelId.toLowerCase() !== expectedChannelId.toLowerCase()) {
            console.warn(`[Live-Info API] Rejected mismatched channelId: expected ${expectedChannelId}, got ${vd.channelId}`);
            return null;
          }
          return vd.videoId;
        }
      }
    }
  } catch (e) {}

  // 2. If YouTube rendered the channel page (e.g., Live tab grid), inspect ONLY the channel's own Live tab items
  try {
    const dataMatch = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                      html.match(/ytInitialData\s*=\s*(\{.*?\});/);
    if (dataMatch && dataMatch[1]) {
      const ytData = JSON.parse(dataMatch[1]);
      const tabs = ytData?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
      const liveTab = tabs.find((t: any) => t.tabRenderer?.title?.toLowerCase() === 'live' || t.tabRenderer?.selected);
      const items = liveTab?.tabRenderer?.content?.richGridRenderer?.contents || [];
      for (const item of items) {
        const lockup = item.richItemRenderer?.content?.lockupViewModel;
        if (lockup) {
          const overlays = lockup.contentImage?.thumbnailViewModel?.overlays || [];
          for (const o of overlays) {
            const badges = o.thumbnailBottomOverlayViewModel?.badges || [];
            for (const b of badges) {
              const tvm = b.thumbnailBadgeViewModel;
              if (tvm?.badgeStyle === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE' || tvm?.text === 'LIVE') {
                const vid = tvm.animationActivationTargetId || lockup.contentId || lockup.metadata?.lockupMetadataViewModel?.videoId;
                if (vid && /^[a-zA-Z0-9_-]{11}$/.test(vid)) return vid;
              }
            }
          }
        }
        const video = item.richItemRenderer?.content?.videoRenderer;
        if (video?.videoId) {
          const isLiveBadge = video.thumbnailOverlays?.some((o: any) => o.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE') ||
                              video.badges?.some((b: any) => b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW');
          if (isLiveBadge) return video.videoId;
        }
      }
    }
  } catch (e) {}

  // 3. Cloud IP LOGIN_REQUIRED fallback: if /live redirected to a watch?v= canonical URL and liveStreamabilityRenderer or isLiveNow confirms live
  if (
    !html.includes('"status":"LIVE_STREAM_OFFLINE"') &&
    !html.includes('liveChatReplayRenderer') &&
    !html.includes('"isLiveNow":false')
  ) {
    const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="[^"]*(?:watch\?v=|\/shorts\/)([a-zA-Z0-9_-]{11})"/i);
    if (canonicalMatch && canonicalMatch[1]) {
      if (
        html.includes('"isLive":true') ||
        html.includes('"isLiveNow":true') ||
        html.includes(`"liveStreamabilityRenderer":{"videoId":"${canonicalMatch[1]}"`) ||
        html.includes('liveChatRenderer')
      ) {
        return canonicalMatch[1];
      }
    }
  }

  return null;
}

async function resolveLiveVideoId(channelOrHandle: string, cookie?: string): Promise<string | null> {
  if (!channelOrHandle) return null;
  const clean = channelOrHandle.replace(/^@+/, '').trim();
  const isUcId = /^uc[a-zA-Z0-9_-]{22}$/i.test(clean);
  const liveUrl = isUcId
    ? `https://www.youtube.com/channel/${clean}/live`
    : `https://www.youtube.com/@${clean}/live`;
  const streamsUrl = isUcId
    ? `https://www.youtube.com/channel/${clean}/streams`
    : `https://www.youtube.com/@${clean}/streams`;

  let resolvedChannelId: string | null = isUcId ? clean : null;
  const fetchHeaders: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': cookie || 'SOCS=CAESEwgDEgk2OTM5NjU2OTIaAmVuIAEaBgiA_LyaBg; PREF=tz=UTC&f6=40000000&hl=en'
  };

  // 1a. Direct authenticated fetch of /live with strict ytInitialPlayerResponse + channel Live tab parsing
  try {
    const res = await fetch(liveUrl, {
      cache: 'no-store',
      headers: fetchHeaders,
      redirect: 'follow'
    });
    if (res.ok) {
      const html = await res.text();
      if (!resolvedChannelId) {
        const chanMatch = html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/i) ||
                          html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{22})"/i);
        if (chanMatch && chanMatch[1]) resolvedChannelId = chanMatch[1];
      }
      const vid = extractLiveVideoFromChannelHtml(html, resolvedChannelId);
      if (vid) return vid;
    }
  } catch (e) {}

  // 1b. Direct fetch of /streams Live tab (immune to watch-page LOGIN_REQUIRED bot blocks on cloud IPs)
  try {
    const res = await fetch(streamsUrl, {
      cache: 'no-store',
      headers: fetchHeaders,
      redirect: 'follow'
    });
    if (res.ok) {
      const html = await res.text();
      if (!resolvedChannelId) {
        const chanMatch = html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/i) ||
                          html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{22})"/i);
        if (chanMatch && chanMatch[1]) resolvedChannelId = chanMatch[1];
      }
      const vid = extractLiveVideoFromChannelHtml(html, resolvedChannelId);
      if (vid) return vid;
    }
  } catch (e) {}

  // 2. InnerTube search fallback — STRICTLY verify author matches the target channel
  try {
    const yt = await getInnertubeInstance(undefined, cookie);
    const searchRes = await yt.search(clean, { type: 'video' });
    const normClean = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
    const liveVideo: any = searchRes.videos?.find((v: any) => {
      if (!v.is_live) return false;
      const authorId = (v.author?.id || '').toLowerCase();
      const authorName = (v.author?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const authorUrl = (v.author?.url || '').toLowerCase();
      if (resolvedChannelId && authorId) {
        return authorId === resolvedChannelId.toLowerCase();
      }
      return (normClean && authorName === normClean) || (normClean && authorUrl.includes(`/@${clean.toLowerCase()}`));
    });
    if (liveVideo?.id) {
      return liveVideo.id;
    }
  } catch (e) {}

  return null;
}

async function fetchNextLiveMetadata(videoId: string, cookie?: string) {
  try {
    const res = await fetch(`https://www.youtube.com/youtubei/v1/next?key=${DEFAULT_INNERTUBE_KEY}`, {
      cache: 'no-store',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        'Origin': 'https://www.youtube.com',
        'Referer': `https://www.youtube.com/watch?v=${videoId}`,
        'Cookie': cookie || 'SOCS=CAESEwgDEgk2OTM5NjU2OTIaAmVuIAEaBgiA_LyaBg; PREF=tz=UTC&f6=40000000&hl=en'
      },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20250201.01.00', hl: 'en', gl: 'US' } },
        videoId
      })
    });
    if (!res.ok) return null;
    const rawText = await res.text();
    const json = JSON.parse(rawText);
    const results = json?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
    if (!Array.isArray(results)) return null;
    const primaryInfo = results.find((c: any) => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    const secondaryInfo = results.find((c: any) => c.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer;
    const vvr = primaryInfo?.viewCount?.videoViewCountRenderer;
    const vvrText = (vvr?.viewCount?.simpleText || vvr?.viewCount?.runs?.map((r: any) => r.text).join('') || '').toLowerCase();
    const dateTextStr = primaryInfo?.dateText?.simpleText || primaryInfo?.dateText?.runs?.map((r: any) => r.text).join('') || '';
    const isEndedByPrimary = Boolean(
      (vvr && !vvr.isLive && /\bviews?\b/i.test(vvrText) && !/watching|waiting/i.test(vvrText)) ||
      /streamed\s+live/i.test(dateTextStr)
    );
    const isLive = !isEndedByPrimary && Boolean(vvr?.isLive === true || rawText.includes('"liveChatRenderer"')) && !rawText.includes('"liveChatReplayRenderer"');
    const vText = (vvr && (vvr.isLive === true || /watching|waiting/i.test(vvrText)))
      ? (vvr.originalViewCount || vvr.extraShortViewCount?.simpleText || vvr.viewCount?.simpleText || vvr.viewCount?.runs?.map((r: any) => r.text).join('') || '')
      : '';
    const viewers = isLive && vText ? parseViewerCountString(String(vText)) : 0;
    const likes = extractLikesFromYtInitialData(json, rawText);
    const relStartTime = isLive ? parseRelativeStartDateText(dateTextStr) : null;
    const title = primaryInfo?.title?.runs?.map((r: any) => r.text).join('') || primaryInfo?.title?.simpleText || '';
    const author = secondaryInfo?.owner?.videoOwnerRenderer?.title?.runs?.map((r: any) => r.text).join('') ||
                   json?.playerOverlays?.playerOverlayRenderer?.videoDetails?.playerOverlayVideoDetailsRenderer?.subtitle?.runs?.[0]?.text || '';
    return { isLive, viewers, likes, startTime: relStartTime, title, author };
  } catch (e) {
    return null;
  }
}

export async function fetchLiveStreamInfo(videoId: string, cookie?: string) {
  if (!videoId) return null;

  const effectiveCookie = cookie || 'SOCS=CAESEwgDEgk2OTM5NjU2OTIaAmVuIAEaBgiA_LyaBg; PREF=tz=UTC&f6=40000000&hl=en';
  let bestResult: any = null;

  // 1. Primary: Watch page HTML GET (most accurate for live concurrent viewers, likes, and exact start time)
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const watchRes = await fetch(watchUrl, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cookie': effectiveCookie
      }
    });
    if (watchRes.ok) {
      const html = await watchRes.text();
      const parsed = parseHtmlMetadata(html);
      if (parsed && (parsed.startTime || parsed.isLive)) {
        bestResult = parsed;
      }
    }
  } catch (e) {}

  // Enrich any missing fields (common when cloud IPs trigger LOGIN_REQUIRED on ytInitialPlayerResponse) via /youtubei/v1/next
  if (!bestResult || (bestResult.isLive && (!bestResult.startTime || !bestResult.viewers || !bestResult.likes || !bestResult.title))) {
    const nextMeta = await fetchNextLiveMetadata(videoId, effectiveCookie);
    if (nextMeta && nextMeta.isLive) {
      if (!bestResult) {
        bestResult = {
          success: true,
          isLive: true,
          startTime: nextMeta.startTime,
          isExact: false,
          startTimestamp: nextMeta.startTime ? new Date(nextMeta.startTime).toISOString() : null,
          uptimeSeconds: nextMeta.startTime ? Math.max(0, Math.floor((Date.now() - nextMeta.startTime) / 1000)) : null,
          viewers: nextMeta.viewers || 0,
          likes: nextMeta.likes || 0,
          title: nextMeta.title || '',
          author: nextMeta.author || '',
          isShorts: false,
          isExactOrientation: false
        };
      } else {
        if (!bestResult.startTime && nextMeta.startTime) {
          bestResult.startTime = nextMeta.startTime;
          bestResult.isExact = false;
          bestResult.startTimestamp = new Date(nextMeta.startTime).toISOString();
          bestResult.uptimeSeconds = Math.max(0, Math.floor((Date.now() - nextMeta.startTime) / 1000));
        }
        if ((!bestResult.viewers || bestResult.viewers === 0) && nextMeta.viewers > 0) {
          bestResult.viewers = nextMeta.viewers;
        }
        if ((!bestResult.likes || bestResult.likes === 0) && nextMeta.likes > 0) {
          bestResult.likes = nextMeta.likes;
        }
        if (!bestResult.title && nextMeta.title) bestResult.title = nextMeta.title;
        if (!bestResult.author && nextMeta.author) bestResult.author = nextMeta.author;
      }
    }
  }

  if (bestResult && bestResult.isLive && bestResult.isExact && bestResult.startTime && bestResult.viewers > 0 && bestResult.likes > 0) {
    return bestResult;
  }

  // 2. Secondary: InnerTube Engine via youtubei.js (useful when startTime wasn't exact or watch HTML failed)
  if (!bestResult || !bestResult.startTime || !bestResult.isExact || !bestResult.viewers || !bestResult.likes) {
    try {
      const yt = await getInnertubeInstance(undefined, cookie);
      const basicInfo = await yt.getBasicInfo(videoId);
      if (basicInfo && basicInfo.basic_info) {
        const bi = basicInfo.basic_info as any;
        const candidateTime = bi.start_timestamp;
        const { startTime, isExact } = parseCandidateTimestamp(candidateTime);

        const isLive = Boolean(bi.is_live === true && !bi.is_ended && !bi.actual_end_time);
        // Only use genuine concurrent_viewers (never cumulative bi.view_count)
        const concurrentV = typeof bi.concurrent_viewers === 'number' && bi.concurrent_viewers > 0
          ? bi.concurrent_viewers
          : (parseInt(bi.concurrent_viewers, 10) || 0);
        const biLikes = typeof bi.like_count === 'number' ? bi.like_count : (parseInt(bi.like_count, 10) || 0);

        if (bestResult) {
          if (isLive && startTime && (!bestResult.startTime || (!bestResult.isExact && isExact))) {
            bestResult.startTime = startTime;
            bestResult.isExact = isExact || !!bi.start_timestamp;
            bestResult.startTimestamp = candidateTime ? new Date(startTime || candidateTime).toISOString() : new Date(startTime).toISOString();
            bestResult.uptimeSeconds = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
          }
          if ((!bestResult.viewers || bestResult.viewers === 0) && concurrentV > 0) bestResult.viewers = concurrentV;
          if ((!bestResult.likes || bestResult.likes === 0) && biLikes > 0) bestResult.likes = biLikes;
          if (!bestResult.title && bi.title) bestResult.title = bi.title;
          if (!bestResult.author && (bi.author || bi.channel?.name)) bestResult.author = bi.author || bi.channel?.name;
          return bestResult;
        } else if (startTime || isLive) {
          const uptimeSeconds = (isLive && startTime) ? Math.max(0, Math.floor((Date.now() - startTime) / 1000)) : null;
          return {
            success: true,
            isLive,
            startTime: isLive ? startTime : null,
            isExact: Boolean(isLive && startTime && (isExact || !!bi.start_timestamp)),
            startTimestamp: isLive ? (candidateTime ? new Date(startTime || candidateTime).toISOString() : (startTime ? new Date(startTime).toISOString() : null)) : null,
            uptimeSeconds,
            viewers: isLive ? concurrentV : 0,
            likes: biLikes,
            title: bi.title || '',
            author: bi.author || bi.channel?.name || '',
            isShorts: !!(bi.is_shorts || (bi.embed?.width && bi.embed?.height && bi.embed.height > bi.embed.width)),
            isExactOrientation: Boolean(bi.is_shorts !== undefined || (bi.embed?.width && bi.embed?.height))
          };
        }
      }
    } catch (err: any) {
      console.warn('[Live-Info API] youtubei.js getBasicInfo notice:', err.message);
    }
  }

  if (bestResult) {
    return bestResult;
  }

  // 3. Tertiary: InnerTube REST POST with multiple client contexts (WEB_EMBEDDED_PLAYER, WEB, TVHTML5)
  const clientConfigs = [
    { clientName: 'WEB', clientVersion: '2.20250201.01.00', hl: 'en', gl: 'US' },
    { clientName: 'WEB_EMBEDDED_PLAYER', clientVersion: '1.20240404.01.00', hl: 'en', gl: 'US' },
    { clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER', clientVersion: '2.0', hl: 'en', gl: 'US' }
  ];

  for (const client of clientConfigs) {
    try {
      const endpoint = `https://www.youtube.com/youtubei/v1/player?key=${DEFAULT_INNERTUBE_KEY}`;
      const payload = {
        context: { client },
        videoId
      };
      const res = await fetch(endpoint, {
        cache: 'no-store',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
          'Origin': 'https://www.youtube.com',
          'Referer': 'https://www.youtube.com/'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = parsePlayerJson(data);
        if (parsed && (parsed.startTime || parsed.isLive)) {
          return parsed;
        }
      }
    } catch (e) {}
  }

  // 4. Quaternary: Live chat HTML GET
  try {
    const chatUrl = `https://www.youtube.com/live_chat?v=${videoId}`;
    const chatRes = await fetch(chatUrl, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    if (chatRes.ok) {
      const html = await chatRes.text();
      const parsed = parseHtmlMetadata(html);
      if (parsed) return parsed;
    }
  } catch (e) {}

  return null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let videoId = searchParams.get('videoId') || searchParams.get('v') || searchParams.get('video_id');
    const channel = searchParams.get('channel') || searchParams.get('handle') || searchParams.get('channelId');

    const cookie = await fetchUserCookieFromDB(channel);

    if (!videoId && channel) {
      videoId = await resolveLiveVideoId(channel, cookie);
    }

    if (!videoId) {
      return NextResponse.json({ success: false, error: 'videoId or channel parameter is required' }, { status: 400, headers: corsHeaders });
    }

    const info = await fetchLiveStreamInfo(videoId, cookie);
    if (!info) {
      return NextResponse.json({ success: false, error: 'Failed to fetch live stream info' }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json(info, { status: 200, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Internal error' }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    let videoId = body.videoId || body.video_id || body.v;
    const channel = body.channel || body.handle || body.channelId;

    const cookie = await fetchUserCookieFromDB(channel);

    if (!videoId && channel) {
      videoId = await resolveLiveVideoId(channel, cookie);
    }

    if (!videoId) {
      return NextResponse.json({ success: false, error: 'videoId or channel is required in body' }, { status: 400, headers: corsHeaders });
    }

    const info = await fetchLiveStreamInfo(videoId, cookie);
    if (!info) {
      return NextResponse.json({ success: false, error: 'Failed to fetch live stream info' }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json(info, { status: 200, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}
