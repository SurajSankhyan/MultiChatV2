// YouTube Live Chat Polling Client using InnerTube API & CORS Proxies

// Global caches to store resolved channel names and handle pending network requests
const YOUTUBE_NAME_CACHE = new Map(); // channelId -> displayName
const PENDING_NAME_RESOLVES = new Map(); // channelId -> Promise<displayName>
const YOUTUBE_USER_AVATAR_CACHE = new Map(); // channelId or username -> avatarUrl

// Mapping of YouTube Gift items to their default Jewel values
export const YOUTUBE_GIFT_JEWELS_MAP = {
  'star': 10,
  'stars': 10,
  'shooting star': 50,
  'super star': 100,
  'hiding': 10,
  'hiding...': 10,
  'treat': 10,
  'heart': 10,
  'hearts': 10,
  'high five': 10,
  'highfive': 10,
  'clap': 10,
  'thumbs up': 10,
  'thumbsup': 10,
  'samosa': 20,
  'taco': 20,
  'popcorn': 20,
  'cupcake': 20,
  'boba': 50,
  'glowstick': 50,
  'party popper': 50,
  'mic drop': 100,
  'micdrop': 100,
  'bouquet': 100,
  'rose': 100,
  'trophy': 200,
  'crown': 500,
  'diamond': 1000,
  'fireworks': 1000,
  'sports car': 2500,
  'sportscar': 2500,
  'spaceship': 5000,
  'rocket': 5000,
  'goat trophy': 500,
  'goat': 500,
  'gg': 10,
  'paper airplane': 20,
  'hot dog': 20,
  'pizza': 20,
  'burger': 20,
  'coffee': 20,
  'tea': 20,
  'cookie': 10,
  'lollipop': 10,
  'balloon': 20,
  'fire': 50,
  'sparkles': 20,
  'gem': 100,
  'ruby': 500,
  'treasure': 1000,
  'gold': 500,
  'champion': 500,
  'cheers': 50,
  'love': 10,
  'rainbow': 100,
  'magic': 100,
  'sunglasses': 50,
  'cool': 50,
  // YouTube Jewels Specific Gifts (India & Global Regional Releases)
  'gold coin': 10,
  'goldcoin': 10,
  'vada pav': 10,
  'vadapav': 10,
  'chai toast': 10,
  'chaitoast': 10,
  'diya': 20,
  'laddoo': 20,
  'laddu': 20,
  'jalebi': 50,
  'biryani': 100,
  'dhol': 100,
  'rangoli': 200,
  'namaste': 10,
  'tabla': 50
};

export function detectGiftFromText(text, parts = []) {
  if (!text || typeof text !== 'string') return null;
  const clean = text.replace(/^(?:\[?\d+:\d+(?:\s*[AP]M)?\]?,?\s*)/i, '').trim();

  // Never misclassify Streamlabs/bot membership announcements (e.g. "@user gifted 5 memberships! 🎉") as Jewels gifts
  if (/\b(?:memberships?|subs?|subscriptions?)\b/i.test(clean)) return null;
  
  const m = clean.match(/^(?:@?([^\s:]+(?:\s+[^\s:]+)*?)\s+)?(?:sent|gifted)\s+(.+)$/i);
  if (!m) return null;

  let authorFromText = m[1] ? m[1].replace(/^@+/, '').trim() : null;
  let payload = (m[2] || '').trim();

  let jewelsAmount = null;
  const jewelsInPayload = payload.match(/(?:for\s+)?(\d+)\s*jewels?/i);
  if (jewelsInPayload) {
    jewelsAmount = jewelsInPayload[1];
    payload = payload.replace(/\s*for\s+\d+\s*jewels?/i, '').replace(/\s*\d+\s*jewels?/i, '').trim();
  }

  let giftName = payload.replace(/[:*]/g, '').trim();
  if (!giftName && jewelsAmount) {
    giftName = 'Jewels';
  }

  const cleanKey = giftName.toLowerCase().replace(/\.+$/, '').trim();
  const knownJewels = YOUTUBE_GIFT_JEWELS_MAP[cleanKey] || YOUTUBE_GIFT_JEWELS_MAP[giftName.toLowerCase()];

  if (knownJewels && !jewelsAmount) {
    jewelsAmount = String(knownJewels);
  }

  const hasNonStandardEmote = Array.isArray(parts) && parts.some(p => p.type === 'emote' && !p.isStandardEmoji);
  const mentionsJewels = Boolean(jewelsAmount || /jewels?/i.test(text));

  if (mentionsJewels || knownJewels || (hasNonStandardEmote && giftName)) {
    return {
      authorFromText,
      giftName: giftName || 'Gift',
      jewels: jewelsAmount || String(knownJewels || 10)
    };
  }

  return null;
}

export function formatMembershipMilestone(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return 'Celebrates Membership Milestone';
  const cleaned = rawInput.trim();
  if (!cleaned) return 'Celebrates Membership Milestone';

  if (/^celebrates\b/i.test(cleaned)) {
    return cleaned.replace(/\b(year|years|month|months|week|weeks|day|days)\b/gi, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  }

  const durationMatch = cleaned.match(/(?:Member\s*(?:\(([^)]+)\)|(?:for|since)\s+))?([0-9]+\s*(?:years?|months?|weeks?|days?)(?:[,\s]+[0-9]+\s*(?:years?|months?|weeks?|days?))?)/i);
  if (durationMatch) {
    const rawDuration = (durationMatch[2] || durationMatch[1] || durationMatch[0]).trim();
    const formattedDuration = rawDuration.replace(/\b(year|years|month|months|week|weeks|day|days)\b/gi, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    return `Celebrates ${formattedDuration} of Membership`;
  }

  if (/member\s*since\s+/i.test(cleaned)) {
    const sincePart = cleaned.replace(/^member\s*since\s+/i, '').trim();
    return sincePart ? `Member since ${sincePart}` : 'Celebrates Membership Milestone';
  }

  return 'Celebrates Membership Milestone';
}

export function parseViewerCountString(str) {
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

export class YoutubeChatClient {
  constructor(onMessageCallback, onStatusCallback, onNameResolvedCallback, onMessageDeletedCallback) {
    this.onMessage = onMessageCallback;
    this.onStatus = onStatusCallback; // (channel, status)
    this.onNameResolved = onNameResolvedCallback;
    this.onMessageDeleted = onMessageDeletedCallback;
    this.activePolls = new Map(); // channelName -> { intervalId, videoId, apiKey, continuationToken }
    this.pendingJoins = new Map(); // pollKey -> { chatMode, aborted }
    this.recentGiftPurchases = new Map(); // Global deduplication for YouTube gift memberships
    this._lastWakeAt = 0;
    this._lifecycleBound = false;
    this._onVisibilityOrOnline = () => this.wakeActivePolls();
    
    // Direct HTML scraper fallback only (no third-party proxy URLs)
    this.proxies = [];
  }

  ensureLifecycleListeners() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || this._lifecycleBound) return;
    this._lifecycleBound = true;
    document.addEventListener('visibilitychange', this._onVisibilityOrOnline);
    window.addEventListener('online', this._onVisibilityOrOnline);
  }

  removeLifecycleListeners() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !this._lifecycleBound) return;
    this._lifecycleBound = false;
    document.removeEventListener('visibilitychange', this._onVisibilityOrOnline);
    window.removeEventListener('online', this._onVisibilityOrOnline);
  }

  wakeActivePolls() {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - this._lastWakeAt < 4000) return;
    this._lastWakeAt = now;

    this.activePolls.forEach((poll) => {
      let abortedStale = false;
      if (poll.isPolling && poll.abortController && (now - (poll.pollStartedAt || 0) > 6000)) {
        try { poll.abortController.abort(); } catch (e) {}
        poll.abortController = null;
        poll.isPolling = false;
        abortedStale = true;
      }
      if (typeof poll.schedulePoll === 'function' && (abortedStale || (now - (poll.lastSuccessfulPollAt || 0) > 5000))) {
        poll.schedulePoll(abortedStale ? 80 : 0);
      }
      if (typeof poll.refreshMetaNow === 'function' && (now - (poll.lastMetaRefreshAt || 0) > 25000)) {
        poll.refreshMetaNow().catch(() => {});
      }
    });
  }

  checkAndRecordGiftPurchase(giverKey, giftCount) {
    if (!this.recentGiftPurchases) {
      this.recentGiftPurchases = new Map();
    }
    const cleanGiver = (giverKey || 'gift').toLowerCase().replace(/^@+/, '').trim();
    const giftKey = `${cleanGiver}_${giftCount || 1}`;
    const now = Date.now();
    
    // Prune stale records (> 30s)
    if (this.recentGiftPurchases.size > 200) {
      for (const [k, time] of this.recentGiftPurchases.entries()) {
        if (now - time > 30000) this.recentGiftPurchases.delete(k);
      }
    }

    const lastSeen = this.recentGiftPurchases.get(giftKey);
    if (lastSeen && (now - lastSeen) < 15000) {
      return true; // Duplicate! Suppress
    }
    this.recentGiftPurchases.set(giftKey, now);
    return false; // Not a duplicate
  }

  connect() {
    // No-op: YouTube chat is individual per channel polling
  }

  mapToLocalProxy(url) {
    return url;
  }

  getLiveUrl(channelName) {
    const trimmed = channelName.trim();
    // Check if it's already a full video url
    if (trimmed.includes('watch?v=') || trimmed.includes('youtu.be/') || trimmed.includes('/live/')) {
      return trimmed.startsWith('http') ? trimmed : `https://www.youtube.com/${trimmed}`;
    }
    // Check if it's an 11-char video ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return `https://www.youtube.com/watch?v=${trimmed}`;
    }
    // Check if it matches YouTube channel ID format: starts with UC/uc and is 24 chars
    if (/^uc[a-zA-Z0-9_-]{22}$/i.test(trimmed)) {
      return `https://www.youtube.com/channel/${trimmed}/live`;
    }
    // Otherwise assume it's a handle or username slug
    const cleanSlug = trimmed.replace('@', '');
    return `https://www.youtube.com/@${cleanSlug}/live`;
  }

  // Helper to fetch from url trying local proxy first, and falling back to CORS proxies
  async fetchWithProxyFallback(url, timeoutMs = 8000) {
    let lastError = null;
    const isValidYoutubeHtml = (text) => {
      if (!text || typeof text !== 'string' || text.length < 500) return false;
      if (text.includes('google.com/sorry') || text.includes('<title>Sorry...</title>') || text.includes('consent.youtube.com/m?')) {
        return false;
      }
      return text.includes('ytInitialData') || text.includes('ytcfg') || text.includes('youtube.com') || text.includes('isLive') || text.includes('watch?v=');
    };

    const fetchTimeout = async (target, opts = {}) => {
      opts = { cache: 'no-store', ...opts };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(target, { ...opts, signal: controller.signal });
        clearTimeout(timer);
        return res;
      } catch (e) {
        clearTimeout(timer);
        throw e;
      }
    };

    // Direct HTML scraper fallback (internal backend scraper, no public proxy URLs)
    try {
      console.log(`YouTube client: fetching HTML via direct scraper for ${url}`);
      const scraperUrl = `/api/youtube/proxy?url=${encodeURIComponent(url)}`;
      const res = await fetchTimeout(scraperUrl);
      if (res.ok) {
        const text = await res.text();
        if (isValidYoutubeHtml(text)) {
          return text;
        }
      }
    } catch (err) {
      lastError = err;
      console.warn('Direct HTML scraper fetch failed:', err.message);
    }

    // Direct fetch fallback (skip youtube.com URLs which always fail CORS in browser)
    if (!url.includes('youtube.com')) {
      try {
        const res = await fetchTimeout(url);
        if (res.ok) {
          const text = await res.text();
          if (isValidYoutubeHtml(text)) {
            return text;
          }
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('Direct HTML scraper failed to load page');
  }

  // Fetch structured player metadata directly via Innertube Player API
  async fetchPlayerMetadata(videoId, apiKey = '', preventHtmlFallback = false) {
    if (!videoId) return null;

    const payload = {
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: '2.20250201.01.00',
          hl: 'en',
          gl: 'US'
        }
      },
      videoId
    };

    const keyToUse = apiKey || 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
    const endpoint = `https://www.youtube.com/youtubei/v1/player?key=${keyToUse}`;

    const parsePlayerJson = (json) => {
      if (!json || json.error || (!json.microformat && !json.videoDetails)) return null;
      const mf = json.microformat?.playerMicroformatRenderer;
      const liveDetails = mf?.liveBroadcastDetails;
      const candidateTime = liveDetails?.actualStartTime || liveDetails?.startTimestamp;
      let startTime = null;
      let isExact = false;
      if (candidateTime) {
        if (candidateTime instanceof Date || (candidateTime && typeof candidateTime.getTime === 'function')) {
          const ms = candidateTime.getTime();
          if (!isNaN(ms) && ms > 0 && ms <= Date.now() + 60000) {
            startTime = ms;
            isExact = true;
          }
        } else if (typeof candidateTime === 'number') {
          startTime = candidateTime < 10000000000 ? candidateTime * 1000 : candidateTime;
          isExact = true;
        } else if (typeof candidateTime === 'string') {
          if (/^[0-9]{10,13}$/.test(candidateTime)) {
            const rawNum = parseInt(candidateTime, 10);
            startTime = rawNum < 10000000000 ? rawNum * 1000 : rawNum;
            isExact = true;
          } else {
            let parseable = candidateTime.trim();
            if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(parseable)) {
              parseable = parseable.replace(' ', 'T') + 'Z';
            }
            const parsed = Date.parse(parseable);
            if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 60000) {
              startTime = parsed;
              isExact = true;
            }
          }
        }
      }
      let isShorts = json.microformat?.playerMicroformatRenderer?.isShortsEligible || false;
      const formats = json.streamingData?.adaptiveFormats || json.streamingData?.formats || [];
      if (!isShorts) {
        for (const fmt of formats) {
          if (fmt.width && fmt.height && fmt.height > fmt.width) {
            isShorts = true;
            break;
          }
        }
      }
      const isExactOrientation = Boolean(isShorts || formats.length > 0 || json.microformat?.playerMicroformatRenderer?.isShortsEligible !== undefined);
      // Strictly use concurrent viewers (never cumulative videoDetails.viewCount)
      const rawViewers = liveDetails?.concurrentViewers || liveDetails?.viewerCount || null;
      const viewers = (liveDetails?.isLiveNow === true || json.videoDetails?.isLive) 
        ? (rawViewers ? (parseInt(rawViewers, 10) || null) : null)
        : null; 
      const rawLikes = json.videoDetails?.likeCount;
      const likes = rawLikes ? (parseInt(rawLikes, 10) || null) : null;
      const isLive = Boolean((json.videoDetails?.isLive === true || liveDetails?.isLiveNow === true) && !liveDetails?.actualEndTime);
      return {
        isLive,
        startTime,
        isExact,
        viewers,
        likes,
        isShorts,
        isExactOrientation,
        title: json.videoDetails?.title
      };
    };

    // 1. Try dedicated live-info API endpoint (handles InnerTube on backend with proxy fallback)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/live-info?videoId=${encodeURIComponent(videoId)}`, {
        cache: 'no-store',
          signal: controller.signal
        });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.success) {
          return {
            isLive: data.isLive !== false,
            startTime: data.startTime || null,
            isExact: !!data.isExact,
            viewers: data.viewers || 0,
            likes: data.likes || 0,
            isShorts: !!data.isShorts,
            isExactOrientation: !!data.isExactOrientation,
            title: data.title || '',
            author: data.author || ''
          };
        }
      }
    } catch (e) {}

    // 1b. Try InnerTube backend endpoint with live_info action
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/innertube`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'live_info', videoId }),
        cache: 'no-store',
          signal: controller.signal
        });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.success) {
          return {
            isLive: data.isLive !== false,
            startTime: data.startTime || null,
            isExact: !!data.isExact,
            viewers: data.viewers || 0,
            likes: data.likes || 0,
            isShorts: !!data.isShorts,
            isExactOrientation: !!data.isExactOrientation,
            title: data.title || '',
            author: data.author || ''
          };
        }
      }
    } catch (e) {}

    // 3. Try query proxy (/api/youtube/proxy)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const queryUrl = `/api/youtube/proxy?url=${encodeURIComponent(endpoint)}`;
      const res = await fetch(queryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
          signal: controller.signal
        });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const parsed = parsePlayerJson(data);
        if (parsed) return parsed;
      }
    } catch (e) {}

    if (preventHtmlFallback) return null;

    // 4. Fallback: fetch watch page HTML directly via HTML scraper (which contains itemprop="startDate" and startTimestamp)
    try {
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const watchHtml = await this.fetchWithProxyFallback(watchUrl);
      if (watchHtml) {
        const meta = this.parseMetadataFromHtml(watchHtml);
        if (meta && (meta.startTime || meta.isLive)) {
          return {
            isLive: meta.isLive,
            startTime: meta.startTime,
            isExact: !!meta.isExact,
            viewers: meta.viewers || 0,
            likes: meta.likes || 0,
            isShorts: !!meta.isShorts,
            isExactOrientation: !!meta.isExactOrientation,
            title: ''
          };
        }
      }
    } catch (e) {}

    return null;
  }

  // Resolves exact live broadcast start timestamp and video orientation (Horizontal vs Shorts) via off-screen player bridge
  resolveLiveMetaViaIFrame(videoId) {
    if (typeof window === 'undefined' || !videoId) return Promise.resolve(null);
    const mountTarget = document.body || document.documentElement;
    if (!mountTarget) return Promise.resolve(null);

    return new Promise((resolve) => {
      let resolved = false;
      let handshakeDone = false;
      let bestStartMs = null;
      let bestIsShorts = null;
      let graceTimer = null;
      const widgetId = `mc_yt_${videoId}_${Math.random().toString(36).slice(2, 8)}`;
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.bottom = '0px';
      iframe.style.right = '0px';
      iframe.style.width = '120px';
      iframe.style.height = '80px';
      iframe.style.opacity = '0.001';
      iframe.style.pointerEvents = 'none';
      iframe.style.zIndex = '-99999';
      iframe.setAttribute('tabindex', '-1');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.setAttribute('allow', 'autoplay; encrypted-media');
      iframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=1&mute=1&playsinline=1&controls=0&widgetid=${encodeURIComponent(widgetId)}&origin=${encodeURIComponent(window.location.origin)}`;

      let pollInterval = null;

      const sendListening = () => {
        try {
          if (iframe.contentWindow) {
            iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: widgetId, channel: 'widget' }), '*');
          }
        } catch (e) {}
      };

      const cleanup = () => {
        if (resolved) return;
        resolved = true;
        if (pollInterval) clearInterval(pollInterval);
        if (graceTimer) clearTimeout(graceTimer);
        window.removeEventListener('message', messageHandler);
        clearTimeout(timeout);
        try {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        } catch (e) {}
      };

      const finish = () => {
        if (resolved) return;
        cleanup();
        if (bestStartMs === null && bestIsShorts === null) {
          resolve(null);
          return;
        }
        resolve({
          startTime: bestStartMs,
          isShorts: bestIsShorts,
          isExactOrientation: bestIsShorts !== null
        });
      };

      const messageHandler = (e) => {
        if (e.source !== iframe.contentWindow) return;
        try {
          const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (!data) return;

          if (data.event === 'onReady' || data.event === 'initialDelivery' || data.event === 'infoDelivery') {
            if (!handshakeDone) {
              handshakeDone = true;
              sendListening();
            }
          }

          if (data.event === 'onError') {
            finish();
            return;
          }

          const info = data.info;
          if (!info) return;

          // Skip if an ad or non-matching/non-live video is playing
          const vd = info.videoData;
          if (vd?.video_id && vd.video_id !== videoId) return;
          if (vd && vd.isLive === false) return;

          // 1. Check direct live broadcast details if provided
          const liveDetails = info.playerResponse?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
          const candTime = liveDetails?.actualStartTime || liveDetails?.startTimestamp;
          if (candTime) {
            const parsed = Date.parse(candTime);
            if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 60000) {
              bestStartMs = parsed;
            }
          }

          // 2. Detect portrait (9:16 Shorts) vs landscape (16:9) from actual rendered video rect
          const rect = info.videoContentRect;
          if (rect && Number(rect.width) > 0 && Number(rect.height) > 0) {
            bestIsShorts = Number(rect.height) > Number(rect.width);
          }

          // 3. Compute exact broadcast start from YouTube ingest clock vs media offset (progressState / mediaReferenceTime)
          const ps = info.progressState;
          const ingestionTime = Number(ps?.ingestionTime ?? info.mediaReferenceTime ?? 0);
          const current = Number(ps?.current ?? info.currentTime ?? 0);

          if (ingestionTime > 1000000000 && current > 0 && current < 86400 * 365 * 5) {
            const startMs = Math.round((ingestionTime - current) * 1000);
            if (startMs > 1000000000000 && startMs <= Date.now() + 60000) {
              bestStartMs = startMs;
            }
          }

          if (bestStartMs !== null && bestIsShorts !== null) {
            finish();
            return;
          }

          // If start time resolved first, allow a brief 600ms grace window for videoContentRect
          if (bestStartMs !== null && !graceTimer) {
            graceTimer = setTimeout(finish, 600);
          }
        } catch (err) {}
      };

      iframe.onload = () => {
        sendListening();
        pollInterval = setInterval(() => {
          if (!handshakeDone) {
            sendListening();
          } else {
            clearInterval(pollInterval);
            pollInterval = null;
          }
        }, 300);
      };

      const timeout = setTimeout(finish, 12000);

      window.addEventListener('message', messageHandler);
      mountTarget.appendChild(iframe);
    });
  }

  resolveLiveStartTimeViaIFrame(videoId) {
    return this.resolveLiveMetaViaIFrame(videoId).then(meta => meta?.startTime ?? null);
  }

  // Resolves the YouTube channel display name from InnerTube browse endpoint with HTML scraper fallback
  async resolveChannelName(channelId) {
    if (!channelId) return null;
    // Skip raw 11-char video IDs passed accidentally instead of UC... channel IDs or @handles
    if (/^[a-zA-Z0-9_-]{11}$/.test(channelId) && !channelId.startsWith('@')) {
      return null;
    }

    // 1. Check cache first
    if (YOUTUBE_NAME_CACHE.has(channelId)) {
      return YOUTUBE_NAME_CACHE.get(channelId);
    }

    // 2. Check if a fetch is already in progress
    if (PENDING_NAME_RESOLVES.has(channelId)) {
      return PENDING_NAME_RESOLVES.get(channelId);
    }

    // 3. Start a new resolve promise
    const promise = (async () => {
      // Find API key and client version from active polls
      let apiKey = '';
      let clientVersion = '2.20250201.01.00';
      for (const poll of this.activePolls.values()) {
        if (poll.apiKey) {
          apiKey = poll.apiKey;
          if (poll.clientVersion) clientVersion = poll.clientVersion;
          break;
        }
      }

      if (apiKey) {
        try {
          const endpoint = `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`;
          const payload = {
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: clientVersion
              }
            },
            browseId: channelId
          };

          console.log(`YouTube client: resolving channel name via InnerTube browse API for ${channelId}`);
          
          const queryProxyUrl = `/api/youtube/proxy?url=${encodeURIComponent(endpoint)}`;
          const response = await fetch(queryProxyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (response && response.ok) {
            const data = await response.json();
            const title = data.header?.c4TabbedHeaderRenderer?.title ||
                          data.metadata?.playlistMetadataRenderer?.title ||
                          data.microformat?.microformatDataRenderer?.title;
            if (title) {
              console.log(`YouTube client: resolved name via InnerTube browse -> ${title}`);
              YOUTUBE_NAME_CACHE.set(channelId, title);
              return title;
            }
          }
        } catch (err) {
          console.warn(`YouTube client: InnerTube browse failed for ${channelId}:`, err.message);
        }
      }

      // Fallback: HTML scraper page fetch
      try {
        const cleanHandle = channelId.startsWith('@') ? channelId : `@${channelId}`;
        const url = channelId.startsWith('UC') && channelId.length === 24
          ? `https://www.youtube.com/channel/${channelId}`
          : `https://www.youtube.com/${cleanHandle}`;

        console.log(`YouTube client: falling back to HTML scraper page fetch for ${channelId} (${url})`);
        const html = await this.fetchWithProxyFallback(url);
        if (!html) return null;

        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        if (titleMatch && titleMatch[1]) {
          let name = titleMatch[1].trim();
          name = name.replace(/\s*-\s*YouTube$/, '').trim();
          const norm = name.toLowerCase();
          if (name && norm !== 'youtube' && !norm.includes('404') && !norm.includes('not found') && !norm.includes('error')) {
            console.log(`YouTube client: resolved name via HTML scraper -> ${name}`);
            YOUTUBE_NAME_CACHE.set(channelId, name);
            return name;
          }
        }
      } catch (err) {
        console.warn(`YouTube client: HTML scraper fallback failed for ${channelId}:`, err.message);
      }

      return null;
    })();

    PENDING_NAME_RESOLVES.set(channelId, promise);

    // Clean up from pending list when done
    promise.finally(() => {
      PENDING_NAME_RESOLVES.delete(channelId);
    });

    return promise;
  }

  // Parse YouTube video ID from general inputs (URLs or video IDs)
  extractVideoId(input) {
    const trimmed = input.trim();
    if (!trimmed) return null;

    // 1. Direct 11-char video ID (e.g. hHW1oY26kxQ)
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return trimmed;
    }

    // 2. watch?v=...
    const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    if (watchMatch) return watchMatch[1];

    // 3. youtu.be/...
    const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
    if (shortMatch) return shortMatch[1];

    // 4. /live/...
    const liveMatch = trimmed.match(/\/live\/([a-zA-Z0-9_-]{11})/);
    if (liveMatch) return liveMatch[1];

    // 5. /embed/...
    const embedMatch = trimmed.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];

    return null;
  }

  parseMetadataFromHtml(html) {
    if (!html) return null;
    let playerJson = null;
    try {
      const playerMatch = html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) || 
                          html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});/);
      if (playerMatch && playerMatch[1]) {
        playerJson = JSON.parse(playerMatch[1]);
      }
    } catch (e) {}

    let dataJson = null;
    try {
      const dataMatch = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) || 
                        html.match(/ytInitialData\s*=\s*(\{.*?\});/);
      if (dataMatch && dataMatch[1]) {
        dataJson = JSON.parse(dataMatch[1]);
      }
    } catch (e) {}

    const primaryInfo = dataJson?.contents?.twoColumnWatchNextResults?.results?.results?.contents
      ?.find(c => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    const vvr = primaryInfo?.viewCount?.videoViewCountRenderer;
    const vvrText = (vvr?.viewCount?.simpleText || vvr?.viewCount?.runs?.map(r => r.text).join('') || '').toLowerCase();
    const dtPrimaryStr = (primaryInfo?.dateText?.simpleText || primaryInfo?.dateText?.runs?.map(r => r.text).join('') || '');
    const isEndedByPrimary = Boolean(
      (vvr && !vvr.isLive && /\bviews?\b/i.test(vvrText) && !/watching|waiting/i.test(vvrText)) ||
      /streamed\s+live/i.test(dtPrimaryStr)
    );

    const isExplicitOffline = 
      isEndedByPrimary ||
      html.includes('"status":"LIVE_STREAM_OFFLINE"') ||
      html.includes('"reason":"This live stream has ended."') ||
      html.includes('This live stream has ended') ||
      html.includes('liveChatReplayRenderer') ||
      html.includes('"liveChatReplayContinuationData"') ||
      html.includes('"isLiveNow":false') ||
      html.includes('"isLive":false');

    let isLive = !isExplicitOffline && (
      (playerJson?.videoDetails?.isLive === true) ||
      (playerJson?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails?.isLiveNow === true) ||
      (vvr?.isLive === true) ||
      html.includes('BADGE_STYLE_TYPE_LIVE_NOW') ||
      html.includes('THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE') ||
      html.includes('"label":"LIVE"') ||
      (html.includes('liveChatRenderer') && !html.includes('liveChatReplayRenderer'))
    );

    let isShorts = false;
    let viewers = null;
    let likes = 0;
    let startTime = null;
    let isExact = false;

    // 0. Extract exact ISO startDate / datePublished directly from HTML itemprop tags (exact to the second)
    const startDateMatch = html.match(/itemprop="startDate"\s+content="([^"]+)"/i) || 
                           html.match(/<meta\s+itemprop="startDate"\s+content="([^"]+)"/i) ||
                           html.match(/"startDate"\s*:\s*"([^"]+)"/i);
    if (startDateMatch && startDateMatch[1]) {
      const parsedStart = Date.parse(startDateMatch[1]);
      if (!isNaN(parsedStart) && parsedStart > 0 && parsedStart <= Date.now() + 60000) {
        startTime = parsedStart;
        isExact = true;
      }
    }

    if (playerJson && playerJson.microformat && playerJson.microformat.playerMicroformatRenderer) {
      const mf = playerJson.microformat.playerMicroformatRenderer;
      if (mf.liveBroadcastDetails) {
        if (!isExplicitOffline && mf.liveBroadcastDetails.isLiveNow !== false && !mf.liveBroadcastDetails.actualEndTime) {
          isLive = true;
        }
        const candidateTime = mf.liveBroadcastDetails.actualStartTime || mf.liveBroadcastDetails.startTimestamp;
        if (candidateTime) {
          let parseable = String(candidateTime).trim();
          if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(parseable)) {
            parseable = parseable.replace(' ', 'T') + 'Z';
          }
          const parsedTime = Date.parse(parseable);
          if (!isNaN(parsedTime) && parsedTime > 0 && parsedTime <= Date.now() + 60000) {
            startTime = parsedTime;
            isExact = true;
          }
        }
      }
    }

    // Extract concurrent viewers from html (ONLY if isLive)
    if (isLive) {
      // 1. Strict concurrent viewers from playerJson microformat (never cumulative videoDetails.viewCount)
      if (playerJson) {
        const mf = playerJson.microformat?.playerMicroformatRenderer;
        const liveDetails = mf?.liveBroadcastDetails;
        const candidateViewers = liveDetails?.concurrentViewers || liveDetails?.viewerCount || null;
        if (candidateViewers) {
          const parsedV = parseInt(candidateViewers, 10);
          if (!isNaN(parsedV) && parsedV > 0) viewers = parsedV;
        }
      }

      // 2. Live concurrent viewers from ytInitialData videoViewCountRenderer (only when live / watching now)
      if (!viewers && vvr && (vvr.isLive === true || /watching|waiting/i.test(vvrText))) {
        const vText = vvr.originalViewCount || vvr.extraShortViewCount?.simpleText || vvr.viewCount?.simpleText || vvr.viewCount?.runs?.map(r => r.text).join('') || '';
        const parsedV = parseViewerCountString(String(vText));
        if (parsedV > 0) viewers = parsedV;
      }

      // 3. Direct regex for "concurrentViewers" or "originalViewCount" in html
      if (!viewers && !isEndedByPrimary) {
        const directMatch = html.match(/"concurrentViewers"\s*:\s*"?(\d+)"?/i) ||
                            (!vvr ? html.match(/"originalViewCount"\s*:\s*"?(\d+)"?/i) : null);
        if (directMatch && directMatch[1]) {
          const parsedV = parseInt(directMatch[1], 10);
          if (!isNaN(parsedV) && parsedV > 0) viewers = parsedV;
        }
      }

      // 4. Try "viewCountText" / "shortViewCountText" in html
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

    // Fallback for startTime if not found: prioritize actualStartTime and startTimestamp first
    if (!startTime) {
       const priorityRegexes = [
         /"actualStartTime"\s*:\s*"([^"]+)"/gi,
         /"startTimestamp"\s*:\s*"([^"]+)"/gi,
         /"startDate"\s*:\s*"([^"]+)"/gi,
         /itemprop="startDate"\s+content="([^"]+)"/gi
       ];
       for (const rgx of priorityRegexes) {
         if (startTime) break;
         const matches = [...html.matchAll(rgx)];
         for (const m of matches) {
           const str = m[1];
           if (/^[0-9]{10,13}$/.test(str)) {
             const rawNum = parseInt(str, 10);
             startTime = rawNum < 10000000000 ? rawNum * 1000 : rawNum;
             isExact = true;
             break;
           }
           let parseable = str.trim();
           if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(parseable)) {
             parseable = parseable.replace(' ', 'T') + 'Z';
           }
           const parsed = Date.parse(parseable);
           if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 60000) {
             startTime = parsed;
             isExact = true;
             break;
           }
         }
       }
    }

    // Fallback for startTime via relative dateText ("Started streaming 58 minutes ago") when playerJson is bot-gated
    if (!startTime && isLive && primaryInfo?.dateText) {
      const dtStr = (primaryInfo.dateText.simpleText || primaryInfo.dateText.runs?.map(r => r.text).join('') || '').replace(/[\u00A0\u202F]/g, ' ').trim();
      const relMatch = dtStr.match(/(?:started\s+streaming|streamed\s+live|started)\s+(?:(\d+(?:[.,]\d+)?)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)\s+ago|just\s+now|moments?\s+ago)/i);
      if (relMatch) {
        if (/just\s+now|moments?\s+ago/i.test(relMatch[0])) {
          startTime = Date.now();
          isExact = false;
        } else {
          const num = parseFloat((relMatch[1] || '0').replace(/,/g, ''));
          const unit = (relMatch[2] || '').toLowerCase();
          let multMs = 0;
          if (unit.startsWith('sec')) multMs = 1000;
          else if (unit.startsWith('min')) multMs = 60 * 1000;
          else if (unit.startsWith('h')) multMs = 3600 * 1000;
          else if (unit.startsWith('d')) multMs = 86400 * 1000;
          if (!isNaN(num) && multMs > 0) {
            startTime = Math.max(1000, Date.now() - Math.round(num * multMs));
            isExact = false;
          }
        }
      }
    }

    // Check aspect ratio for Shorts strictly from THIS video's canonical URL or playerJson (never scan sidebar recommendations)
    isShorts = /<link\s+rel="canonical"\s+href="[^"]*\/shorts\//i.test(html);
    let isExactOrientation = isShorts;
    if (playerJson) {
      if (playerJson.microformat?.playerMicroformatRenderer?.isShortsEligible !== undefined) {
        isExactOrientation = true;
      }
      if (playerJson.microformat?.playerMicroformatRenderer?.isShortsEligible) {
        isShorts = true;
      }
      if (playerJson.streamingData) {
        const formats = playerJson.streamingData.adaptiveFormats || playerJson.streamingData.formats || [];
        if (formats.length > 0) isExactOrientation = true;
        if (!isShorts) {
          for (const format of formats) {
            if (format && format.width && format.height && format.height > format.width) {
              isShorts = true;
              break;
            }
          }
        }
      }
    }

    // Parse likes from ytInitialData
    if (primaryInfo?.videoActions?.menuRenderer?.topLevelButtons) {
      try {
        const actions = primaryInfo.videoActions.menuRenderer.topLevelButtons;
        const likeBtn = actions.find(a => a.segmentedLikeDislikeButtonViewModel)?.segmentedLikeDislikeButtonViewModel?.likeButtonViewModel?.likeButtonViewModel?.toggleButtonViewModel?.toggleButtonViewModel?.defaultButtonViewModel?.buttonViewModel;
        const accText = likeBtn?.accessibilityText || '';
        const accMatch = typeof accText === 'string' && accText.match(/along\s+with\s+([0-9.,\s\u00A0KMBkmb]+)\s+other/i);
        if (accMatch && accMatch[1]) {
          likes = parseViewerCountString(accMatch[1]) || 0;
        }
        if (!likes && likeBtn?.title) {
          likes = parseViewerCountString(String(likeBtn.title)) || 0;
        }
      } catch (e) {}
    }

    // Fallback for likes if not found
    if (!likes) {
      const accRaw = html.match(/"accessibilityText"\s*:\s*"like\s+this\s+video\s+along\s+with\s+([0-9.,\s\u00A0KMBkmb]+)\s+other/i);
      if (accRaw && accRaw[1]) {
        likes = parseViewerCountString(accRaw[1]) || 0;
      }
    }
    if (!likes) {
      const countMatch = html.match(/"likeCount"\s*:\s*"([0-9.,KMBkmb]+)"/i) || html.match(/"likeCount"\s*:\s*([0-9]+)/i);
      if (countMatch && countMatch[1]) {
        likes = parseViewerCountString(String(countMatch[1])) || 0;
      } else {
        const labelMatch = html.match(/"label"\s*:\s*"([0-9.,\s\u00A0KMBkmb]+)\s+likes?"/i) || 
                           html.match(/"accessibilityData"\s*:\s*\{"label"\s*:\s*"([0-9.,\s\u00A0KMBkmb]+)\s+likes?"\}/i);
        if (labelMatch && labelMatch[1]) {
          likes = parseViewerCountString(labelMatch[1]) || 0;
        }
      }
    }

    return { isLive, isShorts, isExactOrientation, viewers, likes, startTime, isExact };
  }

  parseViewersFromHtml(html) {
    const meta = this.parseMetadataFromHtml(html);
    return meta ? meta.viewers : null;
  }

  parseLikesFromHtml(html) {
    const meta = this.parseMetadataFromHtml(html);
    return meta ? meta.likes : null;
  }

  parseStartTimestamp(html) {
    const meta = this.parseMetadataFromHtml(html);
    return meta ? meta.startTime : null;
  }

  extractLiveVideoId(html, expectedChannelOrHandle = null) {
    if (!html) return null;
    
    // Explicit offline / ended markers
    const isExplicitOffline = 
      html.includes('"status":"LIVE_STREAM_OFFLINE"') ||
      html.includes('"reason":"This live stream has ended."') ||
      html.includes('This live stream has ended') ||
      html.includes('liveChatReplayRenderer') ||
      html.includes('"liveChatReplayContinuationData"');

    if (isExplicitOffline) {
      return null;
    }

    const cleanExpected = expectedChannelOrHandle ? String(expectedChannelOrHandle).replace(/^@+/, '').trim() : '';
    const expectedUcId = /^uc[a-zA-Z0-9_-]{22}$/i.test(cleanExpected) ? cleanExpected.toLowerCase() : null;

    // 1. Primary: Parse ytInitialPlayerResponse JSON directly (exact watch page when /live redirects to active broadcast)
    try {
      const playerMatch = html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                          html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});/);
      if (playerMatch && playerMatch[1]) {
        const playerJson = JSON.parse(playerMatch[1]);
        const vd = playerJson?.videoDetails;
        const liveDetails = playerJson?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
        const playStatus = playerJson?.playabilityStatus?.status;

        if (vd?.videoId && playStatus !== 'LIVE_STREAM_OFFLINE') {
          const isActuallyLive = Boolean(
            (vd.isLive === true || liveDetails?.isLiveNow === true || (playStatus === 'LOGIN_REQUIRED' && html.includes('liveChatRenderer'))) &&
            liveDetails?.isLiveNow !== false &&
            !liveDetails?.actualEndTime
          );
          if (isActuallyLive) {
            if (expectedUcId && vd.channelId && vd.channelId.toLowerCase() !== expectedUcId) {
              console.warn(`YouTube client: rejected mismatched live stream channelId (expected ${expectedUcId}, got ${vd.channelId})`);
              return null;
            }
            return vd.videoId;
          }
          // Watch page is explicitly NOT live (ended VOD / upcoming) — do not fall through to sidebar videos!
          return null;
        }
      }
    } catch (e) {}

    // 2. Secondary: If YouTube rendered the channel page (Live tab grid), inspect ONLY the channel's own Live tab items
    try {
      const dataMatch = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*(?:var\s+meta|<\/script>)/s) ||
                        html.match(/ytInitialData\s*=\s*(\{.*?\});/);
      if (dataMatch && dataMatch[1]) {
        const ytData = JSON.parse(dataMatch[1]);
        const tabs = ytData?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
        const liveTab = tabs.find(t => t.tabRenderer?.title?.toLowerCase() === 'live' || t.tabRenderer?.selected);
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
            const isLiveBadge = video.thumbnailOverlays?.some(o => o.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE') ||
                                video.badges?.some(b => b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW');
            if (isLiveBadge) return video.videoId;
          }
        }
      }
    } catch (e) {}

    // 3. Final fallback ONLY if canonical URL is a watch page AND explicitly confirmed live via liveStreamabilityRenderer
    if (/"isLive"\s*:\s*true/i.test(html) || /"isLiveNow"\s*:\s*true/i.test(html)) {
      const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="[^"]*(?:watch\?v=|\/shorts\/)([a-zA-Z0-9_-]{11})"/i);
      if (canonicalMatch && canonicalMatch[1]) {
        return canonicalMatch[1];
      }
      const liveStreamMatch = html.match(/"liveStreamabilityRenderer"\s*:\s*\{\s*"videoId"\s*:\s*"([a-zA-Z0-9_-]{11})"/i);
      if (liveStreamMatch && liveStreamMatch[1]) {
        return liveStreamMatch[1];
      }
    }
    
    return null;
  }

  setupOfflinePoll(channelName, chatMode = 'live') {
    const trimmedName = channelName.trim();
    const pollKey = trimmedName.toLowerCase().replace(/^@+/, '').trim();
    
    const existing = this.activePolls.get(pollKey);
    if (existing) {
      if (existing.timeoutId) clearTimeout(existing.timeoutId);
      if (existing.intervalId) clearInterval(existing.intervalId);
      if (existing.viewerIntervalId) clearInterval(existing.viewerIntervalId);
    }

    const pollInstance = {
      isOffline: true,
      timeoutId: null,
      intervalId: null,
      viewerIntervalId: null,
      seenIds: new Set(),
      trimmedName: trimmedName,
      chatMode
    };
    
    this.activePolls.set(pollKey, pollInstance);
    
    const checkLive = async () => {
      try {
        console.log(`YouTube client: polling offline channel status for ${pollKey}`);
        const liveUrl = this.getLiveUrl(trimmedName);
        const html = await this.fetchWithProxyFallback(liveUrl);
        
        let videoId = this.extractLiveVideoId(html, trimmedName);
        if (!videoId && liveUrl.endsWith('/live')) {
          try {
            const streamsHtml = await this.fetchWithProxyFallback(liveUrl.replace(/\/live$/, '/streams'));
            videoId = this.extractLiveVideoId(streamsHtml, trimmedName);
          } catch (e) {}
        }
        if (videoId) {
          console.log(`YouTube client: channel ${pollKey} went live! Re-joining...`);
          if (pollInstance.viewerIntervalId) clearInterval(pollInstance.viewerIntervalId);
          this.activePolls.delete(pollKey);
          this.join(trimmedName, chatMode);
        }
      } catch (err) {
        console.warn(`YouTube client: offline poll failed for ${pollKey}:`, err.message);
      }
    };
    
    pollInstance.viewerIntervalId = setInterval(checkLive, 30000);
  }

  extractInnertubeParams(html, chatMode = 'live') {
    if (!html) return {};
    let apiKey = null;
    const keyMatchers = [
      /"INNERTUBE_API_KEY":"([^"]+)"/,
      /"innertubeApiKey":"([^"]+)"/,
      /ytcfg\.set\s*\(\s*\{\s*"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/
    ];
    for (const regex of keyMatchers) {
      const match = html.match(regex);
      if (match && match[1]) {
        apiKey = match[1];
        break;
      }
    }

    let clientVersion = '2.20250201.01.00';
    const versionMatchers = [
      /"INNERTUBE_CONTEXT_CLIENT_VERSION"\s*:\s*"([^"]+)"/,
      /"clientVersion"\s*:\s*"([^"]+)"/,
      /"CLIENT_VERSION"\s*:\s*"([^"]+)"/
    ];
    for (const regex of versionMatchers) {
      const match = html.match(regex);
      if (match && match[1]) {
        clientVersion = match[1];
        break;
      }
    }

    let liveContinuation = null;
    let topContinuation = null;
    let genericContinuation = null;

    const normalizeToken = (tok) => {
      if (!tok || typeof tok !== 'string') return null;
      let clean = tok.trim();
      if (clean.includes('%')) {
        try { clean = decodeURIComponent(clean); } catch (e) {}
      }
      return clean;
    };

    const isValidContinuationToken = (tok) => {
      if (!tok || typeof tok !== 'string') return false;
      const clean = normalizeToken(tok);
      if (!clean || clean.length < 40 || clean.includes(' ') || clean.includes('"') || clean.includes('<') || clean.includes('>') || clean.includes('\\')) return false;
      return true;
    };

    // 1. Precise extraction via sortFilterSubMenuRenderer (YouTube view selector)
    const subMenuIdx = html.lastIndexOf('"sortFilterSubMenuRenderer"');
    if (subMenuIdx !== -1) {
      const chunk = html.substring(subMenuIdx, subMenuIdx + 3000);
      const startIdx = chunk.indexOf('"subMenuItems"');
      if (startIdx !== -1) {
        const arrStart = chunk.indexOf('[', startIdx);
        if (arrStart !== -1) {
          let depth = 0;
          let endIdx = -1;
          for (let i = arrStart; i < chunk.length; i++) {
            if (chunk[i] === '[') depth++;
            else if (chunk[i] === ']') {
              depth--;
              if (depth === 0) { endIdx = i + 1; break; }
            }
          }
          if (endIdx !== -1) {
            try {
              const jsonStr = chunk.substring(arrStart, endIdx);
              const items = JSON.parse(jsonStr);
              if (Array.isArray(items)) {
                for (const it of items) {
                  const title = String(it.title || '').toLowerCase();
                  const subtitle = String(it.subtitle || '').toLowerCase();
                  const rawToken = it.continuation?.reloadContinuationData?.continuation ||
                                   it.continuation?.timedContinuationData?.continuation;
                  if (isValidContinuationToken(rawToken)) {
                    const token = normalizeToken(rawToken);
                    if (title.includes('live chat') || subtitle.includes('all messages')) {
                      liveContinuation = token;
                    } else if (title.includes('top chat') || subtitle.includes('potential spam')) {
                      topContinuation = token;
                    }
                  }
                }
              }
            } catch (e) {
              console.warn("YouTube client: error parsing sortFilterSubMenuRenderer items JSON:", e.message);
            }
          }
        }
      }
    }

    // 2. Regex fallbacks for Live Chat continuation token
    if (!liveContinuation) {
      const liveRegexes = [
        /"title"\s*:\s*"Live chat"[\s\S]{1,600}?"continuation"\s*:\s*"([^"]+)"/i,
        /"continuation"\s*:\s*"([^"]+)"[\s\S]{1,600}?"title"\s*:\s*"Live chat"/i,
        /"subtitle"\s*:\s*"All messages are visible"[\s\S]{1,600}?"continuation"\s*:\s*"([^"]+)"/i,
        /"continuation"\s*:\s*"([^"]+)"[\s\S]{1,600}?"subtitle"\s*:\s*"All messages are visible"/i
      ];
      for (const reg of liveRegexes) {
        const m = html.match(reg);
        if (m && isValidContinuationToken(m[1])) {
          liveContinuation = normalizeToken(m[1]);
          break;
        }
      }
    }

    // 3. Regex fallbacks for Top Chat continuation token
    if (!topContinuation) {
      const topRegexes = [
        /"title"\s*:\s*"Top chat"[\s\S]{1,600}?"continuation"\s*:\s*"([^"]+)"/i,
        /"continuation"\s*:\s*"([^"]+)"[\s\S]{1,600}?"title"\s*:\s*"Top chat"/i
      ];
      for (const reg of topRegexes) {
        const m = html.match(reg);
        if (m && isValidContinuationToken(m[1])) {
          topContinuation = normalizeToken(m[1]);
          break;
        }
      }
    }

    // 4. Generic continuation matchers
    const contMatchers = [
      /"reloadContinuationData"\s*:\s*\{\s*"continuation"\s*:\s*"([^"]+)"/,
      /"timedContinuationData"\s*:\s*\{\s*"continuation"\s*:\s*"([^"]+)"/,
      /"continuationData":\s*\{\s*"continuation"\s*:\s*"([^"]+)"/,
      /"liveChatRenderer"[^}]*"continuation":"([^"]+)"/,
      /"continuation":"([^"]+)"/
    ];
    for (const regex of contMatchers) {
      const match = html.match(regex);
      if (match && isValidContinuationToken(match[1])) {
        genericContinuation = normalizeToken(match[1]);
        break;
      }
    }

    const continuationToken = (chatMode === 'live' && liveContinuation)
      ? liveContinuation
      : (chatMode === 'top' && topContinuation)
        ? topContinuation
        : (liveContinuation || topContinuation || genericContinuation);

    if (continuationToken) {
      const resolvedMode = (continuationToken === liveContinuation) ? 'Live chat (All messages)' : 'Top chat';
      console.log(`YouTube client: resolved ${resolvedMode} token (requested mode: ${chatMode})`);
    }

    let liveChatId = null;
    const lcMatch = html.match(/"activeLiveChatId"\s*:\s*"([^"]+)"/) || html.match(/"liveChatId"\s*:\s*"([^"]+)"/);
    if (lcMatch && lcMatch[1]) {
      liveChatId = lcMatch[1];
    }

    return { apiKey, clientVersion, continuationToken, liveChatId };
  }

  extractChannelNameFromHtml(html) {
    if (!html) return null;
    
    // 1. Try ownerChannelName / channelTitle
    const ownerChannelMatch = html.match(/"ownerChannelName"\s*:\s*"([^"]+)"/i) ||
                              html.match(/"channelTitle"\s*:\s*"([^"]+)"/i);
    if (ownerChannelMatch && ownerChannelMatch[1] && ownerChannelMatch[1].trim()) {
      return ownerChannelMatch[1].trim();
    }

    // 2. Try author field
    const authorMatch = html.match(/"author"\s*:\s*"([^"]+)"/);
    if (authorMatch && authorMatch[1] && authorMatch[1].trim() && !authorMatch[1].toLowerCase().includes('youtube')) {
      return authorMatch[1].trim();
    }

    // 3. Try videoOwnerRenderer runs text
    const ownerRunMatch = html.match(/"videoOwnerRenderer"\s*:\s*\{[^}]*"title"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([^"]+)"/);
    if (ownerRunMatch && ownerRunMatch[1] && ownerRunMatch[1].trim()) {
      return ownerRunMatch[1].trim();
    }

    // 4. Try itemprop author link
    const itempropAuthorMatch = html.match(/<span\s+itemprop="author"[^>]*>\s*<link\s+itemprop="name"\s+content="([^"]+)"/i);
    if (itempropAuthorMatch && itempropAuthorMatch[1] && itempropAuthorMatch[1].trim()) {
      return itempropAuthorMatch[1].trim();
    }

    return null;
  }

  async join(channelName, chatMode = 'live') {
    const trimmedName = channelName.trim();
    if (!trimmedName) return;

    const pollKey = trimmedName.toLowerCase().replace(/^@+/, '').trim();
    let existingSeenIds = new Set();

    if (this.pendingJoins?.has(pollKey)) {
      const pending = this.pendingJoins.get(pollKey);
      if (pending && pending.chatMode === chatMode && !pending.aborted) {
        return;
      }
      if (pending) pending.aborted = true;
    }

    if (this.activePolls.has(pollKey)) {
      const active = this.activePolls.get(pollKey);
      
      // If we are already online and the requested chat mode matches the active chat mode, return early
      if (!active.isOffline && active.chatMode === chatMode) return;
      
      // If we need to switch mode, let's leave first, rejoin and reset seenIds
      if (active.chatMode !== chatMode && !active.isOffline) {
        console.log(`YouTube client: switching chat mode for ${pollKey} from ${active.chatMode} to ${chatMode}`);
        this.leave(trimmedName);
        existingSeenIds = new Set(); // Reset seenIds on chat mode switch to fetch fresh history
      } else if (active.seenIds) {
        existingSeenIds = active.seenIds;
      }
    }

    const joinToken = { chatMode, aborted: false };
    this.pendingJoins.set(pollKey, joinToken);

    this.onStatus(pollKey, 'connecting');

    try {
      let videoId = this.extractVideoId(trimmedName);
      let resolvedDisplayName = trimmedName.replace('@', '');
      let pageHtml = null;
      let isShorts = false;
      let isExactOrientation = false;
      let localStartTime = null;
      let isExactStartTime = false;
      let localViewers = null;
      let localLikes = null;

      if (!videoId) {
        const liveUrl = this.getLiveUrl(trimmedName);

        console.log(`YouTube client: resolving video ID: ${liveUrl}`);
        pageHtml = await this.fetchWithProxyFallback(liveUrl);

        // Extract channel ID and channel title directly from HTML (0ms)
        const canonicalMatch = pageHtml.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/([^"]+)"/) ||
                               pageHtml.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]+)/);
        const channelId = canonicalMatch ? canonicalMatch[1] : null;

        const extractedChannelName = this.extractChannelNameFromHtml(pageHtml);
        if (extractedChannelName) {
          resolvedDisplayName = extractedChannelName;
          YOUTUBE_NAME_CACHE.set(pollKey, extractedChannelName);
          if (channelId) YOUTUBE_NAME_CACHE.set(channelId, extractedChannelName);
        }

        videoId = this.extractLiveVideoId(pageHtml, trimmedName);
        let usedStreamsBrowseGrid = false;

        // Cloud IP fallback: if /live returned a bot-gated page, check /streams Live tab
        if (!videoId && liveUrl.endsWith('/live')) {
          try {
            const streamsUrl = liveUrl.replace(/\/live$/, '/streams');
            const streamsHtml = await this.fetchWithProxyFallback(streamsUrl);
            const streamVid = this.extractLiveVideoId(streamsHtml, trimmedName);
            if (streamVid) {
              videoId = streamVid;
              pageHtml = streamsHtml;
              usedStreamsBrowseGrid = true;
            }
          } catch (e) {}
        }

        if (!videoId) {
          console.log(`YouTube client: channel ${pollKey} is offline.`);
          if (channelId && !YOUTUBE_NAME_CACHE.has(channelId)) {
            this.resolveChannelName(channelId).then(resolved => {
              if (resolved) this.onNameResolved(pollKey, resolved);
            }).catch(() => {});
          }
          this.onStatus(pollKey, 'offline', { startTime: null, viewers: 0, likes: 0, displayName: resolvedDisplayName });
          this.setupOfflinePoll(trimmedName, chatMode);
          return;
        }

        // Only extract watch metadata if pageHtml is actually the target video's watch page (never parse random items from /streams grid)
        if (pageHtml && !usedStreamsBrowseGrid) {
          const meta = this.parseMetadataFromHtml(pageHtml);
          if (meta) {
            localStartTime = meta.startTime;
            isExactStartTime = !!meta.isExact;
            localViewers = meta.viewers;
            localLikes = meta.likes;
            if (meta.isShorts) isShorts = true;
            if (meta.isExactOrientation) isExactOrientation = true;
          }
        }

        // Async resolve channel display name in background without blocking connection
        if (channelId && !YOUTUBE_NAME_CACHE.has(channelId)) {
          this.resolveChannelName(channelId).then(resolved => {
            if (resolved) this.onNameResolved(pollKey, resolved);
          }).catch(() => {});
        }
      } else {
        // videoId is already known! Fetch the watch page HTML immediately to get exact concurrent viewers, likes, and tokens!
        try {
          const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
          pageHtml = await this.fetchWithProxyFallback(watchUrl);
          if (pageHtml) {
            const meta = this.parseMetadataFromHtml(pageHtml);
            if (meta) {
              if (meta.isLive === false) {
                console.log(`YouTube client: video ${videoId} is not a live stream or has ended.`);
                this.onStatus(pollKey, 'offline', { startTime: null, viewers: 0, likes: 0, displayName: resolvedDisplayName });
                this.setupOfflinePoll(trimmedName, chatMode);
                return;
              }
              if (meta.startTime) {
                localStartTime = meta.startTime;
                isExactStartTime = !!meta.isExact;
              }
              if (meta.viewers !== null && meta.viewers !== undefined) localViewers = meta.viewers;
              if (meta.likes !== null && meta.likes !== undefined) localLikes = meta.likes;
              if (meta.isShorts) isShorts = true;
              if (meta.isExactOrientation) isExactOrientation = true;
            }
            const extractedChannelName = this.extractChannelNameFromHtml(pageHtml);
            if (extractedChannelName) {
              resolvedDisplayName = extractedChannelName;
              YOUTUBE_NAME_CACHE.set(pollKey, extractedChannelName);
            }
          }
        } catch (e) {
          console.warn("YouTube client: error fetching watch page for videoId:", e.message);
        }
      }

      if (!videoId) {
        throw new Error('Could not find active live stream video ID. Channel might be offline.');
      }

      console.log(`YouTube client: resolved video ID: ${videoId}`);

      // Extract Innertube API parameters directly from pageHtml if present
      let { apiKey, clientVersion, continuationToken, liveChatId } = this.extractInnertubeParams(pageHtml, chatMode);

      // ALWAYS fetch the dedicated live chat page for valid get_live_chat continuation tokens
      if (videoId) {
        try {
          const chatPageUrl = `https://www.youtube.com/live_chat?v=${videoId}`;
          console.log(`YouTube client: fetching live chat page for tokens: ${chatPageUrl}`);
          const chatHtml = await this.fetchWithProxyFallback(chatPageUrl);
          if (chatHtml) {
            if (chatHtml.includes('liveChatReplayRenderer') || chatHtml.includes('"liveChatReplayContinuationData"') || chatHtml.includes('"isLiveNow":false')) {
              console.log(`YouTube client: video ${videoId} is a replay chat (stream ended).`);
              this.onStatus(pollKey, 'offline', { startTime: null, viewers: 0, likes: 0, displayName: resolvedDisplayName });
              this.setupOfflinePoll(trimmedName, chatMode);
              return;
            }

            const chatParams = this.extractInnertubeParams(chatHtml, chatMode);
            if (chatParams.apiKey) apiKey = chatParams.apiKey;
            if (chatParams.continuationToken) continuationToken = chatParams.continuationToken;
            if (chatParams.clientVersion) clientVersion = chatParams.clientVersion;
            if (chatParams.liveChatId) liveChatId = chatParams.liveChatId;

            // Also extract metadata/startTime/viewers/likes from chatHtml if not resolved yet
            const chatMeta = this.parseMetadataFromHtml(chatHtml);
            if (chatMeta) {
              if (chatMeta.startTime && !localStartTime) {
                localStartTime = chatMeta.startTime;
                isExactStartTime = !!chatMeta.isExact;
              }
              if (chatMeta.viewers !== null && chatMeta.viewers !== undefined && (!localViewers || localViewers === 0) && chatMeta.viewers > 0) {
                localViewers = chatMeta.viewers;
              }
              if (chatMeta.likes !== null && chatMeta.likes !== undefined && (!localLikes || localLikes === 0) && chatMeta.likes > 0) {
                localLikes = chatMeta.likes;
              }
            }
          }
        } catch (e) {
          console.warn("YouTube client: live_chat fetch error:", e.message);
        }
      }

      if (!apiKey) {
        apiKey = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
      }

      // Resolve exact live stream start time, orientation, and metrics via Live-Info / InnerTube API
      if ((!localStartTime || !isExactStartTime || !isExactOrientation || !localViewers || localViewers === 0 || !localLikes || localLikes === 0) && videoId) {
        try {
          const pMeta = await this.fetchPlayerMetadata(videoId, apiKey);
          if (pMeta) {
            if (pMeta.startTime && (!localStartTime || (!isExactStartTime && pMeta.isExact))) {
              localStartTime = pMeta.startTime;
              isExactStartTime = !!pMeta.isExact;
            }
            if (pMeta.isExactOrientation) {
              isShorts = !!pMeta.isShorts;
              isExactOrientation = true;
            } else if (pMeta.isShorts) {
              isShorts = true;
            }
            if (pMeta.viewers !== null && pMeta.viewers !== undefined && (!localViewers || localViewers === 0) && pMeta.viewers > 0) localViewers = pMeta.viewers;
            if (pMeta.likes !== null && pMeta.likes !== undefined && (!localLikes || localLikes === 0) && pMeta.likes > 0) localLikes = pMeta.likes;
          }
        } catch (e) {
          console.warn("YouTube client: fetchPlayerMetadata error:", e.message);
        }
      }

      console.log(`YouTube client: connected to stream ${videoId} with clientVersion: ${clientVersion}, startTime: ${localStartTime ? new Date(localStartTime).toISOString() : 'null'}`);

      const currentViewers = localViewers !== null ? localViewers : null;
      const currentLikes = localLikes !== null ? localLikes : null;

      // Store poll instance with seen-ID dedup set and adaptive polling
      const pollInstance = {
        videoId,
        liveChatId,
        apiKey,
        continuationToken,
        clientVersion: clientVersion || '2.20250201.01.00',
        timeoutId: null,
        viewerIntervalId: null,
        seenIds: existingSeenIds,
        startTimestamp: localStartTime || null,
        isExactStartTime,
        isShorts,
        isExactOrientation,
        displayName: resolvedDisplayName,
        trimmedName: trimmedName,
        chatMode,
        viewers: currentViewers,
        likes: currentLikes,
        isPolling: false,
        abortController: null,
        pollStartedAt: 0,
        lastSuccessfulPollAt: Date.now(),
        lastMetaRefreshAt: Date.now(),
        emptyTokenCount: 0,
        offlineChecks: 0,
        nextPollDelay: 3000,
        schedulePoll: null,
        refreshMetaNow: null,
        rankSlots: { 1: null, 2: null, 3: null },
        contributorDonationMap: new Map(),
        recentGiftPurchases: new Map(),
        recordDonation(userKey, amount) {
          if (!userKey || isNaN(amount) || amount <= 0) return;
          const k = String(userKey).toLowerCase().trim();
          this.contributorDonationMap.set(k, (this.contributorDonationMap.get(k) || 0) + amount);
        },
        recordExplicitRank(keys = [], rank) {
          if (!rank || rank < 1 || rank > 3) return;
          const keyArr = (Array.isArray(keys) ? keys : [keys]).filter(Boolean).map(k => String(k).toLowerCase().trim());
          if (keyArr.length === 0) return;
          
          // Clear any existing slot held by this user
          for (let r = 1; r <= 3; r++) {
            if (this.rankSlots[r] && keyArr.some(k => this.rankSlots[r].keys.includes(k))) {
              this.rankSlots[r] = null;
            }
          }
          // Assign slot to this user (displacing previous holder)
          this.rankSlots[rank] = { primaryKey: keyArr[0], keys: keyArr };
        },
        getRankForUser(keys = []) {
          const keyArr = (Array.isArray(keys) ? keys : [keys]).filter(Boolean).map(k => String(k).toLowerCase().trim());
          // 1. Check active explicit rank slots
          for (let r = 1; r <= 3; r++) {
            if (this.rankSlots[r] && keyArr.some(k => this.rankSlots[r].keys.includes(k))) {
              return r;
            }
          }
          // 2. Check stream donations
          if (this.contributorDonationMap.size > 0) {
            const sorted = Array.from(this.contributorDonationMap.entries()).sort((a, b) => b[1] - a[1]);
            for (let i = 0; i < Math.min(3, sorted.length); i++) {
              const [contributorKey] = sorted[i];
              for (const k of keyArr) {
                if (k === contributorKey) {
                  return i + 1;
                }
              }
            }
          }
          return null;
        }
      };

      if (joinToken.aborted) {
        return;
      }
      this.activePolls.set(pollKey, pollInstance);
      this.onStatus(pollKey, 'connected', { 
        startTime: pollInstance.startTimestamp,
        isExact: !!pollInstance.isExactStartTime,
        viewers: pollInstance.viewers,
        likes: pollInstance.likes,
        isShorts,
        isExactShorts: !!pollInstance.isExactOrientation,
        videoId: pollInstance.videoId,
        displayName: resolvedDisplayName
      });

      // If start timestamp or orientation is missing/approximate (e.g. cloud IP LOGIN_REQUIRED), resolve via off-screen player
      if ((!pollInstance.startTimestamp || !pollInstance.isExactStartTime || !pollInstance.isExactOrientation) && videoId) {
        this.resolveLiveMetaViaIFrame(videoId).then(iMeta => {
          if (!iMeta || !this.activePolls.has(pollKey)) return;
          let changed = false;

          if (iMeta.startTime && (!pollInstance.startTimestamp || !pollInstance.isExactStartTime)) {
            const approxAgeMs = pollInstance.startTimestamp ? (Date.now() - pollInstance.startTimestamp) : 0;
            const exactAgeMs = Date.now() - iMeta.startTime;
            // Guard against transient embed pre-roll ads reporting <2m elapsed on a >2h stream
            if (!(approxAgeMs > 2 * 3600 * 1000 && exactAgeMs < 120000)) {
              pollInstance.startTimestamp = iMeta.startTime;
              pollInstance.isExactStartTime = true;
              changed = true;
              try {
                const stored = localStorage.getItem('multichat_stream_start_times_v2') || '{}';
                const next = { ...JSON.parse(stored), [pollInstance.videoId]: iMeta.startTime };
                localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next));
              } catch (e) {}
            }
          }

          if (iMeta.isShorts !== null && iMeta.isShorts !== undefined && (!pollInstance.isExactOrientation || pollInstance.isShorts !== !!iMeta.isShorts)) {
            pollInstance.isShorts = !!iMeta.isShorts;
            pollInstance.isExactOrientation = true;
            changed = true;
          } else if (iMeta.isExactOrientation && !pollInstance.isExactOrientation) {
            pollInstance.isExactOrientation = true;
            changed = true;
          }

          if (changed) {
            this.onStatus(pollKey, 'connected', {
              startTime: pollInstance.startTimestamp,
              isExact: !!pollInstance.isExactStartTime,
              viewers: pollInstance.viewers,
              likes: pollInstance.likes,
              isShorts: pollInstance.isShorts,
              isExactShorts: !!pollInstance.isExactOrientation,
              videoId: pollInstance.videoId,
              displayName: resolvedDisplayName
            });
          }
        }).catch(() => {});
      }

      this.ensureLifecycleListeners();

      // Adaptive polling loop
      let consecutiveErrors = 0;
      let isPollActive = false;

      const scheduleNextPoll = (delay = 3000) => {
        if (!this.activePolls.has(pollKey)) return;
        if (pollInstance.timeoutId) clearTimeout(pollInstance.timeoutId);
        pollInstance.timeoutId = setTimeout(async () => {
          if (!this.activePolls.has(pollKey)) return;
          if (isPollActive) {
            if (Date.now() - (pollInstance.pollStartedAt || 0) > 15000) {
              try { pollInstance.abortController?.abort(); } catch (e) {}
              pollInstance.abortController = null;
              pollInstance.isPolling = false;
              isPollActive = false;
            } else {
              return;
            }
          }
          isPollActive = true;
          try {
            await this.pollChat(pollKey);
            consecutiveErrors = 0;
          } catch (err) {
            consecutiveErrors++;
            console.warn(`YouTube client: poll error for ${pollKey} (fail #${consecutiveErrors}):`, err.message);
          } finally {
            isPollActive = false;
          }
          if (!this.activePolls.has(pollKey)) return;
          const nextDelay = pollInstance.nextPollDelay || 3000;
          pollInstance.nextPollDelay = 3000;
          scheduleNextPoll(nextDelay);
        }, delay);
      };
      pollInstance.schedulePoll = scheduleNextPoll;

      // Immediate first poll if chat continuation token is available, or schedule poll shortly to acquire/retry
      if (continuationToken) {
        scheduleNextPoll(0);
      } else {
        scheduleNextPoll(1500);
      }

      // Periodic viewer and like count update for YouTube
      const refreshMetadata = async () => {
        pollInstance.lastMetaRefreshAt = Date.now();
        try {
          if (pollInstance.videoId) {
            // OPTIMIZED PATH: If we already have the videoId, DO NOT fetch the full HTML page.
            // Just hit the lightweight InnerTube JSON API.
            const pMeta = await this.fetchPlayerMetadata(pollInstance.videoId, pollInstance.apiKey, true);
            if (pMeta) {
              // Require 2 consecutive offline checks so transient YouTube/mobile blips don't kill chat
              if (pMeta.isLive === false) {
                pollInstance.offlineChecks = (pollInstance.offlineChecks || 0) + 1;
                if (pollInstance.offlineChecks >= 2) {
                  console.log(`YouTube client: channel ${pollKey} went offline (detected via InnerTube API).`);
                  this.onStatus(pollKey, 'offline', { startTime: null, viewers: 0, likes: 0, displayName: pollInstance.displayName });
                  this.leave(trimmedName, { emitDisconnected: false });
                  this.setupOfflinePoll(trimmedName, pollInstance.chatMode);
                }
                return;
              }
              pollInstance.offlineChecks = 0;

              if (pMeta.startTime && (!pollInstance.startTimestamp || (!pollInstance.isExactStartTime && pMeta.isExact))) {
                pollInstance.startTimestamp = pMeta.startTime;
                pollInstance.isExactStartTime = !!pMeta.isExact;
              }
              if (pMeta.isExactOrientation) {
                pollInstance.isShorts = !!pMeta.isShorts;
                pollInstance.isExactOrientation = true;
              } else if (pMeta.isShorts) {
                pollInstance.isShorts = true;
              }
              if (pMeta.viewers !== null && pMeta.viewers !== undefined && (pMeta.viewers > 0 || pollInstance.viewers === null || pollInstance.viewers === undefined)) pollInstance.viewers = pMeta.viewers;
              if (pMeta.likes !== null && pMeta.likes !== undefined && (pMeta.likes > 0 || !pollInstance.likes)) pollInstance.likes = pMeta.likes;

              this.onStatus(pollKey, 'connected', { 
                startTime: pollInstance.startTimestamp,
                isExact: pollInstance.isExactStartTime,
                viewers: pollInstance.viewers,
                likes: pollInstance.likes,
                isShorts: pollInstance.isShorts,
                isExactShorts: !!pollInstance.isExactOrientation,
                videoId: pollInstance.videoId,
                displayName: pollInstance.displayName || pollInstance.trimmedName.replace('@', '')
              });
            }
          } else {
            // UNOPTIMIZED PATH: Only happens if videoId is missing (very rare here)
            const liveUrl = this.getLiveUrl(trimmedName);
            const html = await this.fetchWithProxyFallback(liveUrl);
            if (html) {
              const currentVideoId = this.extractLiveVideoId(html, trimmedName);
              if (!currentVideoId) {
                pollInstance.offlineChecks = (pollInstance.offlineChecks || 0) + 1;
                if (pollInstance.offlineChecks >= 2) {
                  console.log(`YouTube client: channel ${pollKey} went offline during 30s poll.`);
                  this.onStatus(pollKey, 'offline', { startTime: null, viewers: 0, likes: 0, displayName: pollInstance.displayName });
                  this.leave(trimmedName, { emitDisconnected: false });
                  this.setupOfflinePoll(trimmedName, pollInstance.chatMode);
                }
                return;
              }
              pollInstance.offlineChecks = 0;

              const meta = this.parseMetadataFromHtml(html);
              if (meta) {
                if (meta.startTime) {
                  if (!pollInstance.startTimestamp || (meta.isExact && !pollInstance.isExactStartTime)) {
                    pollInstance.startTimestamp = meta.startTime;
                    if (meta.isExact) pollInstance.isExactStartTime = true;
                  }
                }
                if (meta.viewers !== null && meta.viewers !== undefined && meta.viewers >= 0) pollInstance.viewers = meta.viewers;
                if (meta.likes !== null && meta.likes !== undefined && meta.likes >= 0) pollInstance.likes = meta.likes;
                if (meta.isExactOrientation) {
                  pollInstance.isShorts = !!meta.isShorts;
                  pollInstance.isExactOrientation = true;
                } else if (meta.isShorts) {
                  pollInstance.isShorts = true;
                }
              }

              this.onStatus(pollKey, 'connected', { 
                startTime: pollInstance.startTimestamp,
                isExact: pollInstance.isExactStartTime,
                viewers: pollInstance.viewers,
                likes: pollInstance.likes,
                isShorts: pollInstance.isShorts,
                isExactShorts: !!pollInstance.isExactOrientation,
                videoId: pollInstance.videoId,
                displayName: pollInstance.displayName || pollInstance.trimmedName.replace('@', '')
              });
            }
          }
        } catch (e) {}
      };
      pollInstance.refreshMetaNow = refreshMetadata;
      pollInstance.viewerIntervalId = setInterval(refreshMetadata, 30000);

    } catch (err) {
      console.error(`Failed to join YouTube stream "${trimmedName}":`, err);
      this.onStatus(pollKey, 'disconnected');
    } finally {
      if (this.pendingJoins?.get(pollKey) === joinToken) {
        this.pendingJoins.delete(pollKey);
      }
    }
  }

  leave(channelName, { emitDisconnected = true } = {}) {
    const pollKey = (channelName || '').toLowerCase().replace(/^@+/, '').trim();
    if (this.pendingJoins?.has(pollKey)) {
      this.pendingJoins.get(pollKey).aborted = true;
      this.pendingJoins.delete(pollKey);
    }
    const poll = this.activePolls.get(pollKey);
    if (poll) {
      if (poll.timeoutId) clearTimeout(poll.timeoutId);
      if (poll.viewerIntervalId) clearInterval(poll.viewerIntervalId);
      try { poll.abortController?.abort(); } catch (e) {}
      this.activePolls.delete(pollKey);
      if (this.activePolls.size === 0) {
        this.removeLifecycleListeners();
      }
      if (emitDisconnected) {
        this.onStatus(pollKey, 'disconnected');
      }
      console.log(`Stopped polling YouTube channel: ${pollKey}`);
    }
  }

  disconnect() {
    this.removeLifecycleListeners();
    if (this.pendingJoins) {
      this.pendingJoins.forEach(p => { p.aborted = true; });
      this.pendingJoins.clear();
    }
    this.activePolls.forEach(poll => {
      if (poll.timeoutId) clearTimeout(poll.timeoutId);
      if (poll.viewerIntervalId) clearInterval(poll.viewerIntervalId);
      try { poll.abortController?.abort(); } catch (e) {}
    });
    this.activePolls.clear();
  }

  /** Fetches and applies a fresh live chat continuation token for an active poll. */
  async refreshContinuationToken(poll, channelName) {
    if (!poll?.videoId) return false;
    try {
      const chatPageUrl = `https://www.youtube.com/live_chat?v=${poll.videoId}`;
      const chatHtml = await this.fetchWithProxyFallback(chatPageUrl);
      if (chatHtml) {
        const chatParams = this.extractInnertubeParams(chatHtml, poll.chatMode);
        if (chatParams.continuationToken) {
          poll.continuationToken = chatParams.continuationToken;
          if (chatParams.apiKey) poll.apiKey = chatParams.apiKey;
          poll.retryCount = 0;
          poll.emptyTokenCount = 0;
          poll.nextPollDelay = 3000;
          return true;
        }
      }
    } catch (err) {
      console.warn(`YouTube client: failed to acquire token for ${channelName}:`, err.message);
    }
    return false;
  }

  async pollChat(channelName) {
    const pollKey = (channelName || '').toLowerCase().replace(/^@+/, '').trim();
    const poll = this.activePolls.get(pollKey) || this.activePolls.get(channelName);
    if (!poll || !poll.apiKey) return;
    if (poll.isPolling) {
      // Never allow a hung mobile socket to wedge polling indefinitely
      if (poll.pollStartedAt && (Date.now() - poll.pollStartedAt > 15000)) {
        try { poll.abortController?.abort(); } catch (e) {}
        poll.abortController = null;
        poll.isPolling = false;
      } else {
        return;
      }
    }
    poll.isPolling = true;
    poll.pollStartedAt = Date.now();

    // If continuation token is missing, attempt to acquire it from live chat page
    if (!poll.continuationToken && poll.videoId) {
      console.log(`YouTube client: acquiring continuation token for ${channelName}...`);
      await this.refreshContinuationToken(poll, channelName);
    }

    if (!poll.continuationToken) {
      poll.isPolling = false;
      return;
    }

    try {
      const endpoint = `https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${poll.apiKey}`;
      const payload = {
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: poll.clientVersion || '2.20260301.01.00'
          }
        },
        continuation: poll.continuationToken
      };

      // 1. Try dedicated query proxy (/api/youtube/proxy) with strict timeout
      let response;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      poll.abortController = controller;
      const fetchTimer = controller ? setTimeout(() => controller.abort(), 12000) : null;
      try {
        const queryEndpoint = `/api/youtube/proxy?url=${encodeURIComponent(endpoint)}`;
        response = await fetch(queryEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload),
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });
        if (!response.ok) {
          throw new Error(`Query proxy responded with status ${response.status}`);
        }
      } catch (err2) {
        poll.retryCount = (poll.retryCount || 0) + 1;
        poll.nextPollDelay = Math.min(10000, 3000 + poll.retryCount * 2000);
        if (poll.retryCount >= 2 && poll.videoId) {
          console.log(`YouTube client: refreshing live chat tokens for ${channelName} after poll errors...`);
          await this.refreshContinuationToken(poll, channelName);
        }
        return;
      } finally {
        if (fetchTimer) clearTimeout(fetchTimer);
        if (poll.abortController === controller) {
          poll.abortController = null;
        }
      }

      const data = await response.json();
      poll.retryCount = 0; // reset on success
      poll.nextPollDelay = 3000;
      poll.lastSuccessfulPollAt = Date.now();
      
      let nextToken = null;
      const contents = data.continuationContents;
      if (contents && contents.liveChatContinuation) {
        const liveChatCont = contents.liveChatContinuation;
        
        if (liveChatCont.continuations && liveChatCont.continuations[0]) {
          const contData = liveChatCont.continuations[0];
          if (contData.liveChatReplayContinuationData) {
            console.log(`YouTube client: stream ${channelName} has ended (switched to replay). Transitioning to offline.`);
            this.onStatus(channelName, 'offline');
            this.leave(channelName, { emitDisconnected: false });
            this.setupOfflinePoll(channelName, poll.chatMode);
            return;
          }
          nextToken = contData.timedContinuationData?.continuation ||
                      contData.invalidationContinuationData?.continuation ||
                      contData.reloadContinuationData?.continuation;
        }

        // Parse active Super Chat ticker items to record stream top donors
        if (liveChatCont.ticker?.liveChatTickerRenderer?.items && poll.recordDonation) {
          liveChatCont.ticker.liveChatTickerRenderer.items.forEach(tickerItem => {
            const tr = tickerItem.liveChatTickerPaidMessageItemRenderer ||
                       tickerItem.liveChatTickerPaidStickerItemRenderer ||
                       tickerItem.liveChatTickerSponsorItemRenderer;
            if (tr) {
              const userKey = tr.authorName?.simpleText || tr.authorExternalChannelId;
              const amtStr = tr.amount?.simpleText || tr.purchaseAmountText?.simpleText || '';
              const amt = parseFloat(String(amtStr).replace(/[^\d.]/g, ''));
              if (userKey && !isNaN(amt) && amt > 0) {
                poll.recordDonation(userKey, amt);
                if (tr.authorExternalChannelId) poll.recordDonation(tr.authorExternalChannelId, amt);
              }
            }
          });
        }

        // Parse YouTube Jewels / Vertical Gift entity mutations delivered via frameworkUpdates
        if (data.frameworkUpdates?.entityBatchUpdate?.mutations && Array.isArray(data.frameworkUpdates.entityBatchUpdate.mutations)) {
          this.parseFrameworkGiftMutations(channelName, data.frameworkUpdates.entityBatchUpdate.mutations, poll);
        }

        if (liveChatCont.actions) {
          liveChatCont.actions.forEach(action => {
            // 1. Process normal chat item or moderation item
            let item = action.addChatItemAction?.item ||
                       action.addLiveChatItemAction?.item ||
                       action.addLiveChatModerationMessageAction?.item ||
                       action.item ||
                       (action.liveChatModerationMessageRenderer ? action : null);

            // 2. Process ticker Super Chat / Super Sticker / Gift item for top donor recording only.
            // Never emit as a separate chat message to prevent duplicating addChatItemAction.
            if (action.addLiveChatTickerItemAction?.item) {
              const tickerItem = action.addLiveChatTickerItemAction.item;
              const tr = tickerItem.liveChatTickerPaidMessageItemRenderer ||
                         tickerItem.liveChatTickerPaidStickerItemRenderer ||
                         tickerItem.liveChatTickerSponsorItemRenderer ||
                         tickerItem.liveChatTickerPaidGiftItemRenderer;
              if (tr && poll.recordDonation) {
                const userKey = tr.authorName?.simpleText || tr.authorExternalChannelId;
                const amtStr = tr.amount?.simpleText || tr.purchaseAmountText?.simpleText || '';
                const amt = parseFloat(String(amtStr).replace(/[^\d.]/g, ''));
                if (userKey && !isNaN(amt) && amt > 0) {
                  poll.recordDonation(userKey, amt);
                  if (tr.authorExternalChannelId) poll.recordDonation(tr.authorExternalChannelId, amt);
                }
              }
              return;
            }

            // 3. Ignore live banner actions (these are temporary top-pinned banners like gift announcements or pinned messages, already delivered via addChatItemAction)
            if (action.addBannerRenderer) {
              return;
            }

            // 4. Process direct action panel or endpoint (never unpack membership/sponsorship announcements from panels)
            if (!item && action.showLiveChatActionPanelAction?.panelToShow?.liveChatActionPanelRenderer?.contents) {
              const panelContents = action.showLiveChatActionPanelAction.panelToShow.liveChatActionPanelRenderer.contents;
              const isMembershipOrGiftPanel = panelContents?.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer ||
                                              panelContents?.liveChatMembershipItemRenderer ||
                                              panelContents?.liveChatSponsorshipsItemRenderer ||
                                              panelContents?.liveChatPaidMessageRenderer;
              if (!isMembershipOrGiftPanel) {
                item = panelContents;
              }
            }
            if (!item && action.showLiveChatItemEndpoint?.renderer) {
              const epRenderer = action.showLiveChatItemEndpoint.renderer;
              const isMembershipOrGiftEp = epRenderer?.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer ||
                                           epRenderer?.liveChatMembershipItemRenderer ||
                                           epRenderer?.liveChatSponsorshipsItemRenderer;
              if (!isMembershipOrGiftEp) {
                item = epRenderer;
              }
            }

            // 5. Process direct jewel / gift action wrappers or action panels
            if (!item) {
              const actionKeys = Object.keys(action);
              const matchedKey = actionKeys.find(k => /jewel|gift|panel|paid|element/i.test(k));
              if (matchedKey) {
                item = action[matchedKey]?.item || action[matchedKey]?.contents || action[matchedKey]?.renderer || action[matchedKey];
              }
            }

            // 5b. Handle modern YouTube Elements Jewels Gift (elementRenderer) directly
            if (item && (item.elementRenderer || item.newElement)) {
              const handled = this.parseElementRendererGift(channelName, item.elementRenderer || item, poll);
              if (handled) return;
            }

            if (item) {
              const renderer = item.liveChatTextMessageRenderer || 
                              item.liveChatPaidMessageRenderer || 
                              item.liveChatMembershipItemRenderer ||
                              item.liveChatSponsorshipsItemRenderer ||
                              item.liveChatMemberItemRenderer ||
                              item.liveChatPaidStickerRenderer ||
                              item.liveChatGiftMembershipReceivedRenderer ||
                              item.liveChatMembershipGiftRedeemedRenderer ||
                              item.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer ||
                              item.liveChatSponsorshipsGiftRedemptionAnnouncementRenderer ||
                              item.liveChatPaidGiftRenderer ||
                              item.liveChatGiftRenderer ||
                              item.liveChatGiftPurchaseRenderer ||
                              item.liveChatJewelsGiftRenderer ||
                              item.liveChatPaidGiftItemRenderer ||
                              item.liveChatGiftItemRenderer ||
                              item.liveChatPaidVirtualItemRenderer ||
                              item.liveChatVirtualGiftRenderer ||
                              item.liveChatModerationMessageRenderer ||
                              item.liveChatViewerEngagementMessageRenderer ||
                              (Object.keys(item).find(k => /gift|jewel|virtualitem/i.test(k) && !/membership|sponsorship/i.test(k)) 
                                ? item[Object.keys(item).find(k => /gift|jewel|virtualitem/i.test(k) && !/membership|sponsorship/i.test(k))] 
                                : null) ||
                              (item.id ? item : null);
              const msgDedupId = (renderer && renderer.id) || 
                                 (item && item.id) || 
                                 renderer?.header?.liveChatSponsorshipsHeaderRenderer?.id ||
                                 (renderer?.timestampUsec && `${renderer.authorExternalChannelId || ''}_${renderer.timestampUsec}`);
              if (msgDedupId) {
                if (poll.seenIds.has(msgDedupId)) return;
                poll.seenIds.add(msgDedupId);
                // Cap seenIds to prevent memory leaks
                if (poll.seenIds.size > 500) {
                  const iter = poll.seenIds.values();
                  for (let i = 0; i < 200; i++) iter.next();
                  const remaining = new Set();
                  for (const val of iter) remaining.add(val);
                  poll.seenIds = remaining;
                }
              }
            }
            this.parseChatAction(channelName, action, item);

            // Handle YouTube message deletion actions and moderation announcements
            const markDeleted = action.markChatItemAsDeletedAction || action.mark_chat_item_as_deleted_action || (action.type === 'MarkChatItemAsDeletedAction' ? action : null);
            const removeDeleted = action.removeChatItemAction || action.remove_chat_item_action || (action.type === 'RemoveChatItemAction' ? action : null);
            const authorMarkDeleted = action.markChatItemsByAuthorAsDeletedAction || action.mark_chat_items_by_author_as_deleted_action || action.markChatItemByAuthorAsDeletedAction || action.mark_chat_item_by_author_as_deleted_action || (action.type === 'MarkChatItemsByAuthorAsDeletedAction' ? action : null);
            const authorRemoveDeleted = action.removeChatItemByAuthorAction || action.remove_chat_item_by_author_action || action.removeChatItemsByAuthorAction || action.remove_chat_items_by_author_action || (action.type === 'RemoveChatItemByAuthorAction' ? action : null);
            const replaceDeleted = action.replaceChatItemAction || action.replace_chat_item_action;
            const modRenderer = action.liveChatModerationMessageRenderer || 
                                action.addChatItemAction?.item?.liveChatModerationMessageRenderer || 
                                action.addLiveChatItemAction?.item?.liveChatModerationMessageRenderer || 
                                action.addLiveChatModerationMessageAction?.item?.liveChatModerationMessageRenderer || 
                                action.addLiveChatModerationMessageAction?.renderer?.liveChatModerationMessageRenderer || 
                                item?.liveChatModerationMessageRenderer;

            let deletedBy = null;
            let timeoutTarget = null;
            let timeoutMod = null;
            let timeoutDuration = null;

            const snippet = (modRenderer && (modRenderer.message || modRenderer.text)) ||
                            (markDeleted && (markDeleted.deletedStateMessageSnippet || markDeleted.deletedStateMessage || markDeleted.deleted_state_message || markDeleted.deleted_state_message_snippet)) || 
                            (authorMarkDeleted && (authorMarkDeleted.deletedStateMessageSnippet || authorMarkDeleted.deletedStateMessage || authorMarkDeleted.deleted_state_message || authorMarkDeleted.deleted_state_message_snippet)) ||
                            (removeDeleted && (removeDeleted.deletedStateMessageSnippet || removeDeleted.deletedStateMessage || removeDeleted.deleted_state_message || removeDeleted.deleted_state_message_snippet)) ||
                            (authorRemoveDeleted && (authorRemoveDeleted.deletedStateMessageSnippet || authorRemoveDeleted.deletedStateMessage || authorRemoveDeleted.deleted_state_message || authorRemoveDeleted.deleted_state_message_snippet)) ||
                            (replaceDeleted?.replacementItem && (replaceDeleted.replacementItem.deletedStateMessageSnippet || replaceDeleted.replacementItem.deletedStateMessage || replaceDeleted.replacementItem.deleted_state_message || replaceDeleted.replacementItem.deleted_state_message_snippet));
            
            let rawSnippetText = '';
            if (typeof snippet === 'string') {
              rawSnippetText = snippet.trim();
            } else if (typeof snippet?.text === 'string') {
              rawSnippetText = snippet.text.trim();
            } else if (typeof snippet?.simpleText === 'string') {
              rawSnippetText = snippet.simpleText.trim();
            } else if (Array.isArray(snippet?.runs)) {
              rawSnippetText = snippet.runs.map(r => r?.text || '').join('').trim();
            }

            if (rawSnippetText) {
              // Case A: @user was put on timeout / timed out for <duration> by @mod
              let tm = rawSnippetText.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)\s+for\s+([0-9]+\s*[a-zA-Z]+)\s+by\s+@?([^\s.]+)/i);
              if (tm) {
                timeoutTarget = tm[1].replace(/^@+/, '').trim();
                timeoutDuration = tm[2].trim().replace(/\s+/g, ' ');
                timeoutMod = tm[3].replace(/^@+/, '').replace(/\.$/, '').trim();
                deletedBy = timeoutMod;
              } else {
                // Case B: @user was timed out / put on timeout by @mod (optionally: for <duration>)
                tm = rawSnippetText.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)\s+by\s+@?([^\s.]+)(?:\s+for\s+([0-9]+\s*[a-zA-Z]+))?/i);
                if (tm) {
                  timeoutTarget = tm[1].replace(/^@+/, '').trim();
                  timeoutMod = tm[2].replace(/^@+/, '').replace(/\.$/, '').trim();
                  timeoutDuration = tm[3] ? tm[3].trim().replace(/\s+/g, ' ') : null;
                  deletedBy = timeoutMod;
                } else {
                  // Case C: @user was put on timeout (optionally: for <duration>) without explicit "by @mod"
                  tm = rawSnippetText.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)(?:\s+for\s+([0-9]+\s*[a-zA-Z]+))?/i);
                  if (tm) {
                    timeoutTarget = tm[1].replace(/^@+/, '').trim();
                    timeoutDuration = tm[2] ? tm[2].trim().replace(/\s+/g, ' ') : null;
                  } else {
                    const dm = rawSnippetText.match(/(?:message\s+deleted|messages\s+deleted|deleted|hidden)\s+by\s+@?([^\s.\[\r\n]+)/i);
                    if (dm) {
                      deletedBy = dm[1].replace(/^@+/, '').replace(/\.$/, '').trim();
                    }
                  }
                }
              }
            }

            const targetId = (markDeleted && (markDeleted.targetItemId || markDeleted.target_item_id)) ||
                             (removeDeleted && (removeDeleted.targetItemId || removeDeleted.target_item_id)) ||
                             (replaceDeleted && (replaceDeleted.targetItemId || replaceDeleted.target_item_id));
            const authorId = (authorMarkDeleted && (authorMarkDeleted.externalChannelId || authorMarkDeleted.external_channel_id)) ||
                             (authorRemoveDeleted && (authorRemoveDeleted.externalChannelId || authorRemoveDeleted.external_channel_id));

            if (timeoutTarget && this.onMessage) {
              const text = timeoutDuration
                ? (timeoutMod 
                    ? `@${timeoutTarget} was timed out by @${timeoutMod} for ${timeoutDuration}.`
                    : `@${timeoutTarget} was timed out for ${timeoutDuration}.`)
                : (timeoutMod
                    ? `@${timeoutTarget} was timed out by @${timeoutMod}.`
                    : `@${timeoutTarget} was timed out.`);
              const sysMsg = {
                id: (modRenderer?.id) || ('sys-timeout-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7)),
                platform: 'youtube',
                channel: channelName ? channelName.toLowerCase() : 'global',
                username: 'System',
                displayName: 'System',
                text: text,
                isSystemEvent: true,
                eventType: 'moderation',
                eventDetails: {
                  targetUser: timeoutTarget,
                  modUser: timeoutMod || undefined,
                  duration: timeoutDuration || undefined,
                  action: 'timeout'
                },
                rawTimestamp: Date.now(),
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
              };
              this.onMessage(sysMsg);
            }

            if (targetId) {
              if (this.onMessageDeleted) {
                this.onMessageDeleted(targetId, null, deletedBy, channelName, rawSnippetText, timeoutDuration || null);
              }
            } else if (authorId || timeoutTarget) {
              if (this.onMessageDeleted) {
                this.onMessageDeleted(null, authorId || timeoutTarget, deletedBy, channelName, rawSnippetText, timeoutDuration || null);
              }
            }
          });
        }
      }

      if (nextToken) {
        poll.continuationToken = (typeof nextToken === 'string' && nextToken.includes('%')) ? decodeURIComponent(nextToken) : nextToken;
        poll.emptyTokenCount = 0;
      } else if (poll.videoId) {
        poll.emptyTokenCount = (poll.emptyTokenCount || 0) + 1;
        if (poll.emptyTokenCount >= 3) {
          console.log(`YouTube client: refreshing stale continuation token for ${channelName} after ${poll.emptyTokenCount} empty token responses...`);
          await this.refreshContinuationToken(poll, channelName);
        }
      }

    } catch (e) {
      console.error(`Error polling YouTube chat for ${channelName}:`, e);
      poll.nextPollDelay = Math.min(10000, 3000 + ((poll.retryCount || 0) + 1) * 2000);
    } finally {
      poll.isPolling = false;
      poll.abortController = null;
    }
  }

  convertYoutubeColor(num) {
    if (!num) return null;
    const hex = (num >>> 0).toString(16).padStart(8, '0');
    const a = parseInt(hex.substring(0, 2), 16) / 255;
    const r = parseInt(hex.substring(2, 4), 16);
    const g = parseInt(hex.substring(4, 6), 16);
    const b = parseInt(hex.substring(6, 8), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  parseElementRendererGift(channelName, elemObj, poll) {
    try {
      if (!elemObj || typeof elemObj !== 'object') return false;
      const jsonStr = JSON.stringify(elemObj);
      if (!/gift|jewel|virtualitem|pdg|sent\s+/i.test(jsonStr)) return false;

      // Recursively extract author, giftName, jewels, imageUrl, and avatar from YouTube Elements model
      let author = '';
      let giftName = '';
      let jewels = null;
      let giftImg = null;
      let avatarUrl = null;
      let rawText = '';
      let entityId = null;

      const visit = (node, depth = 0) => {
        if (!node || typeof node !== 'object' || depth > 14) return;
        if (Array.isArray(node)) {
          node.forEach(n => visit(n, depth + 1));
          return;
        }

        if (!entityId && typeof node.id === 'string' && node.id.length > 4) entityId = node.id;
        if (!entityId && typeof node.entityKey === 'string' && node.entityKey.length > 4) entityId = node.entityKey;

        if (!author) {
          const candAuthor = node.authorName?.content || node.authorName?.simpleText || node.senderName?.content || node.senderName?.simpleText || (typeof node.authorName === 'string' ? node.authorName : null) || (typeof node.senderName === 'string' ? node.senderName : null);
          if (candAuthor && String(candAuthor).trim()) author = String(candAuthor).trim();
          if (!author && node.contextMenuAccessibility?.accessibilityData?.label) {
            const cm = node.contextMenuAccessibility.accessibilityData.label.match(/(?:actions|options|menu)\s+for\s+@?([^\s.]+)/i);
            if (cm && cm[1]) author = cm[1].trim();
          }
          if (!author && node.accessibility?.accessibilityData?.label) {
            const am = node.accessibility.accessibilityData.label.match(/(?:^|\d+:\d+(?:\s*[AP]M)?,\s*)@?([^\s:]+(?:\s+[^\s:]+)*?)\s+(?:sent|gifted)\b/i);
            if (am && am[1]) author = am[1].trim();
          }
        }
        if (!giftName) {
          const candGift = node.giftName?.content || node.giftName?.simpleText || node.itemName?.content || (typeof node.giftName === 'string' ? node.giftName : null);
          if (candGift && String(candGift).trim()) giftName = String(candGift).trim();
        }
        if (!jewels) {
          const candJewels = node.jewelsAmount || node.jewelAmount || node.jewels || node.costInJewels || node.priceInJewels || node.comboCount;
          if (candJewels && !isNaN(Number(candJewels))) jewels = String(candJewels);
        }
        if (!rawText) {
          const candContent = node.message?.content || node.headerText?.content || node.text?.content || node.primaryText?.content;
          if (candContent && /(?:sent|gifted|jewel)/i.test(String(candContent))) {
            rawText = String(candContent).trim();
          }
        }
        const candThumbs = Array.isArray(node.sources) ? node.sources : (Array.isArray(node.thumbnails) ? node.thumbnails : null);
        if (candThumbs) {
          for (const s of candThumbs) {
            if (s?.url && typeof s.url === 'string') {
              const u = normalizeUrl(s.url);
              if (u && (u.includes('yt3.ggpht.com') || u.includes('yt4.ggpht.com') || u.includes('googleusercontent.com'))) {
                if (!avatarUrl && (u.includes('=s') || u.includes('photo') || /author|sender|avatar|user/i.test(JSON.stringify(node)))) {
                  avatarUrl = u;
                } else if (!giftImg && (u.includes('sticker') || u.includes('gift') || u.includes('pdg'))) {
                  giftImg = u;
                }
              } else if (u && !giftImg && (u.includes('gstatic.com') || u.includes('ytimg.com') || u.includes('gift') || u.includes('jewel'))) {
                giftImg = u;
              }
            }
          }
        }
        for (const k of Object.keys(node)) {
          visit(node[k], depth + 1);
        }
      };

      visit(elemObj);

      if (!giftName && rawText) {
        const detected = detectGiftFromText(rawText, []);
        if (detected) {
          if (!author && detected.authorFromText) author = detected.authorFromText;
          giftName = detected.giftName;
          if (!jewels) jewels = detected.jewels;
        }
      }

      if (!giftName && !jewels && !rawText) return false;
      if (!giftName) giftName = 'Gift';
      if (!jewels) {
        const cleanKey = giftName.toLowerCase().replace(/\.+$/, '').trim();
        jewels = String(YOUTUBE_GIFT_JEWELS_MAP[cleanKey] || 10);
      }

      const cleanAuthor = (author || 'Viewer').replace(/^@+/, '').trim();
      const dedupId = entityId || `yt-elem-gift-${cleanAuthor.toLowerCase()}-${giftName.toLowerCase()}-${jewels}-${Math.floor(Date.now() / 5000)}`;
      if (poll?.seenIds) {
        if (poll.seenIds.has(dedupId)) return true;
        poll.seenIds.add(dedupId);
      }

      if (!avatarUrl && cleanAuthor && cleanAuthor !== 'Viewer') {
        const lowerAuth = cleanAuthor.toLowerCase();
        if (YOUTUBE_USER_AVATAR_CACHE.has(lowerAuth)) {
          avatarUrl = YOUTUBE_USER_AVATAR_CACHE.get(lowerAuth);
        }
      }

      if (avatarUrl) {
        if (/=s\d+/.test(avatarUrl)) {
          avatarUrl = avatarUrl.replace(/=s\d+/, '=s1280');
        } else if (!avatarUrl.includes('=')) {
          avatarUrl = `${avatarUrl}=s1280`;
        }
        if (cleanAuthor && cleanAuthor !== 'Viewer') {
          YOUTUBE_USER_AVATAR_CACHE.set(cleanAuthor.toLowerCase(), avatarUrl);
        }
      }

      let displayText = rawText || `sent ${giftName}`;
      if (cleanAuthor && cleanAuthor !== 'Viewer') {
        const authorRegex = new RegExp(`^(?:@?${cleanAuthor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|anon)\\s+`, 'i');
        displayText = displayText.replace(authorRegex, '');
      }
      if (jewels && !/jewels?/i.test(displayText)) {
        displayText = `${displayText.trim()} for ${jewels} Jewels`;
      }

      const parts = [{ type: 'text', content: displayText }];
      if (giftImg) parts.push({ type: 'emote', name: giftName, url: giftImg });

      this.onMessage({
        id: dedupId,
        platform: 'youtube',
        channel: channelName ? channelName.toLowerCase().replace(/^@+/, '') : 'youtube',
        username: cleanAuthor,
        displayName: cleanAuthor,
        avatar: avatarUrl || null,
        color: '#f472b6',
        text: displayText,
        parts,
        isSystemEvent: true,
        isGift: true,
        eventType: 'gift',
        giftDetails: {
          name: giftName,
          jewels: String(jewels),
          imageUrl: giftImg
        },
        eventDetails: {
          subType: 'gift',
          giftName,
          jewels: String(jewels),
          imageUrl: giftImg
        },
        rawTimestamp: Date.now(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  parseFrameworkGiftMutations(channelName, mutations, poll) {
    if (!Array.isArray(mutations)) return;
    for (const m of mutations) {
      const payload = m?.payload;
      if (!payload || typeof payload !== 'object') continue;
      const key = m.entityKey || '';
      const payloadStr = JSON.stringify(payload);
      if (!/gift|jewel|virtualitem/i.test(key + ' ' + payloadStr)) continue;
      // Ignore pure config/catalog/balance entities that have no sender/message
      if (!/author|sender|sent|gifted|combo|user/i.test(payloadStr)) continue;
      this.parseElementRendererGift(channelName, { entityKey: key, ...payload }, poll);
    }
  }

  parseChatAction(channelName, action, passedItem = null) {
    try {
      let item = passedItem || action.addChatItemAction?.item;
      let tickerRenderer = null;
      
      // If this is purely a ticker action, skip emitting as chat message (already added via addChatItemAction)
      if (!item && action.addLiveChatTickerItemAction?.item) {
        return;
      }

      // Never unpack banner renderer into a separate chat item to prevent duplicating addChatItemAction
      if (!item && action.addBannerRenderer) {
        return;
      }

      if (!item && action.showLiveChatActionPanelAction?.panelToShow?.liveChatActionPanelRenderer?.contents) {
        const panelContents = action.showLiveChatActionPanelAction.panelToShow.liveChatActionPanelRenderer.contents;
        const isMembershipOrGiftPanel = panelContents?.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer ||
                                        panelContents?.liveChatMembershipItemRenderer ||
                                        panelContents?.liveChatSponsorshipsItemRenderer ||
                                        panelContents?.liveChatPaidMessageRenderer;
        if (!isMembershipOrGiftPanel) {
          item = panelContents;
        }
      }
      if (!item && action.showLiveChatItemEndpoint?.renderer) {
        const epRenderer = action.showLiveChatItemEndpoint.renderer;
        const isMembershipOrGiftEp = epRenderer?.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer ||
                                     epRenderer?.liveChatMembershipItemRenderer ||
                                     epRenderer?.liveChatSponsorshipsItemRenderer;
        if (!isMembershipOrGiftEp) {
          item = epRenderer;
        }
      }
      
      if (!item) {
        // If YouTube is using a brand new action wrapper for Jewels (e.g. addLiveChatJewelsGiftAction)
        const actionKeys = Object.keys(action);
        const giftKey = actionKeys.find(k => /jewel|gift|panel|paid/i.test(k));
        if (giftKey) {
          console.warn('🚨 [MULTICHAT DEBUG] FOUND RAW JEWEL ACTION:', JSON.stringify(action, null, 2));
          item = action[giftKey]?.item || action[giftKey]?.contents || action[giftKey]?.renderer || action[giftKey];
        }
      }
      
      if (!item && action.liveChatModerationMessageRenderer) {
        item = action;
      }
      
      if (!item) return;

      let renderer = null;
      let isSystemEvent = false;
      let eventType = ''; // 'donation' | 'subscription'
      let eventDetails = {};
      let isGift = false;
      let giftDetails = null;
      let text = '';
      const parts = [];

      if (item.liveChatTextMessageRenderer) {
        renderer = item.liveChatTextMessageRenderer;
      } else if (item.liveChatPaidMessageRenderer) {
        renderer = item.liveChatPaidMessageRenderer;
        isSystemEvent = true;
        eventType = 'donation';
        eventDetails = {
          amount: renderer.purchaseAmountText?.simpleText || '$0.00',
          headerBg: this.convertYoutubeColor(renderer.headerBackgroundColor) || '#e62117',
          bodyBg: this.convertYoutubeColor(renderer.bodyBackgroundColor) || '#f44336',
          authorTextColor: this.convertYoutubeColor(renderer.authorNameTextColor) || '#ffffff',
          contentTextColor: '#000000'
        };
      } else if (item.liveChatMembershipItemRenderer || item.liveChatSponsorshipsItemRenderer || item.liveChatMemberItemRenderer) {
        renderer = item.liveChatMembershipItemRenderer || item.liveChatSponsorshipsItemRenderer || item.liveChatMemberItemRenderer;
        isSystemEvent = true;
        eventType = 'subscription';
        
        const extractTextNode = (node) => {
          if (!node) return '';
          if (typeof node === 'string') return node.trim();
          if (typeof node.text === 'string') return node.text.trim();
          if (typeof node.simpleText === 'string') return node.simpleText.trim();
          if (Array.isArray(node)) {
            return node.map(r => r?.text || (typeof r === 'string' ? r : '')).join('').trim();
          }
          if (Array.isArray(node.runs)) {
            return node.runs.map(r => r?.text || (typeof r === 'string' ? r : '')).join('').trim();
          }
          if (typeof node.content === 'string') return node.content.trim();
          if (typeof node.toString === 'function' && node.toString() !== '[object Object]') {
            const str = node.toString().trim();
            if (str) return str;
          }
          return '';
        };

        const primaryText = extractTextNode(renderer.headerPrimaryText) || 
                            extractTextNode(renderer.header_primary_text) || 
                            extractTextNode(renderer.primaryText) || 
                            extractTextNode(renderer.primary_text) || 
                            extractTextNode(renderer.headerText) || 
                            extractTextNode(renderer.header_text) || 
                            extractTextNode(renderer.header?.liveChatSponsorshipsHeaderRenderer?.primaryText) ||
                            extractTextNode(renderer.header?.liveChatSponsorshipsHeaderRenderer?.primary_text) ||
                            extractTextNode(renderer.header?.liveChatSponsorshipsHeaderRenderer?.headerPrimaryText) ||
                            extractTextNode(renderer.header?.liveChatMembershipHeaderRenderer?.primaryText) ||
                            extractTextNode(renderer.header?.liveChatMembershipHeaderRenderer?.primary_text) ||
                            extractTextNode(renderer.header?.liveChatMembershipHeaderRenderer?.headerPrimaryText) ||
                            extractTextNode(renderer.header?.primaryText) ||
                            extractTextNode(renderer.header?.primary_text) ||
                            extractTextNode(renderer.header?.headerPrimaryText) ||
                            extractTextNode(renderer.header?.headerText) ||
                            extractTextNode(renderer.title) ||
                            extractTextNode(item.headerPrimaryText) ||
                            extractTextNode(item.header_primary_text) ||
                            extractTextNode(item.primaryText) || '';

        const subtextText = extractTextNode(renderer.headerSubtext) || 
                            extractTextNode(renderer.header_subtext) || 
                            extractTextNode(renderer.subtext) || 
                            extractTextNode(renderer.header?.liveChatSponsorshipsHeaderRenderer?.subtext) ||
                            extractTextNode(renderer.header?.liveChatSponsorshipsHeaderRenderer?.headerSubtext) ||
                            extractTextNode(renderer.header?.liveChatMembershipHeaderRenderer?.subtext) ||
                            extractTextNode(renderer.header?.liveChatMembershipHeaderRenderer?.headerSubtext) ||
                            extractTextNode(renderer.header?.subtext) ||
                            extractTextNode(renderer.header?.headerSubtext) ||
                            extractTextNode(renderer.subtitle) ||
                            extractTextNode(item.headerSubtext) ||
                            extractTextNode(item.header_subtext) ||
                            extractTextNode(item.subtext) || '';

        // Extract any user custom message attached to the milestone celebration
        let userCustomMessage = extractTextNode(renderer.message);

        // Check authorBadges for member duration (e.g. "Member (21 months)", "Member (1 year, 9 months)", "Member for 21 months")
        let badgeDurationText = null;
        const candidateBadges = [
          ...(Array.isArray(renderer.authorBadges) ? renderer.authorBadges : []),
          ...(Array.isArray(renderer.author?.badges) ? renderer.author.badges : []),
          ...(Array.isArray(item.authorBadges) ? item.authorBadges : []),
          ...(Array.isArray(action.authorBadges) ? action.authorBadges : []),
          ...(Array.isArray(renderer.header?.liveChatSponsorshipsHeaderRenderer?.authorBadges) ? renderer.header.liveChatSponsorshipsHeaderRenderer.authorBadges : []),
          ...(Array.isArray(renderer.header?.liveChatMembershipHeaderRenderer?.authorBadges) ? renderer.header.liveChatMembershipHeaderRenderer.authorBadges : []),
          ...(Array.isArray(renderer.header?.authorBadges) ? renderer.header.authorBadges : [])
        ];

        for (const b of candidateBadges) {
          if (!b) continue;
          const br = b.liveChatAuthorBadgeRenderer || b.authorBadgeRenderer || b;
          const label = String(br.tooltip || br.accessibility?.accessibilityData?.label || br.label || '').trim();
          if (!label) continue;
          
          const bm = label.match(/Member\s*(?:\(([^)]+)\)|for\s+([^,)]+)|since\s+([^,)]+))/i) ||
                     label.match(/\b([0-9]+\s*(?:years?|months?|weeks?)(?:[,\s]+[0-9]+\s*(?:months?|days?))?)/i);
          if (bm) {
            const rawVal = (bm[1] || bm[2] || bm[3] || bm[0]).trim();
            if (rawVal && !/new|0\s*month/i.test(rawVal)) {
              badgeDurationText = rawVal;
              break;
            }
          }
        }

        // Comprehensive duration regex for headers (never infer milestone from authorBadges on Welcome/purchase cards)
        const combinedHeader = `${primaryText} ${subtextText}`.trim();
        const durationRegex = /(?:Member\s*(?:\(([^)]+)\)|(?:for|since)\s+))?([0-9]+\s*(?:years?|months?|weeks?)(?:[,\s]+[0-9]+\s*(?:months?|days?))?)/i;
        const monthMatch = primaryText.match(durationRegex) ||
                           subtextText.match(durationRegex) ||
                           combinedHeader.match(durationRegex);

        const hasDurationKeywords = /(?:months?|years?|weeks?)/i.test(primaryText) || /(?:months?|years?|weeks?)/i.test(subtextText);
        const hasExplicitWelcome = /\b(?:welcome|joined|new\s*member)\b/i.test(combinedHeader);
        const headerHasMemberDuration = /Member\s+(?:for|since)\b/i.test(combinedHeader);
        const headerDurationStr = monthMatch ? (monthMatch[2] || monthMatch[1]) : null;

        const isMilestone = !hasExplicitWelcome && (
          headerHasMemberDuration ||
          Boolean(headerDurationStr) ||
          hasDurationKeywords ||
          Boolean(userCustomMessage)
        );
        const durationStr = isMilestone ? (headerDurationStr || badgeDurationText) : null;

        let milestoneDisplay = null;
        let tierDisplay = null;

        if (isMilestone) {
          if (/Member (?:for|since)/i.test(primaryText)) {
            milestoneDisplay = formatMembershipMilestone(primaryText);
            tierDisplay = subtextText || '';
          } else if (/Member (?:for|since)/i.test(subtextText)) {
            milestoneDisplay = formatMembershipMilestone(subtextText);
            tierDisplay = primaryText || '';
          } else if (durationStr) {
            milestoneDisplay = formatMembershipMilestone(durationStr);
            tierDisplay = subtextText || primaryText || '';
          } else {
            milestoneDisplay = formatMembershipMilestone(primaryText || 'Member milestone');
            tierDisplay = subtextText || '';
          }
        } else {
          // New member joining
          tierDisplay = subtextText || primaryText || 'Member';
        }

        // Clean tierDisplay
        if (tierDisplay) {
          tierDisplay = tierDisplay.replace(/^Welcome to\s+/i, '').replace(/!+$/, '').trim();
          if (milestoneDisplay && tierDisplay.toLowerCase() === milestoneDisplay.toLowerCase()) {
            tierDisplay = '';
          }
          if (durationStr && tierDisplay.toLowerCase() === durationStr.toLowerCase()) {
            tierDisplay = '';
          }
          if (tierDisplay.toLowerCase().includes('member for') || tierDisplay.toLowerCase().includes('member since') || tierDisplay.toLowerCase().includes('celebrates')) {
            tierDisplay = '';
          }
          if (durationRegex.test(tierDisplay) || /^[0-9]+\s*(?:months?|years?|weeks?)/i.test(tierDisplay)) {
            tierDisplay = '';
          }
          if (tierDisplay.toLowerCase() === 'member') {
            tierDisplay = '';
          }
        }

        eventDetails = {
          subType: isMilestone ? 'milestone' : 'new_member',
          months: isMilestone ? durationStr : null,
          tier: tierDisplay || 'Member',
          milestoneText: isMilestone ? milestoneDisplay : null,
          hasUserMessage: !!userCustomMessage,
          userMessage: userCustomMessage || '',
          headerBg: this.convertYoutubeColor(renderer.headerBackgroundColor) || '#0f9d58',
          bodyBg: this.convertYoutubeColor(renderer.bodyBackgroundColor) || '#0b8043',
          authorTextColor: this.convertYoutubeColor(renderer.authorNameTextColor) || '#ffffff'
        };

        if (isMilestone) {
          text = userCustomMessage 
            ? `${milestoneDisplay}: ${userCustomMessage}`
            : (tierDisplay && tierDisplay !== 'Member' ? `${milestoneDisplay} - ${tierDisplay}` : milestoneDisplay);
        } else {
          text = tierDisplay && tierDisplay !== 'Member' ? `Welcome to ${tierDisplay}!` : (primaryText || subtextText || 'Joined Channel Membership!');
        }
      } else if (item.liveChatPaidStickerRenderer) {
        renderer = item.liveChatPaidStickerRenderer;
        const purchaseText = renderer.purchaseAmountText?.simpleText || '';
        const isJewelSticker = /jewel/i.test(purchaseText) || !!renderer.jewelsAmount || !!renderer.jewels || !!renderer.jewelAmount;
        if (isJewelSticker) {
          isSystemEvent = true;
          eventType = 'gift';
          let stickerUrl = normalizeUrl(renderer.sticker?.thumbnails?.[0]?.url);
          const stickerName = renderer.sticker?.accessibility?.accessibilityData?.label || renderer.giftName || 'Gift';
          let jewels = '10';
          const jm = purchaseText.match(/(\d+)/);
          if (jm) jewels = jm[1];
          else if (renderer.jewelsAmount || renderer.jewels || renderer.jewelAmount) {
            jewels = String(renderer.jewelsAmount || renderer.jewels || renderer.jewelAmount);
          }
          giftDetails = {
            name: stickerName,
            jewels: jewels,
            imageUrl: stickerUrl
          };
          text = `sent ${stickerName}${jewels ? ` for ${jewels} Jewels` : ''}`;
          parts.push({ type: 'text', content: text });
          if (stickerUrl) {
            parts.push({ type: 'emote', name: stickerName, url: stickerUrl });
          }
        } else {
          isSystemEvent = true;
          eventType = 'donation';
          let stickerUrl = normalizeUrl(renderer.sticker?.thumbnails?.[0]?.url);
          eventDetails = {
            amount: purchaseText || '$0.00',
            stickerUrl: stickerUrl,
            headerBg: this.convertYoutubeColor(renderer.backgroundColor) || '#e62117',
            bodyBg: this.convertYoutubeColor(renderer.backgroundColor) || '#f44336',
            authorTextColor: this.convertYoutubeColor(renderer.authorNameTextColor) || '#ffffff',
            contentTextColor: '#ffffff'
          };
          text = `Sent a Super Sticker: ${eventDetails.amount}`;
          parts.push({
            type: 'text',
            content: text
          });
        }
      } else if (item.liveChatGiftMembershipReceivedRenderer) {
        renderer = item.liveChatGiftMembershipReceivedRenderer;
        isSystemEvent = false;
        eventType = 'text';
        
        let messageText = '';
        if (renderer.message?.runs) {
          renderer.message.runs.forEach(r => { messageText += r.text || ''; });
        } else if (renderer.message?.simpleText) {
          messageText = renderer.message.simpleText;
        } else if (renderer.giftHeader?.runs) {
          renderer.giftHeader.runs.forEach(r => { messageText += r.text || ''; });
        } else if (renderer.giftHeader?.simpleText) {
          messageText = renderer.giftHeader.simpleText;
        }

        text = messageText || 'Was gifted a membership!';
        parts.push({
          type: 'text',
          content: text
        });
        
        eventDetails = {
          subType: 'gift_redemption',
          isGift: true,
          giftGiver: renderer.giftChannelName || null,
          associatedGiftingId: renderer.associatedMembershipGiftingMessageId || null,
          tier: 'Membership Gift',
          headerBg: '#0f9d58',
          bodyBg: '#0b8043',
          authorTextColor: '#ffffff'
        };
      } else if (item.liveChatMembershipGiftRedeemedRenderer) {
        renderer = item.liveChatMembershipGiftRedeemedRenderer;
        isSystemEvent = false;
        eventType = 'text';
        
        let headerText = '';
        if (renderer.giftHeader && renderer.giftHeader.runs) {
          renderer.giftHeader.runs.forEach(run => { headerText += run.text || ''; });
        }
        text = headerText || 'Redeemed a membership gift!';
        parts.push({
          type: 'text',
          content: text
        });
        
        eventDetails = {
          subType: 'gift_redemption',
          tier: 'Membership Gift',
          headerBg: '#0f9d58',
          bodyBg: '#0b8043',
          authorTextColor: '#ffffff'
        };
      } else if (item.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer) {
        renderer = item.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer;
        isSystemEvent = true;
        eventType = 'subscription';
        
        const header = renderer.header?.liveChatSponsorshipsHeaderRenderer;
        let headerText = '';
        if (header?.primaryText?.runs) {
          header.primaryText.runs.forEach(r => { headerText += r.text || ''; });
        } else if (header?.primaryText?.simpleText) {
          headerText = header.primaryText.simpleText;
        }

        // Extract gifted memberships count
        let giftCount = 1;
        if (renderer.giftMembershipsCount) {
          giftCount = parseInt(renderer.giftMembershipsCount, 10) || 1;
        } else if (header?.giftMembershipsCount) {
          giftCount = parseInt(header.giftMembershipsCount, 10) || 1;
        } else if (typeof renderer.amount === 'number') {
          giftCount = renderer.amount;
        } else if (typeof header?.amount === 'number') {
          giftCount = header.amount;
        } else {
          // Check runs for a standalone number run
          const runs = header?.primaryText?.runs || [];
          for (const r of runs) {
            const t = (r.text || '').trim();
            if (/^\d+$/.test(t)) {
              giftCount = parseInt(t, 10);
              break;
            }
          }
          if (giftCount === 1 && headerText) {
            const m = headerText.match(/gifted\s+(\d+)\s*(?:channel\s*)?membership/i) ||
                      headerText.match(/sent\s+(\d+)\s*membership\s*gift/i) ||
                      headerText.match(/(\d+)\s*(?:channel\s*)?membership/i) ||
                      headerText.match(/(\d+)\s*membership\s*gift/i) ||
                      headerText.match(/gifted\s+(\d+)/i) ||
                      headerText.match(/sent\s+(\d+)/i) ||
                      headerText.match(/(\d+)/);
            if (m && m[1]) {
              giftCount = parseInt(m[1], 10) || 1;
            }
          }
        }

        const giftTierText = `Gifted ${giftCount} ${giftCount === 1 ? 'Membership' : 'Memberships'}`;
        text = headerText || `${giftTierText}!`;
        parts.push({
          type: 'text',
          content: text
        });
        
        eventDetails = {
          subType: 'gift_purchase',
          isGift: true,
          giftCount: giftCount,
          tier: giftTierText,
          milestoneText: null,
          headerBg: '#0f9d58',
          bodyBg: '#0b8043',
          authorTextColor: '#ffffff'
        };

        const giverKey = renderer.authorExternalChannelId || 
                         header?.authorExternalChannelId || 
                         renderer.header?.authorExternalChannelId || 
                         extractAuthorChannelId([renderer, header, item]) ||
                         extractAuthorName([renderer, header, item], text) || 
                         'gift';
        if (this.checkAndRecordGiftPurchase(giverKey, giftCount)) {
          return; // Suppress duplicate gift purchase announcement within 15 seconds
        }
      } else if (item.liveChatSponsorshipsGiftRedemptionAnnouncementRenderer) {
        renderer = item.liveChatSponsorshipsGiftRedemptionAnnouncementRenderer;
        isSystemEvent = false;
        eventType = 'text';
        
        let headerText = '';
        if (renderer.message?.runs) {
          renderer.message.runs.forEach(r => { headerText += r.text || ''; });
        }
        text = headerText || 'Accepted membership gift!';
        parts.push({
          type: 'text',
          content: text
        });
        
        eventDetails = {
          subType: 'gift_redemption',
          tier: 'Membership Gift',
          headerBg: '#0f9d58',
          bodyBg: '#0b8043',
          authorTextColor: '#ffffff'
        };
      } else if (item.liveChatPaidGiftRenderer || 
                 item.liveChatGiftRenderer || 
                 item.liveChatGiftPurchaseRenderer || 
                 item.liveChatJewelsGiftRenderer || 
                 item.liveChatPaidGiftItemRenderer || 
                 item.liveChatGiftItemRenderer || 
                 item.liveChatPaidVirtualItemRenderer || 
                 item.liveChatVirtualGiftRenderer || 
                 item.liveChatJewelsGiftItemRenderer || 
                 (item && typeof item === 'object' && Object.keys(item).some(k => /gift|jewel|virtualitem/i.test(k) && !/membership|sponsorship/i.test(k))) || 
                 (item && typeof item === 'object' && (item.jewelsAmount !== undefined || item.jewels !== undefined || item.jewelAmount !== undefined || item.rubies !== undefined || item.gift !== undefined || item.giftName !== undefined))) {
        const giftRendererKey = item && typeof item === 'object' ? Object.keys(item).find(k => /gift|jewel|virtualitem/i.test(k) && !/membership|sponsorship/i.test(k)) : null;
        renderer = (giftRendererKey ? item[giftRendererKey] : null) ||
                   item.liveChatPaidGiftRenderer || 
                   item.liveChatGiftRenderer || 
                   item.liveChatGiftPurchaseRenderer || 
                   item.liveChatJewelsGiftRenderer || 
                   item.liveChatPaidGiftItemRenderer || 
                   item.liveChatGiftItemRenderer || 
                   item.liveChatPaidVirtualItemRenderer || 
                   item.liveChatVirtualGiftRenderer || 
                   item.liveChatJewelsGiftItemRenderer || 
                   item;
        if (renderer && renderer.liveChatPaidGiftRenderer) {
          renderer = renderer.liveChatPaidGiftRenderer;
        }
        isSystemEvent = true;
        eventType = 'gift';
        console.warn('🚨 [MULTICHAT DEBUG] CAUGHT RENDERER:', JSON.stringify(renderer, null, 2));
      } else if (item.liveChatModerationMessageRenderer || action.liveChatModerationMessageRenderer) {
        renderer = item.liveChatModerationMessageRenderer || action.liveChatModerationMessageRenderer;
        isSystemEvent = true;
        eventType = 'moderation';
      } else if (item.liveChatViewerEngagementMessageRenderer || action.liveChatViewerEngagementMessageRenderer) {
        renderer = item.liveChatViewerEngagementMessageRenderer || action.liveChatViewerEngagementMessageRenderer;
        let engText = '';
        if (renderer.message?.runs) {
          engText = renderer.message.runs.map(r => r?.text || '').join('');
        } else if (renderer.message?.simpleText) {
          engText = renderer.message.simpleText;
        }
        const engLower = engText.toLowerCase();
        if (engLower.includes('timed out') || engLower.includes('put on timeout') || engLower.includes('hidden by') || engLower.includes('hidden on this channel')) {
          isSystemEvent = true;
          eventType = 'moderation';
        } else {
          return;
        }
      }

      if (!renderer) return;

      if (isSystemEvent && eventType === 'moderation') {
        const modRuns = renderer.message?.runs || renderer.text?.runs || [];
        if (modRuns.length > 0) {
          text = modRuns.map(r => r?.text || '').join('').trim();
          parts.length = 0;
          parts.push({ type: 'text', content: text });
        } else if (renderer.message?.simpleText) {
          text = renderer.message.simpleText.trim();
          parts.length = 0;
          parts.push({ type: 'text', content: text });
        } else if (renderer.text?.content) {
          text = renderer.text.content.trim();
          parts.length = 0;
          parts.push({ type: 'text', content: text });
        }
      }

      const candidateHeader = renderer.header?.liveChatPaidGiftHeaderRenderer || 
                              renderer.header?.liveChatSponsorshipsHeaderRenderer || 
                              renderer.header?.liveChatHeaderRenderer || 
                              renderer.header;

      // Extract message content and build parts array
      const runs = renderer.message?.runs || 
                   renderer.headerText?.runs || 
                   renderer.primaryText?.runs || 
                   renderer.title?.runs || 
                   renderer.giftText?.runs || 
                   candidateHeader?.primaryText?.runs ||
                   candidateHeader?.headerText?.runs ||
                   candidateHeader?.title?.runs || [];

      if (parts.length === 0) {
        runs.forEach(run => {
          if (run.text) {
            if (!text || !text.includes(run.text)) {
              text += (text ? ' ' : '') + run.text;
            }
            parts.push({
              type: 'text',
              content: run.text
            });
          } else if (run.emoji || run.image || run.sticker || run.thumbnail) {
            const emojiObj = run.emoji || run.image || run.sticker || run.thumbnail || {};
            const isStandardUnicodeEmoji = Boolean(emojiObj.emojiId && !emojiObj.isCustomEmoji && !/^UC|^[a-zA-Z0-9_:-]{6,}$/.test(emojiObj.emojiId));
            const rawName = emojiObj.shortcuts?.[0] || emojiObj.emojiId || emojiObj.name || 'gift';
            const displayName = isStandardUnicodeEmoji ? emojiObj.emojiId : rawName;
            const thumbs = emojiObj.image?.thumbnails || emojiObj.thumbnails || [];
            let url = null;
            if (thumbs.length > 0) {
              url = normalizeUrl(thumbs[thumbs.length - 1]?.url || thumbs[0]?.url);
            }
            text += ` ${displayName} `;
            if (url) {
              parts.push({
                type: 'emote',
                name: displayName,
                url: url,
                isStandardEmoji: isStandardUnicodeEmoji
              });
            } else if (isStandardUnicodeEmoji) {
              parts.push({
                type: 'text',
                content: emojiObj.emojiId
              });
            } else {
              parts.push({
                type: 'emote',
                name: rawName,
                url: null
              });
            }
          }
        });
      }

      // If no text in runs, check content / simpleText fields
      if (!text && renderer.text?.content) {
        text = renderer.text.content;
        parts.push({ type: 'text', content: text });
      } else if (!text && renderer.message?.simpleText) {
        text = renderer.message.simpleText;
        parts.push({ type: 'text', content: text });
      } else if (!text && renderer.headerText?.simpleText) {
        text = renderer.headerText.simpleText;
        parts.push({ type: 'text', content: text });
      } else if (!text && renderer.primaryText?.simpleText) {
        text = renderer.primaryText.simpleText;
        parts.push({ type: 'text', content: text });
      } else if (!text && candidateHeader?.primaryText?.simpleText) {
        text = candidateHeader.primaryText.simpleText;
        parts.push({ type: 'text', content: text });
      } else if (!text && candidateHeader?.headerText?.simpleText) {
        text = candidateHeader.headerText.simpleText;
        parts.push({ type: 'text', content: text });
      }

      // Check for Gift / Jewels item and images strictly on real gift events
      isGift = Boolean(giftDetails || eventType === 'gift');
      const isExplicitGift = eventType === 'gift' || 
                             Boolean(renderer && (renderer.jewelsAmount || renderer.jewels || renderer.jewelAmount || renderer.rubies || (renderer.purchaseAmountText?.simpleText && /jewel/i.test(renderer.purchaseAmountText.simpleText)))) ||
                             Boolean(candidateHeader && (candidateHeader.jewelsAmount || candidateHeader.jewels || candidateHeader.jewelAmount || candidateHeader.rubies || (candidateHeader.purchaseAmountText?.simpleText && /jewel/i.test(candidateHeader.purchaseAmountText.simpleText)))) ||
                             Boolean(item && (item.jewelsAmount || item.jewels || item.jewelAmount || item.rubies || item.gift || item.giftName));

      if (isExplicitGift) {
        isGift = true;
        isSystemEvent = true;
        eventType = 'gift';
        const giftThumbs = renderer.sticker?.thumbnails || 
                           renderer.gift?.thumbnails || 
                           renderer.giftThumbnail?.thumbnails || 
                           renderer.giftImage?.thumbnails || 
                           renderer.giftImage?.sources || 
                           renderer.image?.thumbnails || 
                           candidateHeader?.gift?.thumbnails ||
                           candidateHeader?.giftThumbnail?.thumbnails ||
                           candidateHeader?.image?.thumbnails ||
                           item?.gift?.thumbnails || 
                           item?.giftThumbnail?.thumbnails || [];
        let giftImageUrl = giftThumbs.length > 0 ? normalizeUrl(giftThumbs[giftThumbs.length - 1]?.url || giftThumbs[0]?.url) : null;

        let giftName = renderer.gift?.name || 
                       renderer.giftName || 
                       renderer.title?.simpleText || 
                       renderer.title || 
                       (typeof renderer.headerText?.simpleText === 'string' ? renderer.headerText.simpleText : null) || 
                       candidateHeader?.gift?.name ||
                       candidateHeader?.giftName ||
                       candidateHeader?.title?.simpleText ||
                       candidateHeader?.title ||
                       (typeof candidateHeader?.headerText?.simpleText === 'string' ? candidateHeader.headerText.simpleText : null) ||
                       item?.gift?.name || 
                       item?.giftName || 
                       'Gift';
        if (typeof giftName !== 'string' || !giftName) giftName = 'Gift';

        if (giftImageUrl && !parts.some(p => p.type === 'emote' && p.url === giftImageUrl)) {
          parts.push({
            type: 'emote',
            name: giftName || 'gift',
            url: giftImageUrl
          });
        }

        let jewels = null;
        if (renderer.purchaseAmountText?.simpleText) {
          const m = renderer.purchaseAmountText.simpleText.match(/(\d+)/);
          if (m) jewels = m[1];
        } else if (candidateHeader?.purchaseAmountText?.simpleText) {
          const m = candidateHeader.purchaseAmountText.simpleText.match(/(\d+)/);
          if (m) jewels = m[1];
        } else if (renderer.jewelsAmount || renderer.jewels || renderer.jewelAmount || renderer.rubies || candidateHeader?.jewelsAmount || candidateHeader?.jewels || candidateHeader?.jewelAmount || candidateHeader?.rubies || item?.jewelsAmount || item?.jewels || item?.jewelAmount || item?.rubies) {
          jewels = String(renderer.jewelsAmount || renderer.jewels || renderer.jewelAmount || renderer.rubies || candidateHeader?.jewelsAmount || candidateHeader?.jewels || candidateHeader?.jewelAmount || candidateHeader?.rubies || item?.jewelsAmount || item?.jewels || item?.jewelAmount || item?.rubies);
        } else if (giftName) {
          const cleanKey = giftName.toLowerCase().replace(/\.+$/, '').trim();
          if (YOUTUBE_GIFT_JEWELS_MAP[cleanKey]) {
            jewels = String(YOUTUBE_GIFT_JEWELS_MAP[cleanKey]);
          } else if (YOUTUBE_GIFT_JEWELS_MAP[giftName.toLowerCase().trim()]) {
            jewels = String(YOUTUBE_GIFT_JEWELS_MAP[giftName.toLowerCase().trim()]);
          }
        }

        // Check candidateHeader subtitle or renderer subtitle for jewel amount
        if (!jewels) {
          const subtitleText = candidateHeader?.subtitle?.simpleText || renderer.subtitle?.simpleText || '';
          const sm = subtitleText.match(/(\d+)\s*jewels?/i);
          if (sm) jewels = sm[1];
        }

        // Check if message runs or text has jewel amount (e.g. "50 Jewels")
        if (!jewels && text) {
          const jm = text.match(/(\d+)\s*jewels?/i);
          if (jm) jewels = jm[1];
        }

        if (!jewels) jewels = '10';

        giftDetails = {
          name: giftName,
          jewels: jewels,
          imageUrl: giftImageUrl
        };

        if (!text) {
          text = `sent ${giftName}${jewels ? ` for ${jewels} Jewels` : ''}`;
          parts.push({ type: 'text', content: text });
        } else if (isGift && jewels && !/jewels?/i.test(text)) {
          text = `${text.trim()} for ${jewels} Jewels`;
          const textPart = parts.find(p => p.type === 'text');
          if (textPart) {
            textPart.content = text;
          } else {
            parts.push({ type: 'text', content: text });
          }
        }
      }

      // Check text for sent gifts (e.g. "@heliqx sent Star" or "Suraj sent Vada Pav" or "vidi_1118 sent Gold coin for 10 Jewels" or "sent 50 Jewels")
      let detectedAuthorFromText = null;
      if (text && eventType !== 'subscription' && eventType !== 'moderation') {
        const detectedGift = detectGiftFromText(text, parts);
        if (detectedGift) {
          if (!isGift) {
            isGift = true;
            isSystemEvent = true;
            eventType = 'gift';
            const emotePart = parts.find(p => p.type === 'emote');
            giftDetails = {
              name: detectedGift.giftName,
              jewels: detectedGift.jewels,
              imageUrl: emotePart?.url || null
            };
          }
          if (detectedGift.authorFromText) {
            detectedAuthorFromText = detectedGift.authorFromText;
          }
        }
      }

      if (isSystemEvent && eventType === 'subscription' && !renderer.message) {
        text = text || (eventDetails?.tier || 'Joined Channel Membership!');
        if (parts.length === 0) {
          parts.push({
            type: 'text',
            content: text
          });
        }
      }

      if (isSystemEvent && eventType === 'moderation') {
        let tm = text.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)\s+for\s+([0-9]+\s*[a-zA-Z]+)\s+by\s+@?([^\s.]+)/i);
        if (tm) {
          const targetUser = tm[1].replace(/^@+/, '').trim();
          const duration = tm[2].trim().replace(/\s+/g, ' ');
          const modUser = tm[3].replace(/^@+/, '').replace(/\.$/, '').trim();
          eventDetails = { targetUser, modUser, duration, action: 'timeout' };
          text = `@${targetUser} was timed out by @${modUser} for ${duration}.`;
          if (this.onMessageDeleted) {
            this.onMessageDeleted(null, targetUser, modUser, channelName, text, duration);
          }
        } else {
          tm = text.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)\s+by\s+@?([^\s.]+)(?:\s+for\s+([0-9]+\s*[a-zA-Z]+))?/i);
          if (tm) {
            const targetUser = tm[1].replace(/^@+/, '').trim();
            const modUser = tm[2].replace(/^@+/, '').replace(/\.$/, '').trim();
            const duration = tm[3] ? tm[3].trim().replace(/\s+/g, ' ') : null;
            eventDetails = { targetUser, modUser, duration, action: 'timeout' };
            text = duration 
              ? `@${targetUser} was timed out by @${modUser} for ${duration}.`
              : `@${targetUser} was timed out by @${modUser}.`;
            if (this.onMessageDeleted) {
              this.onMessageDeleted(null, targetUser, modUser, channelName, text, duration);
            }
          } else {
            // Case C: @user was put on timeout (optionally: for <duration>) without explicit "by @mod"
            tm = text.match(/(?:^|\s)@?([^\s]+(?:\s+[^\s]+)*?)\s+was\s+(?:put\s+on\s+timeout|timed\s+out)(?:\s+for\s+([0-9]+\s*[a-zA-Z]+))?/i);
            if (tm) {
              const targetUser = tm[1].replace(/^@+/, '').trim();
              const duration = tm[2] ? tm[2].trim().replace(/\s+/g, ' ') : null;
              eventDetails = { targetUser, duration, action: 'timeout' };
              text = duration
                ? `@${targetUser} was timed out for ${duration}.`
                : `@${targetUser} was timed out.`;
              if (this.onMessageDeleted) {
                this.onMessageDeleted(null, targetUser, null, channelName, text, duration);
              }
            }
          }
        }
      }

      const isModEvent = isSystemEvent && eventType === 'moderation';
      const headerRenderer = renderer.header?.liveChatPaidGiftHeaderRenderer || 
                             renderer.header?.liveChatSponsorshipsHeaderRenderer || 
                             renderer.header?.liveChatHeaderRenderer || 
                             renderer.header;

      const authorCandidates = [renderer, headerRenderer, item, passedItem, tickerRenderer, action].filter(Boolean);

      const authorChannelId = isModEvent ? null : extractAuthorChannelId(authorCandidates);
      let rawHandle = isModEvent ? 'System' : extractAuthorName(authorCandidates, text);
      if (!isModEvent && (rawHandle === 'anon' || !rawHandle) && detectedAuthorFromText) {
        rawHandle = detectedAuthorFromText;
      }
      if (!isModEvent && (rawHandle === 'anon' || !rawHandle) && authorChannelId && YOUTUBE_NAME_CACHE.has(authorChannelId)) {
        rawHandle = YOUTUBE_NAME_CACHE.get(authorChannelId);
      }
      const username = isModEvent ? 'System' : rawHandle.replace(/^@+/, '').toLowerCase().replace(/\s+/g, '');

      let displayName = isModEvent ? 'System' : rawHandle.replace(/^@+/, '');
      if (!isModEvent && authorChannelId && YOUTUBE_NAME_CACHE.has(authorChannelId)) {
        displayName = YOUTUBE_NAME_CACHE.get(authorChannelId);
      }
      if (!isModEvent && authorChannelId && displayName && displayName !== 'anon') {
        YOUTUBE_NAME_CACHE.set(authorChannelId, displayName);
      }

      // If gift event and text begins with author's name, clean up text so username isn't duplicated in UI
      if (isGift && text) {
        const nameToClean = (rawHandle && rawHandle !== 'anon') ? rawHandle : (detectedAuthorFromText || '');
        if (nameToClean) {
          const nameEscaped = nameToClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const userEscaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const cleanPattern = new RegExp(`^(?:@?(?:${nameEscaped}|${userEscaped}|anon)\\s+)?(sent|gifted)\\b`, 'i');
          if (cleanPattern.test(text.trim())) {
            text = text.trim().replace(cleanPattern, '$1');
          }
        }
      }

      // Determine badges and badge image URLs
      const badges = [];
      const badgeImages = {};
      if (isSystemEvent) {
        if (eventType === 'donation') badges.push('donation');
        if (eventType === 'subscription') badges.push('member');
      }
      let youtubeRank = null;

      // Scan all potential badge containers across candidates
      const allBadgeSources = [];
      for (const cand of authorCandidates) {
        if (!cand || typeof cand !== 'object') continue;
        if (Array.isArray(cand.authorBadges)) allBadgeSources.push(...cand.authorBadges);
        if (Array.isArray(cand.badges)) allBadgeSources.push(...cand.badges);
        if (Array.isArray(cand.authorNameBadges)) allBadgeSources.push(...cand.authorNameBadges);
        if (cand.authorNameBadge) allBadgeSources.push(cand.authorNameBadge);
        if (Array.isArray(cand.rankingBadges)) allBadgeSources.push(...cand.rankingBadges);
        if (Array.isArray(cand.leaderboardBadges)) allBadgeSources.push(...cand.leaderboardBadges);
        if (Array.isArray(cand.customBadges)) allBadgeSources.push(...cand.customBadges);
        if (cand.authorRankingBadge) allBadgeSources.push(cand.authorRankingBadge);
        if (cand.rankingBadge) allBadgeSources.push(cand.rankingBadge);
        if (cand.leaderboardBadge) allBadgeSources.push(cand.leaderboardBadge);
        if (cand.topChatterBadge) allBadgeSources.push(cand.topChatterBadge);
        if (Array.isArray(cand.beforeContentButtons)) allBadgeSources.push(...cand.beforeContentButtons);
        if (Array.isArray(cand.afterContentButtons)) allBadgeSources.push(...cand.afterContentButtons);
        if (Array.isArray(cand.inlineActionButtons)) allBadgeSources.push(...cand.inlineActionButtons);
        if (Array.isArray(cand.inline_action_buttons)) allBadgeSources.push(...cand.inline_action_buttons);
      }

      // Check whole renderer for direct crown/rank buttons or fields
      const wholeRendererRank = extractRankFromBadge(renderer);
      if (wholeRendererRank && wholeRendererRank >= 1 && wholeRendererRank <= 3) {
        youtubeRank = wholeRendererRank;
        if (!badges.includes(`rank_${wholeRendererRank}`)) badges.push(`rank_${wholeRendererRank}`);
      }

      if (allBadgeSources.length > 0) {
        allBadgeSources.forEach(b => {
          if (!b) return;
          const badgeRenderer = b.liveChatAuthorBadgeRenderer || 
                                b.liveChatLeaderboardBadgeRenderer || 
                                b.liveChatContributorBadgeRenderer || 
                                b.liveChatRankingBadgeRenderer || 
                                b.authorBadgeRenderer || 
                                b;

          const rawJson = JSON.stringify(b);
          const rawLower = rawJson.toLowerCase();
          const tooltip = String(
            badgeRenderer.tooltip || 
            badgeRenderer.accessibility?.accessibilityData?.label || 
            badgeRenderer.customThumbnail?.accessibility?.accessibilityData?.label ||
            badgeRenderer.label ||
            badgeRenderer.icon?.iconType ||
            ''
          ).trim();
          const tooltipLower = tooltip.toLowerCase();
          const iconType = String(badgeRenderer.icon?.iconType || '').toUpperCase();
          const thumbs = badgeRenderer.customThumbnail?.thumbnails || [];
          let iconUrl = null;
          if (thumbs.length > 0) {
            iconUrl = normalizeUrl(thumbs[thumbs.length - 1]?.url || thumbs[0]?.url);
          }
          const lowerUrl = (iconUrl || '').toLowerCase();

          // 1. Standard badges
          if (tooltipLower.includes('moderator') || rawLower.includes('"moderator"') || iconType === 'MODERATOR') {
            if (!badges.includes('moderator')) badges.push('moderator');
            if (iconUrl) badgeImages['moderator'] = iconUrl;
          } else if (tooltipLower.includes('owner') || tooltipLower.includes('broadcaster') || iconType === 'OWNER' || rawLower.includes('"owner"')) {
            if (!badges.includes('broadcaster')) badges.push('broadcaster');
            if (iconUrl) badgeImages['broadcaster'] = iconUrl;
          } else if (tooltipLower.includes('verified') || iconType === 'VERIFIED' || rawLower.includes('"verified"')) {
            if (!badges.includes('verified')) badges.push('verified');
            if (iconUrl) badgeImages['verified'] = iconUrl;
          }

          // 2. Check if this badge is a Top Contributor / Leaderboard Rank (#1, #2, #3)
          const rankNum = extractRankFromBadge(b);
          if (rankNum && rankNum >= 1 && rankNum <= 3) {
            youtubeRank = rankNum;
            if (!badges.includes(`rank_${rankNum}`)) badges.push(`rank_${rankNum}`);
          } else if (
            tooltipLower.includes('member') || 
            tooltipLower.includes('sponsor') || 
            tooltipLower.includes('subscriber') || 
            tooltipLower.includes('month') || 
            tooltipLower.includes('year') ||
            tooltipLower.includes('सदस्य') ||
            (badgeRenderer.customThumbnail && !iconType && !rankNum)
          ) {
            if (!badges.includes('member')) badges.push('member');
            if (iconUrl) badgeImages['member'] = iconUrl;
          }
        });
      }

      // Check direct renderer rank fields if not found in badges
      if (!youtubeRank) {
        const directRank = renderer.authorRank || renderer.youtubeRank || renderer.topChatterRank || renderer.leaderboardRank || renderer.topFanRank || (renderer.isTopContributor ? 1 : null);
        if (directRank && directRank >= 1 && directRank <= 3) {
          youtubeRank = directRank;
          badges.push(`rank_${directRank}`);
        }
      }

      const pollKey = (channelName || '').toLowerCase().replace('@', '').trim();
      const poll = this.activePolls.get(pollKey) || this.activePolls.get(channelName);
      const isShorts = poll ? poll.isShorts : false;

      // Check if user has a rank recorded in the active poll
      if (!youtubeRank && poll && poll.getRankForUser) {
        const userKeys = [authorChannelId, username, displayName].filter(Boolean);
        const pollRank = poll.getRankForUser(userKeys);
        if (pollRank && pollRank >= 1 && pollRank <= 3) {
          youtubeRank = pollRank;
          badges.push(`rank_${pollRank}`);
        }
      }

      // If youtubeRank was found, record it in poll so subsequent messages dynamically track this slot
      if (youtubeRank && poll && poll.recordExplicitRank) {
        const userKeys = [authorChannelId, username, displayName].filter(Boolean);
        poll.recordExplicitRank(userKeys, youtubeRank);
      }

      // Check if user is a bot
      const lowerUser = username.toLowerCase();
      const knownBots = ['nightbot', 'streamelements', 'wizebot', 'moobot', 'kickbot', 'botrix', 'botrixoficial', 'botrixofficial', 'streamlabs', 'fossabot', 'soundalerts', 'kbot'];
      if (knownBots.includes(lowerUser) || (lowerUser.endsWith('bot') && lowerUser.length > 3)) {
        badges.push('bot');
      }

      const color = this.getRandomColor(username);
      // Use highest-quality thumbnail upgraded to 1280px
      const avatar = isModEvent ? null : extractAuthorPhoto(authorCandidates);
      if (avatar) {
        if (authorChannelId) YOUTUBE_USER_AVATAR_CACHE.set(authorChannelId, avatar);
        if (rawHandle && rawHandle !== 'anon') {
          YOUTUBE_USER_AVATAR_CACHE.set(rawHandle.replace(/^@+/, '').toLowerCase(), avatar);
        }
      }

      let deleteParams = null;
      let timeoutParams = null;
      let banParams = null;
      const actionButtons = renderer.inline_action_buttons || renderer.inlineActionButtons || [];
      if (Array.isArray(actionButtons)) {
        for (const b of actionButtons) {
          const btnData = b.buttonRenderer || b;
          const label = (btnData.text?.runs?.[0]?.text || btnData.tooltip || btnData.icon?.iconType || btnData.icon_type || btnData.label || '').toLowerCase();
          const iconType = (btnData.icon_type || btnData.iconType || btnData.icon?.iconType || '').toLowerCase();
          const endpoint = btnData?.serviceEndpoint || btnData?.endpoint;
          const params = endpoint?.payload?.params || endpoint?.moderateLiveChatEndpoint?.params || null;

          if (label.includes('remove') || label.includes('delete') || iconType.includes('delete')) {
            deleteParams = params;
          } else if (label.includes('timeout') || label.includes('hourglass') || iconType.includes('hourglass')) {
            timeoutParams = params;
          } else if (label.includes('hide') || label.includes('ban') || label.includes('remove_circle') || iconType.includes('remove_circle')) {
            banParams = params;
          }
        }
      }

      const menuEndpoint = renderer.menu_endpoint || renderer.menuEndpoint || renderer.contextMenuEndpoint;
      const menuParams = menuEndpoint?.payload?.params ||
                         menuEndpoint?.command?.liveChatItemContextMenuEndpoint?.params ||
                         menuEndpoint?.liveChatItemContextMenuEndpoint?.params ||
                         menuEndpoint?.contextMenuEndpoint?.params ||
                         menuEndpoint?.params ||
                         (typeof menuEndpoint === 'string' ? menuEndpoint : null);

      const parsedMsg = {
        id: renderer.id || item?.id || Math.random().toString(36).substring(2, 11),
        platform: 'youtube',
        isShorts: isShorts,
        videoId: poll ? poll.videoId : null,
        liveChatId: poll ? poll.liveChatId : null,
        deleteParams: deleteParams,
        timeoutParams: timeoutParams,
        banParams: banParams,
        menuParams: menuParams,
        channel: channelName.toLowerCase(),
        username: username,
        displayName: displayName,
        channelId: authorChannelId,
        authorChannelId: authorChannelId,
        authorExternalChannelId: authorChannelId,
        color: color,
        text: text.trim(),
        parts: parts,
        avatar: isModEvent ? null : avatar,
        avatarUrl: isModEvent ? null : avatar,
        badges: Array.from(new Set(badges)),
        badgeImages: badgeImages,
        youtubeRank: youtubeRank,
        isGift: isGift,
        giftDetails: giftDetails,
        isSystemEvent,
        eventType,
        eventDetails,
        rawTimestamp: (() => {
          const timeStr = renderer.timestampUsec || 
                          renderer.header?.liveChatSponsorshipsHeaderRenderer?.timestampUsec ||
                          renderer.header?.liveChatSponsorshipsHeaderRenderer?.primaryText?.runs?.[0]?.timestampUsec ||
                          renderer.headerSubtext?.runs?.[0]?.timestampUsec ||
                          renderer.purchaseAmountText?.timestampUsec ||
                          (action.liveChatTextMessageRenderer && action.liveChatTextMessageRenderer.timestampUsec);
          if (timeStr) {
            const usec = parseInt(timeStr, 10);
            if (!isNaN(usec) && usec > 0) return Math.floor(usec / 1000);
          }
          
          // If all else fails, use a recursive search to find any timestampUsec
          try {
            const str = JSON.stringify(renderer);
            const match = str.match(/"timestampUsec":"(\d+)"/);
            if (match && match[1]) {
              const usec = parseInt(match[1], 10);
              if (!isNaN(usec) && usec > 0) return Math.floor(usec / 1000);
            }
          } catch(e) {}
          
          return Date.now();
        })(),
        timestamp: (() => {
          const timeStr = renderer.timestampUsec || 
                          renderer.header?.liveChatSponsorshipsHeaderRenderer?.timestampUsec ||
                          renderer.header?.liveChatSponsorshipsHeaderRenderer?.primaryText?.runs?.[0]?.timestampUsec ||
                          renderer.headerSubtext?.runs?.[0]?.timestampUsec ||
                          renderer.purchaseAmountText?.timestampUsec;
          if (timeStr) {
            const usec = parseInt(timeStr, 10);
            if (!isNaN(usec) && usec > 0) {
              return new Date(Math.floor(usec / 1000)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
            }
          }
          
          try {
            const str = JSON.stringify(renderer);
            const match = str.match(/"timestampUsec":"(\d+)"/);
            if (match && match[1]) {
              const usec = parseInt(match[1], 10);
              if (!isNaN(usec) && usec > 0) {
                 return new Date(Math.floor(usec / 1000)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
              }
            }
          } catch(e) {}
          
          return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
        })(),
        youtubeChatMode: poll ? poll.chatMode : 'live'
      };

      if (authorChannelId && !YOUTUBE_NAME_CACHE.has(authorChannelId)) {
        this.resolveChannelName(authorChannelId).then(realName => {
          if (realName) {
            parsedMsg.displayName = realName;
            if (this.onNameResolved) {
              this.onNameResolved(authorChannelId, realName);
            }
          }
        });
      }

      this.onMessage(parsedMsg);

    } catch (err) {
      console.error('Error parsing YouTube chat item:', err, action);
    }
  }

  getRandomColor(username) {
    const colors = [
      '#FF0000', '#FF4500', '#FF6347', '#FF7F50',
      '#DAA520', '#B22222', '#D2691E', '#CD5C5C'
    ];
    let hash = 0;
    for (let i = 0; i < username.length; i++) {
      hash = username.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idx = Math.abs(hash) % colors.length;
    return colors[idx];
  }
}

function normalizeUrl(url) {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return 'https:' + trimmed;
  }
  return 'https://' + trimmed;
}

export function extractAuthorName(candidates, text) {
  const getText = (val) => {
    if (!val) return null;
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val.simpleText === 'string' && val.simpleText.trim()) return val.simpleText.trim();
    if (typeof val.content === 'string' && val.content.trim()) return val.content.trim();
    if (typeof val.text === 'string' && val.text.trim()) return val.text.trim();
    if (Array.isArray(val.runs) && val.runs.length > 0) {
      const t = val.runs.map(r => r?.text || '').join('').trim();
      if (t) return t;
    }
    return null;
  };

  const isInvalid = (name) => {
    if (!name || typeof name !== 'string') return true;
    const lower = name.toLowerCase().replace(/^@+/, '').trim();
    return !lower || ['anon', 'someone', 'you', 'system', 'null', 'undefined'].includes(lower);
  };

  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const subHeader = cand.header?.liveChatPaidGiftHeaderRenderer || 
                      cand.header?.liveChatSponsorshipsHeaderRenderer || 
                      cand.header?.liveChatHeaderRenderer || 
                      cand.header?.liveChatPaidStickerHeaderRenderer ||
                      cand.header;
    const allCands = subHeader ? [cand, subHeader] : [cand];

    for (const c of allCands) {
      // 1. Direct fields
      const direct = getText(c.authorName) ||
                     getText(c.author?.name) ||
                     getText(c.author?.displayName) ||
                     getText(c.author) ||
                     getText(c.authorDisplayName) ||
                     getText(c.authorNameText) ||
                     getText(c.senderName) ||
                     getText(c.sender?.name) ||
                     getText(c.sender?.displayName) ||
                     getText(c.sender) ||
                     getText(c.senderDisplayName) ||
                     getText(c.chatterName) ||
                     getText(c.userName) ||
                     getText(c.username);
      if (direct && !isInvalid(direct)) {
        return direct;
      }

      // 2. Context Menu & Accessibility labels (e.g. "Chat actions for @墨墨-w8n")
      const contextLabel = c.contextMenuAccessibility?.accessibilityData?.label ||
                           c.contextMenuButton?.accessibility?.accessibilityData?.label ||
                           c.menuEndpoint?.accessibility?.accessibilityData?.label ||
                           c.overflowMenu?.accessibility?.accessibilityData?.label;
      if (typeof contextLabel === 'string') {
        const m = contextLabel.match(/(?:actions|options|menu)\s+for\s+@?([^\s.]+)/i) ||
                  contextLabel.match(/(?:actions|options)\s+for\s+@?([^\r\n]+)$/i);
        if (m && m[1] && !isInvalid(m[1])) {
          return m[1].trim();
        }
      }

      // 3. Message accessibility label (e.g. "@墨墨-w8n sent Gold coin for 10 Jewels")
      const accessLabel = c.accessibility?.accessibilityData?.label ||
                          c.accessibilityData?.label;
      if (typeof accessLabel === 'string') {
        const cleanAccess = accessLabel.replace(/^(?:\[?\d+:\d+(?:\s*[AP]M)?\]?,?\s*)/i, '').trim();
        const am = cleanAccess.match(/^(?:@)?([^\s:]+(?:\s+[^\s:]+)*?)\s+(?:sent|gifted|sponsored|joined|bought)\b/i) ||
                   cleanAccess.match(/^(?:@)?([^\s:]+):/);
        if (am && am[1] && !isInvalid(am[1])) {
          return am[1].trim();
        }
      }

      // 4. Check headerText / primaryText runs for author
      if (Array.isArray(c.headerText?.runs)) {
        for (const r of c.headerText.runs) {
          if (r?.text && r.text.startsWith('@') && !isInvalid(r.text)) {
            return r.text.trim();
          }
        }
      }
      if (Array.isArray(c.primaryText?.runs)) {
        for (const r of c.primaryText.runs) {
          if (r?.text && r.text.startsWith('@') && !isInvalid(r.text)) {
            return r.text.trim();
          }
        }
      }
    }
  }

  // Deep recursive visitor across all candidates to catch any nested author/sender/contextMenu
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    let foundName = null;
    const visit = (node, depth = 0) => {
      if (foundName || !node || typeof node !== 'object' || depth > 8) return;
      if (Array.isArray(node)) {
        node.forEach(n => visit(n, depth + 1));
        return;
      }
      for (const k of Object.keys(node)) {
        if (/^(?:authorName|senderName|authorDisplayName|senderDisplayName|chatterName)$/i.test(k)) {
          const t = getText(node[k]);
          if (t && !isInvalid(t)) {
            foundName = t;
            return;
          }
        }
        if (/^(?:contextMenuAccessibility|accessibility)$/i.test(k)) {
          const l = node[k]?.accessibilityData?.label;
          if (typeof l === 'string') {
            const m = l.match(/(?:actions|options|menu)\s+for\s+@?([^\s.]+)/i) ||
                      l.replace(/^(?:\[?\d+:\d+(?:\s*[AP]M)?\]?,?\s*)/i, '').match(/^(?:@)?([^\s:]+(?:\s+[^\s:]+)*?)\s+(?:sent|gifted)\b/i);
            if (m && m[1] && !isInvalid(m[1])) {
              foundName = m[1].trim();
              return;
            }
          }
        }
      }
      for (const k of Object.keys(node)) {
        visit(node[k], depth + 1);
      }
    };
    visit(cand);
    if (foundName) return foundName;
  }

  // Fallback: extract from text if it starts with "@user sent" or "user sent"
  if (text && typeof text === 'string') {
    const cleanText = text.replace(/^(?:\[?\d+:\d+(?:\s*[AP]M)?\]?,?\s*)/i, '').trim();
    const match = cleanText.match(/^(?:@)?([^\s:]+(?:\s+[^\s:]+)*?)\s+(?:sent|gifted)\b/i);
    if (match && match[1] && !isInvalid(match[1])) {
      return match[1].trim();
    }
  }

  return 'anon';
}

export function extractAuthorPhoto(candidates) {
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const subHeader = cand.header?.liveChatPaidGiftHeaderRenderer || 
                      cand.header?.liveChatSponsorshipsHeaderRenderer || 
                      cand.header?.liveChatHeaderRenderer || 
                      cand.header?.liveChatPaidStickerHeaderRenderer ||
                      cand.header;
    const allCands = subHeader ? [cand, subHeader] : [cand];

    for (const c of allCands) {
      const thumbs = c.authorPhoto?.thumbnails ||
                     c.authorThumbnail?.thumbnails ||
                     c.authorThumbnails ||
                     c.author?.thumbnails ||
                     c.author?.photo?.thumbnails ||
                     c.author?.avatar?.thumbnails ||
                     (c.authorPhoto?.thumbnail ? [c.authorPhoto.thumbnail] : null) ||
                     c.authorPhoto?.sources ||
                     c.senderPhoto?.thumbnails ||
                     c.senderThumbnail?.thumbnails ||
                     c.senderAvatar?.thumbnails ||
                     c.sender?.thumbnails ||
                     c.avatar?.thumbnails ||
                     c.avatarPhoto?.thumbnails ||
                     c.avatarThumbnail?.thumbnails ||
                     c.avatarViewModel?.image?.sources;

      let url = null;
      if (Array.isArray(thumbs) && thumbs.length > 0) {
        url = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url;
      } else if (typeof c.authorPhoto === 'string') {
        url = c.authorPhoto;
      } else if (typeof c.authorThumbnail === 'string') {
        url = c.authorThumbnail;
      } else if (typeof c.authorPhoto?.url === 'string') {
        url = c.authorPhoto.url;
      } else if (typeof c.authorThumbnail?.url === 'string') {
        url = c.authorThumbnail.url;
      } else if (typeof c.author?.avatarUrl === 'string') {
        url = c.author.avatarUrl;
      } else if (typeof c.author?.photoUrl === 'string') {
        url = c.author.photoUrl;
      } else if (typeof c.author?.photo === 'string') {
        url = c.author.photo;
      } else if (typeof c.senderPhoto === 'string') {
        url = c.senderPhoto;
      } else if (typeof c.senderAvatar === 'string') {
        url = c.senderAvatar;
      } else if (typeof c.avatar === 'string') {
        url = c.avatar;
      }

      if (url) {
        url = normalizeUrl(url);
        if (url && typeof url === 'string' && (url.includes('googleusercontent.com') || url.includes('ggpht.com') || url.includes('youtube.com') || url.includes('ytimg.com'))) {
          if (/=s\d+/.test(url)) {
            url = url.replace(/=s\d+/, '=s1280');
          } else if (!url.includes('=')) {
            url = `${url}=s1280`;
          }
        }
        return url;
      }
    }
  }

  // Deep recursive visitor across all candidates to find any user profile picture
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    let foundPhoto = null;
    const visit = (node, depth = 0, isAuthorContext = false) => {
      if (foundPhoto || !node || typeof node !== 'object' || depth > 8) return;
      if (Array.isArray(node)) {
        node.forEach(n => visit(n, depth + 1, isAuthorContext));
        return;
      }

      for (const k of Object.keys(node)) {
        const val = node[k];
        const authorMatch = isAuthorContext || /^(?:author|sender|avatar|user|profilePhoto|authorPhoto)$/i.test(k);
        
        if (typeof val === 'string' && val.startsWith('http')) {
          const norm = normalizeUrl(val);
          if (norm && (norm.includes('yt3.ggpht.com') || norm.includes('yt4.ggpht.com') || norm.includes('googleusercontent.com'))) {
            if (!/sticker|pdg|gift|badge|emoji/i.test(norm) && (authorMatch || norm.includes('=s') || norm.includes('/photo'))) {
              foundPhoto = norm;
              return;
            }
          }
        }

        visit(val, depth + 1, authorMatch);
      }
    };
    visit(cand);
    if (foundPhoto) {
      if (/=s\d+/.test(foundPhoto)) {
        foundPhoto = foundPhoto.replace(/=s\d+/, '=s1280');
      } else if (!foundPhoto.includes('=')) {
        foundPhoto = `${foundPhoto}=s1280`;
      }
      return foundPhoto;
    }
  }

  // Fallback to global user avatar cache
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const channelId = cand.authorExternalChannelId || cand.authorChannelId || cand.channelId;
    if (channelId && YOUTUBE_USER_AVATAR_CACHE.has(channelId)) {
      return YOUTUBE_USER_AVATAR_CACHE.get(channelId);
    }
    const name = cand.authorName?.simpleText || (typeof cand.authorName === 'string' ? cand.authorName : null);
    if (name) {
      const clean = name.toLowerCase().replace(/^@+/, '');
      if (YOUTUBE_USER_AVATAR_CACHE.has(clean)) {
        return YOUTUBE_USER_AVATAR_CACHE.get(clean);
      }
    }
  }

  return null;
}

export function extractAuthorChannelId(candidates) {
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const subHeader = cand.header?.liveChatPaidGiftHeaderRenderer || 
                      cand.header?.liveChatSponsorshipsHeaderRenderer || 
                      cand.header?.liveChatHeaderRenderer || 
                      cand.header?.liveChatPaidStickerHeaderRenderer ||
                      cand.header;
    const allCands = subHeader ? [cand, subHeader] : [cand];

    for (const c of allCands) {
      const id = c.authorExternalChannelId ||
                 c.authorChannelId ||
                 c.externalChannelId ||
                 c.channelId ||
                 c.senderExternalChannelId ||
                 c.senderChannelId ||
                 c.author?.channelId ||
                 c.author?.externalChannelId ||
                 c.author?.id ||
                 c.sender?.channelId ||
                 c.sender?.externalChannelId ||
                 c.contextMenuEndpoint?.payload?.browseEndpoint?.browseId ||
                 c.authorEndpoint?.browseEndpoint?.browseId ||
                 c.serviceEndpoint?.browseEndpoint?.browseId;
      if (typeof id === 'string' && /^UC[a-zA-Z0-9_-]{22}$/.test(id.trim())) {
        return id.trim();
      }
    }
  }

  // Deep recursive visitor for channel ID
  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    let foundId = null;
    const visit = (node, depth = 0) => {
      if (foundId || !node || typeof node !== 'object' || depth > 8) return;
      if (Array.isArray(node)) {
        node.forEach(n => visit(n, depth + 1));
        return;
      }
      for (const k of Object.keys(node)) {
        const val = node[k];
        if (typeof val === 'string' && /^UC[a-zA-Z0-9_-]{22}$/.test(val.trim())) {
          foundId = val.trim();
          return;
        }
        visit(val, depth + 1);
      }
    };
    visit(cand);
    if (foundId) return foundId;
  }

  return null;
}

export function extractRankFromBadge(b) {
  if (!b) return null;
  const badgeRenderer = b.liveChatAuthorBadgeRenderer || 
                        b.liveChatLeaderboardBadgeRenderer || 
                        b.liveChatContributorBadgeRenderer || 
                        b.liveChatRankingBadgeRenderer || 
                        b.liveChatTopChatterBadgeRenderer ||
                        b.authorBadgeRenderer || 
                        b.authorRankingBadgeRenderer ||
                        b.buttonViewModel ||
                        b.buttonRenderer ||
                        b;

  const rawJson = JSON.stringify(b);
  const rawLower = rawJson.toLowerCase();

  const tooltip = String(
    badgeRenderer.title ||
    badgeRenderer.accessibilityText ||
    badgeRenderer.tooltip || 
    badgeRenderer.accessibility?.accessibilityData?.label || 
    badgeRenderer.customThumbnail?.accessibility?.accessibilityData?.label ||
    badgeRenderer.label ||
    badgeRenderer.icon?.iconType ||
    badgeRenderer.iconName ||
    ''
  ).trim();
  const tooltipLower = tooltip.toLowerCase();

  const iconType = String(badgeRenderer.icon?.iconType || badgeRenderer.iconName || '').toUpperCase();
  const thumbs = badgeRenderer.customThumbnail?.thumbnails || [];
  const iconUrl = (thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '').toLowerCase();

  // If this is clearly a moderator, owner, or verified badge, return null unless it explicitly has a crown/rank
  if (
    (tooltipLower.includes('moderator') || iconType === 'MODERATOR' || 
    tooltipLower.includes('owner') || iconType === 'OWNER' || 
    tooltipLower.includes('verified') || iconType === 'VERIFIED') &&
    !iconType.includes('CROWN') && !tooltipLower.includes('#')
  ) {
    return null;
  }

  // If it's a member duration tooltip like "Member (2 months)" or "Member for 2 years", it is NOT a leaderboard rank
  if (
    tooltipLower.includes('month') || 
    tooltipLower.includes('year') || 
    tooltipLower.includes('member (') || 
    tooltipLower.includes('member for') ||
    tooltipLower.includes('subscribed for') ||
    tooltipLower.includes('सदस्य (')
  ) {
    return null;
  }

  // 1. Icon type check
  if (iconType.includes('LEADERBOARD_1') || iconType.includes('RANK_1') || iconType.includes('SUPER_CHAT_1')) return 1;
  if (iconType.includes('LEADERBOARD_2') || iconType.includes('RANK_2') || iconType.includes('SUPER_CHAT_2')) return 2;
  if (iconType.includes('LEADERBOARD_3') || iconType.includes('RANK_3') || iconType.includes('SUPER_CHAT_3')) return 3;

  // 2. Exact string match on tooltip or label: "#1", "#2", "#3", "1", "2", "3", "1st", "2nd", "3rd"
  if (/^#?\s*1(?:\s*st)?$/i.test(tooltip)) return 1;
  if (/^#?\s*2(?:\s*nd)?$/i.test(tooltip)) return 2;
  if (/^#?\s*3(?:\s*rd)?$/i.test(tooltip)) return 3;

  // 3. Regex match in tooltip or label (English, Hindi, Russian, Spanish, French, etc.)
  const rankRegex = /(?:#|№|n\.º|nº|rank\s*|top\s*(?:fan|contributor|giver|member|chatter)?\s*#?|शीर्ष\s*|योगदानकर्ता\s*#?|रैंक\s*)\s*([1-3])\b/i;
  const match = tooltip.match(rankRegex) || rawLower.match(/(?:"tooltip"|"label"|"title"|"accessibilitytext")\s*:\s*"[^"]*?(?:#|№|n\.º|rank|top|शीर्ष|रैंक)[^\d]*?([1-3])\b/i);
  if (match && match[1]) {
    return parseInt(match[1], 10);
  }

  // 4. Check if icon/url/json mentions crown or leaderboard or top contributor with 1..3
  if (iconType.includes('CROWN') || iconType.includes('LEADERBOARD') || iconType.includes('TOP_CHATTER') || iconUrl.includes('crown') || iconUrl.includes('top_fan') || rawLower.includes('crown') || rawLower.includes('leaderboard')) {
    const numM = tooltip.match(/([1-3])/) || iconUrl.match(/([1-3])/) || rawLower.match(/([1-3])/);
    if (numM) return parseInt(numM[1], 10);
  }

  // 5. Check raw json for "#1", "#2", "#3"
  if (rawLower.includes('"#1"') || rawLower.includes('"# 1"') || rawLower.includes('top contributor #1') || rawLower.includes('top fan #1') || rawLower.includes('leaderboard #1')) return 1;
  if (rawLower.includes('"#2"') || rawLower.includes('"# 2"') || rawLower.includes('top contributor #2') || rawLower.includes('top fan #2') || rawLower.includes('leaderboard #2')) return 2;
  if (rawLower.includes('"#3"') || rawLower.includes('"# 3"') || rawLower.includes('top contributor #3') || rawLower.includes('top fan #3') || rawLower.includes('leaderboard #3')) return 3;

  return null;
}

/**
 * Computes dynamic exclusive YouTube Top #1, #2, #3 Contributor / Leaderboard ranks.
 * Strictly mirrors YouTube Live Chat feed:
 * 1. Explicit YouTube badges (authorBadges, rankingBadges, crowns e.g. ARATHI K V #2).
 * 2. Verified Super Chat / Donation Leaderboard.
 * 3. NO synthetic message guessing: Users without a badge on YouTube NEVER get a badge.
 * 4. Broadcasters, moderators, and bots NEVER receive viewer contributor ranks.
 * 5. Strict exclusivity & displacement: at most ONE user holds each rank slot at any moment.
 *    If User A holds #2 and later User B takes #2, User A's #2 rank is removed.
 * Returns a Map of userKey -> rank (1, 2, or 3).
 */
export function calculateYoutubeTop3Ranks(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return new Map();

  const rankSlots = { 1: null, 2: null, 3: null };
  const userDonations = new Map(); // canonicalId -> { total: number, keys: Set<string>, lastTimestamp: number }

  const knownBots = new Set(['nightbot', 'streamelements', 'wizebot', 'moobot', 'kickbot', 'botrix', 'botrixoficial', 'botrixofficial', 'streamlabs', 'fossabot', 'soundalerts', 'kbot']);

  messages.forEach((msg, idx) => {
    if (!msg || msg.platform !== 'youtube') return;

    const isBroadcaster = (msg.badges && (msg.badges.includes('broadcaster') || msg.badges.includes('owner'))) || msg.isOwner || msg.isBroadcaster;
    const isBot = knownBots.has((msg.username || '').toLowerCase()) || (msg.userRole === 'bot');
    if (isBroadcaster || isBot) return;

    const keys = [
      msg.channelId,
      msg.authorChannelId,
      msg.authorExternalChannelId,
      msg.userId,
      msg.username,
      msg.displayName
    ].filter(Boolean).map(k => String(k).toLowerCase().trim());

    if (keys.length === 0) return;
    const canonicalId = (msg.authorChannelId || msg.channelId || msg.username || keys[0]).toLowerCase().trim();
    const timestamp = msg.rawTimestamp || (idx * 1000);

    // 1. Super Chat / Donation Leaderboard
    if (msg.isSystemEvent && msg.eventType === 'donation') {
      const amtStr = msg.eventDetails?.amount || '';
      const amt = parseFloat(String(amtStr).replace(/[^\d.]/g, ''));
      if (!isNaN(amt) && amt > 0) {
        const prev = userDonations.get(canonicalId) || { total: 0, keys: new Set(), lastTimestamp: timestamp };
        prev.total += amt;
        prev.lastTimestamp = Math.max(prev.lastTimestamp, timestamp);
        keys.forEach(k => prev.keys.add(k));
        userDonations.set(canonicalId, prev);
      }
    }

    // 2. Explicit YouTube rank badge
    let rank = (typeof msg.youtubeRank === 'number' && msg.youtubeRank >= 1 && msg.youtubeRank <= 3) 
      ? msg.youtubeRank 
      : null;

    if (!rank && Array.isArray(msg.badges)) {
      if (msg.badges.includes('rank_1')) rank = 1;
      else if (msg.badges.includes('rank_2')) rank = 2;
      else if (msg.badges.includes('rank_3')) rank = 3;
    }

    if (rank && rank >= 1 && rank <= 3) {
      // Vacate any other slot this user was in
      for (let r = 1; r <= 3; r++) {
        if (rankSlots[r] && (rankSlots[r].canonicalId === canonicalId || keys.some(k => rankSlots[r].keys.includes(k)))) {
          rankSlots[r] = null;
        }
      }
      // Assign slot to this user (displaces prior holder of this rank)
      rankSlots[rank] = {
        canonicalId,
        keys,
        timestamp
      };
    }
  });

  const top3Map = new Map();

  // Step 1: If Super Chat donations exist, assign unoccupied slots to top donors
  if (userDonations.size > 0) {
    const sortedDonors = Array.from(userDonations.values())
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        return b.lastTimestamp - a.lastTimestamp;
      });

    sortedDonors.slice(0, 3).forEach((donor, idx) => {
      const r = idx + 1;
      // Only assign if rank slot r is not occupied by an explicit YouTube badge
      if (!rankSlots[r]) {
        donor.keys.forEach(k => top3Map.set(k.toLowerCase().trim(), r));
      }
    });
  }

  // Step 2: Explicit ranks strictly populate and override
  for (let r = 1; r <= 3; r++) {
    const slot = rankSlots[r];
    if (slot && slot.keys) {
      // Clear any prior donation holder of rank r
      for (const [k, mappedRank] of Array.from(top3Map.entries())) {
        if (mappedRank === r) {
          top3Map.delete(k);
        }
      }
      slot.keys.forEach(k => {
        top3Map.set(k.toLowerCase().trim(), r);
      });
      if (slot.canonicalId) {
        top3Map.set(slot.canonicalId.toLowerCase().trim(), r);
      }
    }
  }

  return top3Map;
}



