import { NextRequest, NextResponse } from 'next/server';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

interface ResolvedChannel {
  platform: 'youtube' | 'kick' | 'twitch';
  channelId: string | null;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  channelUrl: string;
}

function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function parseChannelUrl(rawInput: string): ResolvedChannel | null {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return null;

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  if (host === 'youtube.com' || host === 'youtu.be') {
    const first = safeDecodeSegment(segments[0]);
    if (first === 'channel' && segments[1]) {
      const ucId = safeDecodeSegment(segments[1]);
      return {
        platform: 'youtube',
        channelId: ucId,
        username: ucId,
        displayName: ucId,
        avatarUrl: null,
        channelUrl: `https://www.youtube.com/channel/${ucId}`,
      };
    }
    if ((first === 'c' || first === 'user') && segments[1]) {
      const slug = safeDecodeSegment(segments[1]).replace(/^@+/, '');
      return {
        platform: 'youtube',
        channelId: null,
        username: slug,
        displayName: slug,
        avatarUrl: null,
        channelUrl: `https://www.youtube.com/${first}/${encodeURIComponent(slug)}`,
      };
    }
    const handle = first.startsWith('@') ? first : `@${first}`;
    const clean = handle.replace(/^@+/, '');
    if (!clean) return null;
    return {
      platform: 'youtube',
      channelId: null,
      username: clean,
      displayName: clean,
      avatarUrl: null,
      channelUrl: `https://www.youtube.com/@${encodeURIComponent(clean)}`,
    };
  }

  if (host === 'kick.com') {
    const slug = safeDecodeSegment(segments[0]).replace(/^@+/, '').toLowerCase();
    if (!slug) return null;
    return {
      platform: 'kick',
      channelId: slug,
      username: slug,
      displayName: slug,
      avatarUrl: null,
      channelUrl: `https://kick.com/${encodeURIComponent(slug)}`,
    };
  }

  if (host === 'twitch.tv' || host === 'clips.twitch.tv') {
    const slug = safeDecodeSegment(segments[0]).replace(/^@+/, '').toLowerCase();
    if (!slug) return null;
    return {
      platform: 'twitch',
      channelId: slug,
      username: slug,
      displayName: slug,
      avatarUrl: null,
      channelUrl: `https://www.twitch.tv/${encodeURIComponent(slug)}`,
    };
  }

  return null;
}

export async function GET(req: NextRequest) {
  const urlParam = req.nextUrl.searchParams.get('url') || '';
  const base = parseChannelUrl(urlParam);
  if (!base) {
    return NextResponse.json(
      { success: false, error: 'Enter a valid YouTube, Kick, or Twitch channel URL.' },
      { status: 400 }
    );
  }

  const resolved: ResolvedChannel = { ...base };

  try {
    if (base.platform === 'youtube') {
      try {
        const { Innertube, UniversalCache } = await import('youtubei.js');
        const yt = await Innertube.create({
          cache: new UniversalCache(false),
          generate_session_locally: true,
        });

        let browseId = base.channelId && base.channelId.startsWith('UC') ? base.channelId : null;
        if (!browseId) {
          const nav = await yt.resolveURL(base.channelUrl).catch(() => null);
          if (nav?.payload?.browseId) {
            browseId = String(nav.payload.browseId);
          }
        }

        if (browseId) {
          resolved.channelId = browseId;
          resolved.channelUrl = `https://www.youtube.com/channel/${browseId}`;
          const ch = await yt.getChannel(browseId).catch(() => null);
          if (ch?.metadata) {
            if (ch.metadata.title) resolved.displayName = ch.metadata.title;
            const vanity = ch.metadata.vanity_channel_url
              ? ch.metadata.vanity_channel_url.replace(/^https?:\/\/(www\.)?youtube\.com\//, '').replace(/^@+/, '')
              : '';
            if (vanity) resolved.username = vanity;
            else if (ch.metadata.title && (!resolved.username || resolved.username.startsWith('UC'))) {
              resolved.username = ch.metadata.title;
            }
            const avatars = ch.metadata.avatar as Array<{ url?: string }> | undefined;
            if (avatars && avatars.length > 0) {
              const best = avatars[avatars.length - 1]?.url || avatars[0]?.url;
              if (best) resolved.avatarUrl = best;
            }
          }
        }
      } catch {}

      // Lightweight HTML meta fallback if avatar or UC ID still missing
      if (!resolved.avatarUrl || !resolved.channelId) {
        try {
          const htmlRes = await fetch(resolved.channelUrl, {
            headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
          });
          if (htmlRes.ok) {
            const html = await htmlRes.text();
            const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
            const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
            const canonicalId =
              html.match(/<meta itemProp="identifier" content="(UC[a-zA-Z0-9_-]{22})"/i)?.[1] ||
              html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/i)?.[1];
            if (canonicalId && !resolved.channelId) {
              resolved.channelId = canonicalId;
              resolved.channelUrl = `https://www.youtube.com/channel/${canonicalId}`;
            }
            if (ogTitle && (resolved.displayName === resolved.username || resolved.displayName.startsWith('UC'))) {
              resolved.displayName = ogTitle;
            }
            if (ogImage && !resolved.avatarUrl) {
              resolved.avatarUrl = ogImage;
            }
          }
        } catch {}
      }
    } else if (base.platform === 'kick') {
      try {
        const kickRes = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(base.username)}`, {
          headers: {
            'User-Agent': BROWSER_UA,
            Accept: 'application/json',
            Referer: 'https://kick.com/',
          },
        });
        if (kickRes.ok) {
          const data = await kickRes.json();
          if (data?.user?.username) {
            resolved.displayName = data.user.username;
          }
          if (data?.slug) {
            resolved.username = data.slug;
            resolved.channelUrl = `https://kick.com/${encodeURIComponent(data.slug)}`;
          }
          if (data?.user_id || data?.id) {
            resolved.channelId = String(data.user_id || data.id);
          }
          if (data?.user?.profile_pic) {
            resolved.avatarUrl = data.user.profile_pic;
          }
        }
      } catch {}
    } else if (base.platform === 'twitch') {
      try {
        const twRes = await fetch(base.channelUrl, {
          headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
        });
        if (twRes.ok) {
          const html = await twRes.text();
          const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
          const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
          if (ogImage && ogImage.includes('jtvnw.net')) {
            resolved.avatarUrl = ogImage;
          }
          if (ogTitle) {
            const cleanTitle = ogTitle.replace(/\s*-\s*Twitch\s*$/i, '').trim();
            if (cleanTitle) resolved.displayName = cleanTitle;
          }
        }
      } catch {}
    }
  } catch {}

  return NextResponse.json({ success: true, ...resolved });
}
