import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { 
  Plus, 
  Trash2, 
  Settings, 
  Sliders, 
  Tv, 
  ExternalLink, 
  MessageSquare,
  Shield,
  Layers,
  LogOut,
  Loader2,
  Clock,
  Eye,
  X,
  Compass,
  Star,
  AtSign,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  PanelLeft,
  Globe,
  ThumbsUp,
  Gift,
  Crown
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  HeaderUtilityCluster,
  ProfilePillCard,
  UpdatesAndBugModals,
  useUpdatesSeenState,
} from '@/components/layout/SiteHeaderWidgets';
import {
  EarningIcon,
  MembershipIcon,
  TimeIcon,
  EyeIcon,
  EyeOffIcon,
  LikeIcon,
  NotesIcon,
  ChatIcon,
  AtSignIcon,
  SidebarOpenedIcon,
  SidebarClosedIcon,
  ChattersIcon,
  SettingsIcon,
  YoutubeJewelIcon
} from './CustomIcons';
import ChatFeed, { checkIsMentioned, GLOBAL_AVATAR_CACHE } from './ChatFeed';
import ChatInput from './ChatInput';
import SpidermanPet from './SpidermanPet';
import ChatterInsights from './ChatterInsights';
import ThreadModal from './ThreadModal';
import SettingsDrawer from './SettingsDrawer';
import PlatformLogo from './PlatformLogo';
import AnimatedDropdown from './ui/animated-dropdown';
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/interfaces-tooltip';
import { PortalToast } from '@/components/ui/PortalToast';
import { TwitchChatClient } from '../utils/twitchChat';
import { KickChatClient } from '../utils/kickChat';
import { YoutubeChatClient, calculateYoutubeTop3Ranks } from '../utils/youtubeChat';
import { ChatSimulator } from '../utils/simulator';
import {
  parseAmountString,
  detectCurrencySymbol,
  getHighResAvatarUrl,
  parseSuperchatEffectiveRupees,
  getJewelsRupeesEquivalent,
  getDurationForAmount
} from './HighlightOverlay';
import {
  parseExternalTipBotMessage,
  findMappedViewerByAlias,
  upsertTipUserMapping,
  rollbackTipUserMapping,
  refreshMappedProfileFromLiveChat
} from '../utils/tipUserMap';
import { convertDonationToTargetCurrency, initExchangeRates } from '../utils/currency';
import { isTtsSpam, sanitizeTtsText, ttsManager, speakMessage } from '../utils/ttsEngine';

export const isBotMessage = (msg) => {
  if (!msg) return false;
  const nameLower = (msg.username || '').toLowerCase().replace(/^@+/, '').trim();
  const displayLower = (msg.displayName || '').toLowerCase().replace(/^@+/, '').trim();
  const knownBots = ['streamelements', 'nightbot', 'wizebot', 'fossabot', 'moobot', 'botrix', 'soundalerts', 'streamlabs', 'kbot', 'botrixoficial', 'botrixofficial', 'kickbot'];
  if (knownBots.includes(nameLower) || knownBots.includes(displayLower)) return true;
  if (nameLower.endsWith('bot') || displayLower.endsWith('bot')) return true;
  if (Array.isArray(msg.badges) && (msg.badges.includes('bot') || msg.badges.includes('verified_bot'))) return true;
  if (msg.userRole === 'bot') return true;
  return false;
};
const isDefaultAvatar = (url) => {
  if (!url || typeof url !== 'string') return true;
  const lower = url.trim().toLowerCase();
  return lower === '' || 
         lower === 'default' || 
         lower === 'null' || 
         lower === 'undefined';
};

const getKickDefaultAvatarUrl = (username, id) => {
  let index = 1;
  const numId = parseInt(id);
  if (numId && !isNaN(numId)) {
    index = (numId % 6) + 1;
  } else if (username) {
    let hash = 0;
    const cleanUser = username.toLowerCase();
    for (let i = 0; i < cleanUser.length; i++) {
      hash = cleanUser.charCodeAt(i) + ((hash << 5) - hash);
    }
    index = (Math.abs(hash) % 6) + 1;
  }
  return `/kick-default-avatars/default-avatar-${index}.webp`;
};

const proxifyAvatarUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  let cleanUrl = url.trim();
  if (cleanUrl.startsWith('data:')) return cleanUrl;
  if (cleanUrl.startsWith('/kick-default-avatars/')) return cleanUrl;
  if (cleanUrl.startsWith('/api/kick/avatar')) return cleanUrl;
  if (cleanUrl.includes('files.kick.com')) return cleanUrl;
  if (cleanUrl.includes('yt3.ggpht.com')) return cleanUrl;
  if (cleanUrl.includes('static-cdn.jtvnw.net')) return cleanUrl;
  if (cleanUrl.includes('7tv.app')) return cleanUrl;
  if (cleanUrl.includes('weserv.nl')) return cleanUrl;
  if (cleanUrl.includes('googleusercontent.com')) return cleanUrl;
  if (cleanUrl.startsWith('/')) {
    cleanUrl = 'https://kick.com' + cleanUrl;
  }
  if (cleanUrl.includes('kick.com/img/default-profile-pictures/')) {
    const match = cleanUrl.match(/default-avatar-(\d+)/);
    const idx = match ? ((parseInt(match[1]) % 6) || 1) : 1;
    return `/kick-default-avatars/default-avatar-${idx}.webp`;
  }
  if (cleanUrl.includes('kick.com/')) {
    return `/api/kick/avatar?url=${encodeURIComponent(cleanUrl)}`;
  }
  return cleanUrl;
};

const getDefaultAvatar = (platform, username, id) => {
  const norm = platform ? platform.toLowerCase() : '';
  if (norm === 'kick') {
    const defaultUrl = getKickDefaultAvatarUrl(username, id);
    return proxifyAvatarUrl(defaultUrl);
  }
  if (norm === 'youtube') {
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="%231a1a1a"/><circle cx="12" cy="8" r="3.5" fill="%23FF0000"/><path d="M12 14c-4 0-6 2-6 3v1h12v-1c0-1-2-3-6-3z" fill="%23FF0000"/></svg>`;
  }
  if (norm === 'twitch') {
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="%231a1a1a"/><circle cx="12" cy="8" r="3.5" fill="%239146FF"/><path d="M12 14c-4 0-6 2-6 3v1h12v-1c0-1-2-3-6-3z" fill="%239146FF"/></svg>`;
  }
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="%231a1a1a"/><circle cx="12" cy="8" r="3.5" fill="%23888888"/><path d="M12 14c-4 0-6 2-6 3v1h12v-1c0-1-2-3-6-3z" fill="%23888888"/></svg>`;
};

const playMentionSound = (volume = 0.5, soundType = 'bell') => {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    
    if (soundType === 'retro') {
      // 8-bit coin sound
      const playNote = (freq, startTime, duration) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, startTime);
        gainNode.gain.setValueAtTime(volume * 0.08, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
      playNote(987.77, now, 0.08); // B5
      playNote(1318.51, now + 0.08, 0.22); // E6
    } else if (soundType === 'bubble') {
      // Satisfying bubble pop (frequency sweep)
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.12);
      gainNode.gain.setValueAtTime(volume * 0.25, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (soundType === 'digital') {
      // Clean high-tech blip
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1600, now);
      gainNode.gain.setValueAtTime(volume * 0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } else {
      // Default: bell (nice double chime)
      const playNote = (freq, startTime, duration) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gainNode.gain.setValueAtTime(volume * 0.15, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
      playNote(1046.50, now, 0.12); // C6
      playNote(1318.51, now + 0.10, 0.20); // E6
    }
  } catch (e) {
    console.error('Failed to play mention sound:', e);
  }
};

export { isTtsSpam, sanitizeTtsText, speakMessage, ttsManager };

const playAlertSound = (volume = 0.5, soundType = 'bell') => playMentionSound(volume, soundType);

export const parseStartTimeMs = (val) => {
  if (!val) return null;
  if (val instanceof Date || (val && typeof val.getTime === 'function')) {
    const ms = val.getTime();
    return !isNaN(ms) && ms > 0 ? ms : null;
  }
  if (typeof val === 'number') {
    if (val <= 0) return null;
    return val < 10000000000 ? val * 1000 : val;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === 'offline' || trimmed === 'N/A') return null;
    if (/^\d+$/.test(trimmed)) {
      const num = parseInt(trimmed, 10);
      return num < 10000000000 ? num * 1000 : num;
    }
    let parseable = trimmed;
    if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(trimmed)) {
      parseable = trimmed.replace(' ', 'T') + 'Z';
    }
    const ms = Date.parse(parseable);
    if (!isNaN(ms) && ms > 0) return ms;
  }
  return null;
};

export const formatUptime = (seconds) => {
  if (seconds === null || seconds === undefined) return 'N/A';
  const hrs = Math.floor(seconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
};

const isYoutubeShortsChannel = (shortsSet, ch) => {
  if (!ch || ch.platform !== 'youtube' || !shortsSet || shortsSet.size === 0) return false;
  const raw = String(ch.name || '').trim();
  const clean = raw.toLowerCase().replace(/^@+/, '');
  const noAt = raw.toLowerCase().replace('@', '');
  const lower = raw.toLowerCase();
  const vid = ch.videoId ? String(ch.videoId).trim() : '';
  return (
    shortsSet.has(clean) ||
    shortsSet.has(noAt) ||
    shortsSet.has(lower) ||
    shortsSet.has(raw) ||
    (vid ? (shortsSet.has(vid.toLowerCase()) || shortsSet.has(vid)) : false)
  );
};

export const StreamUptimeBadge = React.memo(function StreamUptimeBadge({
  activeChannels,
  streamStartTimes,
  platformStatuses,
  youtubeShortsChannels,
  streamViewers,
  uptimeDisplayMode,
  onClick,
  PlatformLogo
}) {
  const [uptimeSeconds, setUptimeSeconds] = useState(null);
  const [uptimesByPlatform, setUptimesByPlatform] = useState({});

  useEffect(() => {
    const calculateTimes = () => {
      const activeChannelKeys = new Set(
        (activeChannels || [])
          .filter(ch => ch.enabled)
          .flatMap(ch => {
            const raw = ch.name.toLowerCase().replace(/^@+/, '').trim();
            const atClean = `@${raw}`;
            const justClean = ch.name.toLowerCase().replace('@', '').trim();
            return [raw, ch.name.toLowerCase(), atClean, justClean];
          })
      );

      // 1. Overall earliest uptime
      const times = Object.entries(streamStartTimes || {})
        .filter(([k]) => {
          if (activeChannelKeys.size === 0) return true;
          const lowerK = String(k).toLowerCase().trim();
          const cleanK = lowerK.replace(/^@+/, '').trim();
          return activeChannelKeys.has(lowerK) || activeChannelKeys.has(cleanK) || activeChannelKeys.has(`@${cleanK}`);
        })
        .map(([, t]) => parseStartTimeMs(t))
        .filter(t => t !== null && t > 0 && t <= Date.now() + 60000);

      if (times.length > 0) {
        const earliest = Math.min(...times);
        const diffSecs = Math.floor((Date.now() - earliest) / 1000);
        setUptimeSeconds(diffSecs >= 0 ? diffSecs : 0);
      } else {
        setUptimeSeconds(null);
      }

      // 2. Platform-specific uptimes
      const platformMap = {};
      const enabled = (activeChannels || []).filter(ch => ch.enabled);
      enabled.forEach(ch => {
        const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
        const rawClean = ch.name.toLowerCase().replace('@', '').trim();
        const lowerName = ch.name.toLowerCase();
        const status = (platformStatuses && (platformStatuses[`${ch.platform}_${cleanName}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[`${ch.platform}_${lowerName}`] || platformStatuses[ch.platform])) || '';
        const isShorts = isYoutubeShortsChannel(youtubeShortsChannels, ch);
        const displayPlatform = isShorts ? 'youtube_shorts' : ch.platform;
        const realCount = (streamViewers && (streamViewers[`${ch.platform}_${cleanName}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${cleanName}`] ?? streamViewers[`${ch.platform}_${ch.name}`] ?? streamViewers[`${ch.platform}_${lowerName}`])) ?? 0;

        const isStreamActive = ch.platform === 'youtube'
          ? (status === 'connected' || realCount > 0)
          : (status === 'connected' && (realCount > 0 || !!(streamStartTimes && (streamStartTimes[`${ch.platform}_${cleanName}`] || streamStartTimes[`${ch.platform}_${rawClean}`]))));

        if (isStreamActive && streamStartTimes) {
          const startTimeVal = streamStartTimes[`${ch.platform}_${cleanName}`] || 
                               streamStartTimes[`${ch.platform}_${rawClean}`] || 
                               streamStartTimes[`${ch.platform}_@${cleanName}`] || 
                               streamStartTimes[`${ch.platform}_@${rawClean}`] || 
                               streamStartTimes[`${ch.platform}_${ch.name}`] || 
                               streamStartTimes[`${ch.platform}_${lowerName}`];
          if (startTimeVal) {
            const startMs = parseStartTimeMs(startTimeVal);
            if (startMs && !isNaN(startMs)) {
              const elapsedSecs = Math.floor((Date.now() - startMs) / 1000);
              const currentEarliest = platformMap[displayPlatform];
              const secs = elapsedSecs >= 0 ? elapsedSecs : 0;
              if (currentEarliest === undefined || secs > currentEarliest) {
                platformMap[displayPlatform] = secs;
              }
            }
          }
        }
      });
      setUptimesByPlatform(platformMap);
    };

    calculateTimes();
    const interval = setInterval(calculateTimes, 1000);
    return () => clearInterval(interval);
  }, [activeChannels, streamStartTimes, platformStatuses, youtubeShortsChannels, streamViewers]);

  return (
    <div className="metric-pill-section" onClick={onClick}>
      <TimeIcon size={14} color="var(--text-muted)" />
      {uptimeDisplayMode === 'individual' && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          {Object.keys(uptimesByPlatform).length > 0 ? (
            Object.entries(uptimesByPlatform).map(([platform, secs]) => (
              <span key={platform} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <PlatformLogo platform={platform} size={12} />
                <span>{formatUptime(secs)}</span>
              </span>
            ))
          ) : (
            <span>N/A</span>
          )}
        </span>
      )}
      {uptimeDisplayMode === 'combined' && (
        <span>{uptimeSeconds !== null ? formatUptime(uptimeSeconds) : 'N/A'}</span>
      )}
      {uptimeDisplayMode === 'hidden' && (
        <span>--</span>
      )}
    </div>
  );
});

export default function ChatDashboard({ 
  user, 
  logout, 
  activeChannels, 
  addChannel, 
  removeChannel, 
  toggleChannel,
  reorderChannels = () => {},
  settings,
  updateSettings,
  messages,
  setMessages,
  modeDemo = false,
  initialOpenSettings = false
}) {
  const [toast, setToast] = useState({ open: false, title: '', message: '', variant: 'info' });
  const [youtubeExactOrientations, setYoutubeExactOrientations] = useState({});
  const toastTimerRef = useRef(null);
  const showToast = React.useCallback((title, message, variant = 'info') => {
    setToast({ open: true, title, message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast((prev) => ({ ...prev, open: false })), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const settingsRef = useRef(settings);
  const userRef = useRef(user);
  const handleRemoteMessageDeletedRef = useRef(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const prevYoutubeChatModeRef = useRef(settings?.youtubeChatMode || 'live');
  const clearedEventsAtRef = useRef(0);
  useEffect(() => {
    initExchangeRates();
    if (typeof window !== 'undefined') {
      try {
        const storedCleared = parseInt(localStorage.getItem('multichat_cleared_events_at') || '0', 10);
        if (!isNaN(storedCleared) && storedCleared > 0) {
          clearedEventsAtRef.current = storedCleared;
        }
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    const prevMode = prevYoutubeChatModeRef.current;
    const currentMode = settings?.youtubeChatMode || 'live';
    if (prevMode !== currentMode) {
      setMessages(prev => prev.filter(msg => msg.platform !== 'youtube'));
    }
    prevYoutubeChatModeRef.current = currentMode;
  }, [settings?.youtubeChatMode, setMessages]);

  const [isSettingsOpen, setIsSettingsOpen] = useState(Boolean(initialOpenSettings));
  useEffect(() => {
    if (initialOpenSettings) {
      setIsSettingsOpen(true);
    }
  }, [initialOpenSettings]);
  const [settingsActiveTab, setSettingsActiveTab] = useState('appearance');
  const [selectedChatter, setSelectedChatter] = useState(null);
  const [selectedThreadMsg, setSelectedThreadMsg] = useState(null);
  const [showParticipants, setShowParticipants] = useState(false);
  const [isParticipantsClosing, setIsParticipantsClosing] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const { hasUnread, markSeen } = useUpdatesSeenState();

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [blockedUsers, setBlockedUsers] = useState(() => {
    const stored = localStorage.getItem('prochat_blocked_users');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  });
  const [streamViewers, setStreamViewers] = useState(() => {
    try {
      const stored = localStorage.getItem('prochat_cached_stream_viewers');
      return stored ? JSON.parse(stored) : {};
    } catch (e) {
      return {};
    }
  });
  const [streamLikes, setStreamLikes] = useState(() => {
    try {
      const stored = localStorage.getItem('prochat_cached_stream_likes');
      return stored ? JSON.parse(stored) : {};
    } catch (e) {
      return {};
    }
  });
  const [streamVideoIds, setStreamVideoIds] = useState({});
  const [resolvedStreamerNames, setResolvedStreamerNames] = useState({});

  // 1. Fetch channel database mappings on mount to populate display names (e.g. "@duplicatebunnysank9" -> "Duplicate Bunny Sank")
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/channels`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.success && Array.isArray(data.channels)) {
          const map = {};
          data.channels.forEach(ch => {
            if (ch.handle && ch.name && ch.name !== '@user') {
              const cleanHandle = ch.handle.toLowerCase().replace(/^@+/, '').trim();
              map[cleanHandle] = ch.name.replace(/^@+/, '');
            }
          });
          setResolvedStreamerNames(prev => ({ ...map, ...prev }));
        }
      })
      .catch(() => {});
  }, []);

  // 2. Sync logged-in user channel details into resolvedStreamerNames if available
  useEffect(() => {
    if (user) {
      const channelTitle = user?.channel_name || user?.ytChannelName || (user?.username !== 'Streamer' && !user?.username?.startsWith('@') ? user?.username : null);
      const handlesToTry = [
        user?.custom_handle,
        user?.ytCustomHandle,
        user?.username,
        user?.email?.split('@')[0]
      ].filter(Boolean);

      if (channelTitle && channelTitle !== '@user' && !channelTitle.toLowerCase().includes('404')) {
        const updateMap = {};
        handlesToTry.forEach(h => {
          const clean = h.toLowerCase().replace(/^@+/, '').trim();
          if (clean) updateMap[clean] = channelTitle.replace(/^@+/, '');
        });
        setResolvedStreamerNames(prev => ({ ...updateMap, ...prev }));
      }
    }
  }, [user]);

  const getChannelDisplayName = useCallback((ch) => {
    if (!ch) return '';
    const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
    const rawNoAt = ch.name.toLowerCase().replace('@', '').trim();
    const exactOrient = youtubeExactOrientations[cleanName] ?? youtubeExactOrientations[rawNoAt];
    const applyOrientationSuffix = (label) => {
      if (!label || ch.platform !== 'youtube' || exactOrient === undefined) return label;
      if (exactOrient === true && /\s*\(Horizontal\)$/i.test(label)) {
        return label.replace(/\s*\(Horizontal\)$/i, ' (Vertical)');
      }
      if (exactOrient === false && /\s*\(Vertical\)$/i.test(label)) {
        return label.replace(/\s*\(Vertical\)$/i, ' (Horizontal)');
      }
      return label;
    };

    // 1. Prioritize logged-in user verified channel title for user's own channel
    if (user) {
      const channelTitle = user?.channel_name || user?.ytChannelName || (user?.username && !user?.username?.startsWith('@') && user?.username !== 'Streamer' ? user?.username : null);
      const userHandles = [
        user?.custom_handle,
        user?.ytCustomHandle,
        user?.username,
        user?.email?.split('@')[0]
      ].filter(Boolean).map(h => h.toLowerCase().replace(/^@+/, '').trim());

      if (channelTitle && channelTitle !== '@user' && !channelTitle.toLowerCase().includes('404') && userHandles.includes(cleanName)) {
        return channelTitle.replace(/^@+/, '');
      }
    }

    // 2. Check explicit ch.displayName (e.g. "DaddyJiPlayz (Vertical)" or "DaddyJiPlayz (Horizontal)")
    if (ch.displayName && !ch.displayName.toLowerCase().includes('404') && !ch.displayName.startsWith('@')) {
      return applyOrientationSuffix(ch.displayName.replace(/^@+/, ''));
    }

    // 3. Check resolvedStreamerNames map
    const resolved = resolvedStreamerNames[cleanName];
    if (resolved && !resolved.toLowerCase().includes('404') && !resolved.toLowerCase().includes('not found') && resolved.toLowerCase() !== 'youtube') {
      return applyOrientationSuffix(resolved.replace(/^@+/, ''));
    }

    return ch.name.replace(/^@+/, '');
  }, [resolvedStreamerNames, user, youtubeExactOrientations]);

  const getChannelUrl = (ch) => {
    if (!ch) return null;
    const cleanName = ch.name.replace(/^@+/, '').trim();
    const platform = (ch.platform || '').toLowerCase();

    switch (platform) {
      case 'kick':
        return `https://kick.com/${cleanName}`;
      case 'youtube':
      case 'youtube_shorts': {
        const rawInput = (ch.name || '').trim();
        let resolvedVid = null;
        // 1. Direct video URL or 11-char videoId (never prepend '@' to a video ID)
        if (!rawInput.startsWith('@') && !/^uc[a-zA-Z0-9_-]{22}$/i.test(cleanName)) {
          if (/^[a-zA-Z0-9_-]{11}$/.test(cleanName)) {
            resolvedVid = cleanName;
          } else {
            const urlMatch = rawInput.match(/(?:[?&]v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
            if (urlMatch && urlMatch[1]) {
              resolvedVid = urlMatch[1];
            }
          }
        }
        // 2. Otherwise check active live videoId resolved for this channel
        if (!resolvedVid) {
          const lowerClean = cleanName.toLowerCase();
          resolvedVid = ch.videoId ||
            streamVideoIds[`youtube_${rawInput}`] ||
            streamVideoIds[`youtube_${cleanName}`] ||
            streamVideoIds[`youtube_@${cleanName}`] ||
            streamVideoIds[`youtube_${lowerClean}`] ||
            streamVideoIds[`youtube_@${lowerClean}`] ||
            null;
        }
        if (resolvedVid) {
          return `https://www.youtube.com/watch?v=${resolvedVid}`;
        }
        if (ch.channelId && ch.channelId.startsWith('UC')) {
          return `https://www.youtube.com/channel/${ch.channelId}`;
        }
        return `https://www.youtube.com/@${cleanName}`;
      }
      case 'twitch':
        return `https://www.twitch.tv/${cleanName}`;
      case 'tiktok':
        return `https://www.tiktok.com/@${cleanName}`;
      case 'rumble':
        return `https://rumble.com/c/${cleanName}`;
      case 'x':
      case 'twitter':
        return `https://x.com/${cleanName}`;
      default:
        return null;
    }
  };

  const handleOpenSettings = (tab = 'appearance') => {
    setSettingsActiveTab(tab);
    setIsSettingsOpen(true);
  };

  const handleCloseParticipants = useCallback(() => {
    setIsParticipantsClosing(true);
    setTimeout(() => {
      setShowParticipants(false);
      setIsParticipantsClosing(false);
    }, 250); // Matches CSS transition duration
  }, []);

  const handleToggleParticipants = useCallback(() => {
    if (showParticipants) {
      handleCloseParticipants();
    } else {
      setShowParticipants(true);
    }
  }, [showParticipants, handleCloseParticipants]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Close any open popup/modal/drawer when Escape is pressed
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isMobileNavOpen) {
        setIsMobileNavOpen(false);
        return;
      }
      if (
        selectedChatter ||
        selectedThreadMsg ||
        isSettingsOpen ||
        document.querySelector(
          '[role="dialog"], [aria-modal="true"], .custom-tip-modal-overlay, .avatar-modal-overlay, .message-context-menu, .context-menu-backdrop, .more-options-menu, .profile-card.popover-open, .page-jump-popover'
        )
      ) {
        // Higher-priority popup/modal/menu handles this Escape first
        return;
      }
      if (showParticipants) {
        handleCloseParticipants();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileNavOpen, selectedChatter, selectedThreadMsg, isSettingsOpen, showParticipants, handleCloseParticipants]);

  const handleBlockUser = (username) => {
    const lower = username.toLowerCase();
    setBlockedUsers(prev => {
      const next = new Set(prev);
      next.add(lower);
      localStorage.setItem('prochat_blocked_users', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const handleUnblockUser = (username) => {
    const lower = username.toLowerCase();
    setBlockedUsers(prev => {
      const next = new Set(prev);
      next.delete(lower);
      localStorage.setItem('prochat_blocked_users', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const isEventMessage = (m) => Boolean(m && (m.isSystemEvent || m.eventType === 'gift' || m.isGift || m.giftDetails));

  const handleClearChat = () => {
    // Clear only normal chat messages while preserving stored Events
    setMessages(prev => prev.filter(m => isEventMessage(m)));
    if (typeof window !== 'undefined') {
      try { localStorage.removeItem('prochat_cached_chat_messages'); } catch (e) {}
    }
  };

  const handleClearEvents = () => {
    const now = Date.now();
    clearedEventsAtRef.current = now;
    if (typeof window !== 'undefined') {
      try { localStorage.removeItem('prochat_cached_events'); } catch (e) {}
      try { localStorage.setItem('multichat_cleared_events_at', now.toString()); } catch (e) {}
    }
    setMessages(prev => prev.filter(m => !isEventMessage(m)));
  };

  const handleClearAll = () => {
    // Clear all chat messages AND all stored events
    setMessages([]);
    if (typeof window !== 'undefined') {
      try { localStorage.removeItem('prochat_cached_chat_messages'); } catch (e) {}
      try { localStorage.removeItem('prochat_cached_events'); } catch (e) {}
      const now = Date.now();
      clearedEventsAtRef.current = now;
      try { localStorage.setItem('multichat_cleared_events_at', now.toString()); } catch (e) {}
    }
  };

  // Live Stream Chat Highlight Overlay State (Chat Overlay V5.2 Engine)
  const [activeHighlightId, setActiveHighlightId] = useState(null);
  const [heldSuper, setHeldSuper] = useState(null);
  const [pendingTipUndo, setPendingTipUndo] = useState(null);
  const pendingTipUndoRef = useRef(null);
  pendingTipUndoRef.current = pendingTipUndo;

  useEffect(() => {
    if (!pendingTipUndo) return;
    const msLeft = Math.max(0, pendingTipUndo.expiresAt - Date.now());
    const timer = setTimeout(() => {
      setPendingTipUndo(null);
    }, msLeft);
    return () => clearTimeout(timer);
  }, [pendingTipUndo]);

  const overlayRoomKey = React.useMemo(() => {
    if (user?.id) return String(user.id).trim();
    if (typeof window !== 'undefined') {
      try {
        const storedId = JSON.parse(localStorage.getItem('prochat_user') || '{}')?.id;
        if (storedId) return String(storedId).trim();
      } catch {}
    }
    return 'default';
  }, [user?.id]);

  const overlayBcName = `multichat_highlight_overlay:${overlayRoomKey}`;
  const overlayStorageKey = `multichat_active_highlight_event:${overlayRoomKey}`;
  const overlayApiUrl = `/api/overlay/highlight?key=${encodeURIComponent(overlayRoomKey)}`;

  const broadcastChannelRef = useRef(null);
  const supabaseChannelRef = useRef(null);
  const highlightClearTimerRef = useRef(null);

  const handleOverlaySyncMessage = useCallback((msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.command === 'hide') {
      if (highlightClearTimerRef.current) {
        clearTimeout(highlightClearTimerRef.current);
        highlightClearTimerRef.current = null;
      }
      setActiveHighlightId(null);
    } else if (msg.command === 'expired') {
      if (msg.chatId) {
        setActiveHighlightId((prev) => (prev === msg.chatId ? null : prev));
      } else if (msg.remainingCount === 0) {
        setActiveHighlightId(null);
      }
    }
  }, []);

  useEffect(() => {
    try {
      const bc = new BroadcastChannel(overlayBcName);
      bc.onmessage = (event) => {
        handleOverlaySyncMessage(event?.data);
      };
      broadcastChannelRef.current = bc;
    } catch (e) {}

    const handleStorageSync = (e) => {
      if (e.key !== overlayStorageKey || !e.newValue) return;
      try {
        handleOverlaySyncMessage(JSON.parse(e.newValue));
      } catch {}
    };
    window.addEventListener('storage', handleStorageSync);

    let isCurrent = true;
    let activeChan = null;
    try {
      import('@/utils/supabase/client').then(({ createClient }) => {
        if (!isCurrent) return;
        const supabase = createClient();
        const channel = supabase.channel(overlayBcName, {
          config: { broadcast: { self: true } }
        });
        activeChan = channel;
        channel
          .on('broadcast', { event: 'highlight' }, (payload) => {
            if (!isCurrent) return;
            handleOverlaySyncMessage(payload?.payload || payload);
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED' && isCurrent) {
              supabaseChannelRef.current = channel;
            }
          });
      }).catch(() => {});
    } catch (e) {}

    return () => {
      isCurrent = false;
      window.removeEventListener('storage', handleStorageSync);
      if (highlightClearTimerRef.current) {
        clearTimeout(highlightClearTimerRef.current);
        highlightClearTimerRef.current = null;
      }
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
        broadcastChannelRef.current = null;
      }
      if (supabaseChannelRef.current) {
        supabaseChannelRef.current.unsubscribe();
        supabaseChannelRef.current = null;
      } else if (activeChan) {
        activeChan.unsubscribe();
      }
    };
  }, [overlayBcName, overlayStorageKey, handleOverlaySyncMessage]);

  const dashboardMountedAtRef = useRef(Date.now());
  const autoHighlightedIdsRef = useRef(new Set());
  const handleHighlightMessageRef = useRef(null);

  const buildHighlightOverlayConfig = useCallback((cfg) => ({
    overlayType: cfg?.highlightOverlayType || 'classic',
    showPlatformLogo: !!cfg?.highlightShowPlatformLogo,
    showOnlyFirstName: !!cfg?.highlightFirstNameOnly,
    authorBgColor: cfg?.highlightAuthorBgColor || '#ffa500',
    authorTextColor: cfg?.highlightAuthorTextColor || '#222222',
    commentBgColor: cfg?.highlightCommentBgColor || '#222222',
    commentTextColor: cfg?.highlightCommentTextColor || '#ffffff',
    authorAvatarBorderColor: cfg?.highlightAuthorBgColor || cfg?.highlightAuthorAvatarBorderColor || '#ffa500',
    autoHideSeconds: cfg?.overlayFadeTime !== undefined ? cfg.overlayFadeTime : 10,
    fontFamily: cfg?.fontFamily || 'inherit',
    ytSuperchatUseTierColors: cfg?.ytSuperchatUseTierColors !== undefined ? !!cfg.ytSuperchatUseTierColors : true,
    ytSuperchatAutoTrigger: cfg?.ytSuperchatAutoTrigger !== undefined ? !!cfg.ytSuperchatAutoTrigger : true,
    ytSuperchatMaxVisible: cfg?.ytSuperchatMaxVisible || 3,
    ytSuperchatWidth: cfg?.ytSuperchatWidth || 440,
    ytSuperchatRadius: cfg?.ytSuperchatRadius !== undefined ? cfg.ytSuperchatRadius : 12,
    ytSuperchatHeaderBg: cfg?.ytSuperchatHeaderBg || '#1565C0',
    ytSuperchatHeaderColor: cfg?.ytSuperchatHeaderColor || '#ffffff',
    ytSuperchatBodyBg: cfg?.ytSuperchatBodyBg || '#1E88E5',
    ytSuperchatBodyColor: cfg?.ytSuperchatBodyColor || '#000000',
  }), []);

  useEffect(() => {
    const overlayConfig = buildHighlightOverlayConfig(settings);
    const timer = setTimeout(() => {
      try {
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({ command: 'config', overlayConfig });
        }
      } catch (e) {}
      try {
        fetch(overlayApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: 'config', overlayConfig, key: overlayRoomKey })
        }).catch(() => {});
      } catch (e) {}
      if (supabaseChannelRef.current) {
        try {
          supabaseChannelRef.current.send({
            type: 'broadcast',
            event: 'highlight',
            payload: { command: 'config', overlayConfig }
          }).catch(() => {});
        } catch (e) {}
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [
    buildHighlightOverlayConfig,
    settings?.highlightOverlayType,
    settings?.highlightShowPlatformLogo,
    settings?.highlightFirstNameOnly,
    settings?.highlightAuthorBgColor,
    settings?.highlightAuthorTextColor,
    settings?.highlightCommentBgColor,
    settings?.highlightCommentTextColor,
    settings?.highlightAuthorAvatarBorderColor,
    settings?.overlayFadeTime,
    settings?.fontFamily,
    settings?.ytSuperchatUseTierColors,
    settings?.ytSuperchatAutoTrigger,
    settings?.ytSuperchatMaxVisible,
    settings?.ytSuperchatWidth,
    settings?.ytSuperchatRadius,
    settings?.ytSuperchatHeaderBg,
    settings?.ytSuperchatHeaderColor,
    settings?.ytSuperchatBodyBg,
    settings?.ytSuperchatBodyColor
  ]);

  const handleHideHighlight = useCallback(() => {
    const eventId = `hl_hide_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (highlightClearTimerRef.current) {
      clearTimeout(highlightClearTimerRef.current);
      highlightClearTimerRef.current = null;
    }
    setActiveHighlightId(null);
    setHeldSuper(null);
    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({ command: 'hide', eventId });
      }
      localStorage.setItem(overlayStorageKey, JSON.stringify({ command: 'hide', eventId, timestamp: Date.now() }));
    } catch (e) {}

    try {
      fetch(overlayApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'hide', eventId, key: overlayRoomKey })
      }).catch(() => {});
    } catch (e) {}

    if (supabaseChannelRef.current) {
      try {
        supabaseChannelRef.current.send({
          type: 'broadcast',
          event: 'highlight',
          payload: { command: 'hide', eventId }
        }).catch(() => {});
      } catch (e) {}
    }
  }, [overlayApiUrl, overlayRoomKey, overlayStorageKey]);

  const handleHighlightMessage = useCallback((msg, options = {}) => {
    if (!msg) return;

    // If this message is already active on classic overlay, clicking again hides it
    if (
      activeHighlightId === msg.id &&
      !options.force &&
      !options.overrideAmount &&
      settings.highlightOverlayType !== 'youtube-superchat'
    ) {
      handleHideHighlight();
      return;
    }

    const {
      overrideAmount,
      overrideMessage,
      overrideAuthor
    } = options;

    // Check if this is a StreamElements / Streamlabs message
    const isStreamService = isBotMessage(msg) && (
      (msg.username && (msg.username.toLowerCase().includes('streamelements') || msg.username.toLowerCase().includes('streamlabs'))) ||
      (msg.text && (msg.text.includes('UPI') || msg.text.toLowerCase().includes('tip') || msg.text.toLowerCase().includes('tipped') || msg.text.toLowerCase().includes('donated')))
    );

    if (isStreamService && heldSuper && !overrideAmount) {
      showToast('Select Viewer Profile', 'Click a real viewer message in chat (not another bot alert) to link this donor.', 'info');
      return;
    }

    if (isStreamService && !heldSuper && !overrideAmount) {
      // First click on tip bot message: parse cleanly before `Msg:` so numbers in message don't mix
      const text = msg.text || '';
      const parsedTip = parseExternalTipBotMessage(text);
      const amountParsed = parsedTip?.amountValue ?? parseAmountString(text.split(/(?:Msg|Message)\s*:/i)[0]);
      const curSymbol = parsedTip?.currencySymbol || detectCurrencySymbol(text.split(/(?:Msg|Message)\s*:/i)[0]);
      let messagePart = parsedTip?.messageText || '';
      if (!messagePart) {
        const msgMatch = text.match(/(?:Msg|Message)\s*:?\s*(.*)$/i) || text.match(/!+\s*Msg\s*:?\s*(.*)$/i);
        if (msgMatch && msgMatch[1]) messagePart = msgMatch[1].trim();
      }
      const formattedDonation = parsedTip?.donationAmount || (amountParsed ? `${curSymbol}${amountParsed}` : null);
      const donorName = parsedTip?.donorName || '';

      // If this bot donor name was already mapped once, refresh live username/DP/badges & launch right away
      const existingMapped = donorName ? findMappedViewerByAlias(donorName) : null;
      if (existingMapped) {
        const refreshed = refreshMappedProfileFromLiveChat(
          existingMapped,
          messagesRef.current || [],
          GLOBAL_AVATAR_CACHE
        );
        if (refreshed?.syntheticViewerMsg && handleHighlightMessageRef.current) {
          handleHighlightMessageRef.current(refreshed.syntheticViewerMsg, {
            force: true,
            overrideAmount: formattedDonation,
            overrideMessage: messagePart || text
          });
          return;
        }
      }

      setHeldSuper({
        amountValue: amountParsed ?? null,
        donationAmount: formattedDonation,
        messageText: messagePart || null,
        botDonorName: donorName || null,
        timestamp: Date.now()
      });
      return;
    }

    let finalAmountValue = null;
    let finalDonationAmount = null;
    let finalText = msg.text || '';
    let finalParts = msg.parts || [];

    const isMembershipEvent = msg.eventType === 'subscription' || msg.eventType === 'membership';
    const isGiftedMembershipText = isMembershipEvent || /gifted\s+\d+\s+membership/i.test(String(msg.eventDetails?.amount || ''));

    // Check if we have a heldSuper to attach to this chatter
    if (heldSuper) {
      finalAmountValue = heldSuper.amountValue;
      finalDonationAmount = heldSuper.donationAmount;
      if (heldSuper.messageText) {
        finalText = heldSuper.messageText;
        finalParts = [{ type: 'text', content: finalText }];
      }

      // Persist botDonorName -> clicked real viewer mapping & open 60s ESC mistake-undo window
      if (heldSuper.botDonorName) {
        const saveRes = upsertTipUserMapping(heldSuper.botDonorName, msg);
        if (saveRes) {
          setPendingTipUndo({
            alias: heldSuper.botDonorName,
            profileDisplayName: msg.displayName || msg.username || 'Viewer',
            previousSnapshot: saveRes.previousSnapshot,
            restoredHeldSuper: { ...heldSuper, timestamp: Date.now() },
            expiresAt: Date.now() + 60_000,
          });
        }
      }

      setHeldSuper(null);
    } else if (
      overrideAmount !== undefined &&
      overrideAmount !== null &&
      String(overrideAmount).trim() !== '' &&
      String(overrideAmount) !== 'null'
    ) {
      const parsed = parseAmountString(String(overrideAmount));
      if (parsed !== null && !isNaN(parsed)) {
        finalAmountValue = parsed;
        const sym = detectCurrencySymbol(String(overrideAmount));
        const formatted = Number.isInteger(parsed) ? String(parsed) : Number(parsed.toFixed(2)).toString();
        finalDonationAmount = `${sym}${formatted}`;
      } else {
        finalDonationAmount = String(overrideAmount);
      }
    } else if (msg.eventDetails?.amount && !isGiftedMembershipText) {
      finalDonationAmount = msg.eventDetails.amount;
      const parsed = parseAmountString(msg.eventDetails.amount);
      if (parsed !== null && !isNaN(parsed)) finalAmountValue = parsed;
    }

    if (overrideMessage !== undefined) {
      finalText = overrideMessage;
      finalParts = [{ type: 'text', content: finalText }];
    }

    const cleanUser = (msg.username || '').toLowerCase().replace(/^@+/, '').trim();
    const cleanDisplay = (msg.displayName || '').toLowerCase().replace(/^@+/, '').trim();
    const rawAvatar = msg.avatarUrl || msg._resolvedAvatar || msg.avatar || msg.authorPhoto || 
      (cleanUser ? GLOBAL_AVATAR_CACHE.get(cleanUser) : null) || 
      (cleanDisplay ? GLOBAL_AVATAR_CACHE.get(cleanDisplay) : null) || null;
    const resolvedAvatar = getHighResAvatarUrl(rawAvatar);

    const isDonationOrSuper = !isMembershipEvent && (msg.eventType === 'donation' || !!finalDonationAmount);
    const isManualAmountOverride = Boolean(heldSuper || overrideAmount !== undefined);
    const isJewelsGiftEvent = Boolean(
      msg.isGift || msg.eventType === 'gift' || msg.eventDetails?.subType === 'gift_purchase' || msg.eventDetails?.subType === 'gift_redemption' || msg.giftDetails
    );

    // Match the exact color combo shown in ChatFeed (Super Chats, Memberships, and Pink for Jewels Gifts)
    let resolvedBgColor = null;
    let resolvedTextColor = null;
    let resolvedAuthorBgColor = null;
    let resolvedAuthorTextColor = null;

    if (isJewelsGiftEvent && !isMembershipEvent && !isDonationOrSuper) {
      resolvedAuthorBgColor = '#F8BBD0';
      resolvedAuthorTextColor = '#111111';
      resolvedBgColor = '#121216';
      resolvedTextColor = '#ffffff';
    } else if (isMembershipEvent) {
      resolvedAuthorBgColor = msg.eventDetails?.headerBg || '#0f9d58';
      resolvedAuthorTextColor = msg.eventDetails?.authorTextColor || '#ffffff';
      resolvedBgColor = msg.eventDetails?.bodyBg || '#0b8043';
      resolvedTextColor = msg.eventDetails?.contentTextColor || '#ffffff';
    } else if (isDonationOrSuper && !isManualAmountOverride) {
      resolvedAuthorBgColor = msg.eventDetails?.headerBg || '#e62117';
      resolvedAuthorTextColor = msg.eventDetails?.authorTextColor || '#ffffff';
      resolvedBgColor = msg.eventDetails?.bodyBg || '#f44336';
      resolvedTextColor = '#000000';
    }

    let resolvedYoutubeRank = (typeof msg.youtubeRank === 'number' && msg.youtubeRank >= 1 && msg.youtubeRank <= 3)
      ? msg.youtubeRank
      : null;
    if (!resolvedYoutubeRank && Array.isArray(msg.badges)) {
      if (msg.badges.includes('rank_1')) resolvedYoutubeRank = 1;
      else if (msg.badges.includes('rank_2')) resolvedYoutubeRank = 2;
      else if (msg.badges.includes('rank_3')) resolvedYoutubeRank = 3;
    }
    if (!resolvedYoutubeRank && youtubeTop3RanksRef.current) {
      const rankKeys = [msg.authorExternalChannelId, msg.userId, msg.channelId, cleanUser, cleanDisplay].filter(Boolean);
      for (const rk of rankKeys) {
        const foundRank = youtubeTop3RanksRef.current.get(rk);
        if (foundRank && foundRank >= 1 && foundRank <= 3) {
          resolvedYoutubeRank = foundRank;
          break;
        }
      }
    }

    const eventId = `hl_show_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const overlayConfig = buildHighlightOverlayConfig(settings);
    const payload = {
      eventId,
      chatId: msg.id,
      displayName: overrideAuthor || msg.displayName || msg.username || 'Viewer',
      username: msg.username || 'viewer',
      avatarUrl: resolvedAvatar,
      text: finalText,
      parts: finalParts,
      platform: msg.platform || 'youtube',
      isShorts: !!msg.isShorts,
      donationAmount: finalDonationAmount,
      amountValue: finalAmountValue,
      isSuperChat: isDonationOrSuper,
      isMembership: isMembershipEvent,
      membershipTier: msg.eventDetails?.tier || null,
      membershipDuration: msg.eventDetails?.milestoneText || msg.eventDetails?.tier || null,
      isGift: isJewelsGiftEvent,
      giftDetails: msg.giftDetails || null,
      stickerUrl: msg.eventDetails?.stickerUrl || null,
      backgroundColor: resolvedBgColor,
      textColor: resolvedTextColor,
      authorBgColor: resolvedAuthorBgColor,
      authorTextColor: resolvedAuthorTextColor,
      badges: Array.isArray(msg.badges) ? msg.badges : [],
      badgeImages: msg.badgeImages || {},
      badgeVersions: msg.badgeVersions || {},
      isOwner: !!msg.isOwner,
      isBroadcaster: !!msg.isBroadcaster,
      isModerator: !!msg.isModerator,
      isMember: !!msg.isMember || (Array.isArray(msg.badges) && (msg.badges.includes('member') || msg.badges.includes('subscriber'))),
      isVerified: !!msg.isVerified || (Array.isArray(msg.badges) && msg.badges.includes('verified')),
      youtubeRank: resolvedYoutubeRank,
      giftedSubsCount: msg.giftedSubsCount || null,
      monthsSubscribed: msg.monthsSubscribed || null,
      channel: msg.channel || null,
      showPlatformLogo: !!settings.highlightShowPlatformLogo,
      overlayType: settings.highlightOverlayType || 'classic',
      ytSuperchatUseTierColors: settings.ytSuperchatUseTierColors !== undefined ? !!settings.ytSuperchatUseTierColors : true,
      ytSuperchatAutoTrigger: settings.ytSuperchatAutoTrigger !== undefined ? !!settings.ytSuperchatAutoTrigger : true,
      ytSuperchatMaxVisible: settings.ytSuperchatMaxVisible || 3,
      ytSuperchatWidth: settings.ytSuperchatWidth || 440,
      ytSuperchatRadius: settings.ytSuperchatRadius !== undefined ? settings.ytSuperchatRadius : 12,
      ytSuperchatHeaderBg: settings.ytSuperchatHeaderBg || '#1565C0',
      ytSuperchatHeaderColor: settings.ytSuperchatHeaderColor || '#ffffff',
      ytSuperchatBodyBg: settings.ytSuperchatBodyBg || '#1E88E5',
      ytSuperchatBodyColor: settings.ytSuperchatBodyColor || '#000000',
      autoHideSeconds: isMembershipEvent ? (7 * 60) : (settings.overlayFadeTime || 8)
    };

    if (highlightClearTimerRef.current) {
      clearTimeout(highlightClearTimerRef.current);
      highlightClearTimerRef.current = null;
    }
    setActiveHighlightId(msg.id);

    // Clear "LIVE ON OVERLAY" indicator automatically once the overlay duration finishes
    let durationSec = null;
    const jewelsRupees = getJewelsRupeesEquivalent(payload);
    if (payload.isMembership) {
      durationSec = 7 * 60;
    } else if (jewelsRupees !== null) {
      durationSec = getDurationForAmount(jewelsRupees);
    } else {
      const scRupees = parseSuperchatEffectiveRupees(payload.amountValue, payload.donationAmount);
      if (scRupees !== null) {
        durationSec = getDurationForAmount(scRupees);
      }
    }
    if (!durationSec || durationSec <= 0) {
      durationSec = Number(payload.autoHideSeconds || settings.overlayFadeTime || 8);
    }
    const autoClearMs = Math.max(4000, durationSec * 1000) + 500;
    const targetMsgId = msg.id;
    highlightClearTimerRef.current = setTimeout(() => {
      highlightClearTimerRef.current = null;
      setActiveHighlightId((prev) => (prev === targetMsgId ? null : prev));
    }, autoClearMs);

    // Send to isolated per-user BroadcastChannel, localStorage, server API (for OBS), and Supabase Realtime
    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({ command: 'show', eventId, data: payload, overlayConfig });
      }
      localStorage.setItem(overlayStorageKey, JSON.stringify({ command: 'show', eventId, data: payload, overlayConfig, timestamp: Date.now() }));
    } catch (e) {}

    try {
      fetch(overlayApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'show', eventId, data: payload, overlayConfig, key: overlayRoomKey })
      }).catch(() => {});
    } catch (e) {}

    if (supabaseChannelRef.current) {
      try {
        supabaseChannelRef.current.send({
          type: 'broadcast',
          event: 'highlight',
          payload: { command: 'show', eventId, data: payload, overlayConfig }
        }).catch(() => {});
      } catch (e) {}
    }
  }, [
    activeHighlightId,
    heldSuper,
    settings,
    buildHighlightOverlayConfig,
    handleHideHighlight,
    overlayApiUrl,
    overlayRoomKey,
    overlayStorageKey
  ]);

  // Global ESC key: closes overlay + queue (and reverts any <60s newly-saved tip link back into remap mode)
  const handleUndoPendingTipMapping = useCallback(() => {
    const undoItem = pendingTipUndoRef.current;
    handleHideHighlight();
    if (undoItem && Date.now() <= undoItem.expiresAt) {
      rollbackTipUserMapping(undoItem.previousSnapshot);
      setHeldSuper(undoItem.restoredHeldSuper);
      setPendingTipUndo(null);
      return true;
    }
    return false;
  }, [handleHideHighlight]);

  handleHighlightMessageRef.current = handleHighlightMessage;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const hasOpenPopupOrModal = Boolean(
        isMobileNavOpen ||
        isSettingsOpen ||
        selectedChatter ||
        selectedThreadMsg ||
        showParticipants ||
        document.querySelector(
          '.mobile-nav-drawer.open, [role="dialog"]:not(.mobile-nav-drawer):not([aria-hidden="true"]), [aria-modal="true"]:not(.mobile-nav-drawer):not([aria-hidden="true"]), .show-settings-modal, .custom-tip-modal-overlay, .avatar-modal-overlay, .chatter-modal-overlay, .thread-modal-overlay, .message-context-menu, .context-menu-backdrop, .more-options-menu, .profile-card.popover-open, .page-jump-popover'
        )
      );
      if (hasOpenPopupOrModal) {
        return;
      }
      handleUndoPendingTipMapping();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndoPendingTipMapping, isMobileNavOpen, isSettingsOpen, selectedChatter, selectedThreadMsg, showParticipants]);
  
  // Moderation state initialized from localStorage
  const [moderation, setModeration] = useState(() => {
    try {
      const storedDeleted = typeof window !== 'undefined' ? localStorage.getItem('prochat_deleted_msg_ids') : null;
      const storedDeletedBy = typeof window !== 'undefined' ? localStorage.getItem('prochat_deleted_by_map') : null;
      const storedTimedOut = typeof window !== 'undefined' ? localStorage.getItem('prochat_timed_out_users') : null;
      const storedBanned = typeof window !== 'undefined' ? localStorage.getItem('prochat_banned_users') : null;

      const deletedSet = storedDeleted ? new Set(JSON.parse(storedDeleted)) : new Set();
      const bannedSet = storedBanned ? new Set(JSON.parse(storedBanned)) : new Set();
      const deletedByMap = new Map();
      if (storedDeletedBy) {
        try {
          const arr = JSON.parse(storedDeletedBy);
          if (Array.isArray(arr)) {
            arr.forEach(([id, actor]) => deletedByMap.set(id, actor));
          }
        } catch (e) {}
      }
      
      const timedOutMap = new Map();
      if (storedTimedOut) {
        const arr = JSON.parse(storedTimedOut);
        const now = Date.now();
        arr.forEach(([u, exp]) => {
          if (exp > now) timedOutMap.set(u, exp);
        });
      }

      const storedTimeoutDurations = typeof window !== 'undefined' ? localStorage.getItem('prochat_timeout_durations') : null;
      const timeoutDurationMap = new Map();
      if (storedTimeoutDurations) {
        try {
          const arr = JSON.parse(storedTimeoutDurations);
          if (Array.isArray(arr)) {
            arr.forEach(([u, dur]) => {
              if (timedOutMap.has(u)) {
                timeoutDurationMap.set(u, dur);
              }
            });
          }
        } catch (e) {}
      }

      return {
        bannedUsers: bannedSet,
        timedOutUsers: timedOutMap,
        deletedMessageIds: deletedSet,
        deletedByMap,
        timeoutActorMap: new Map(),
        timeoutDurationMap
      };
    } catch (e) {
      return {
        bannedUsers: new Set(),
        timedOutUsers: new Map(),
        deletedMessageIds: new Set(),
        deletedByMap: new Map(),
        timeoutActorMap: new Map(),
        timeoutDurationMap: new Map()
      };
    }
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('prochat_deleted_msg_ids', JSON.stringify(Array.from(moderation.deletedMessageIds)));
        localStorage.setItem('prochat_deleted_by_map', JSON.stringify(Array.from(moderation.deletedByMap ? moderation.deletedByMap.entries() : [])));
        localStorage.setItem('prochat_banned_users', JSON.stringify(Array.from(moderation.bannedUsers)));
        localStorage.setItem('prochat_timed_out_users', JSON.stringify(Array.from(moderation.timedOutUsers.entries())));
        localStorage.setItem('prochat_timeout_durations', JSON.stringify(Array.from(moderation.timeoutDurationMap ? moderation.timeoutDurationMap.entries() : [])));
      }
    } catch (e) {}
  }, [moderation]);

  const [platformStatuses, setPlatformStatuses] = useState({
    twitch: 'disconnected',
    youtube: 'disconnected',
    kick: 'disconnected'
  });

  const [clientsInitialized, setClientsInitialized] = useState(false);

  const [youtubeShortsChannels, setYoutubeShortsChannels] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('prochat_cached_youtube_shorts_channels');
        if (saved) {
          const arr = JSON.parse(saved);
          if (Array.isArray(arr)) return new Set(arr.map(s => String(s).toLowerCase()));
        }
      } catch (e) {}
    }
    return new Set();
  });

  // Client references
  const twitchClientRef = useRef(null);
  const kickClientRef = useRef(null);
  const youtubeClientRef = useRef(null);
  const simulatorRef = useRef(null);
  const recentTimeoutsRef = useRef(new Map());

  const handleAddChannel = async (platform, name) => {
    let input = (name || '').trim();
    if (!input) return;
    let cleanName = input;

    if (platform === 'youtube') {
      if (input.includes('youtube.com/') || input.includes('youtu.be/')) {
        try {
          const u = new URL(input.startsWith('http') ? input : `https://${input}`);
          if (u.searchParams.has('v')) {
            cleanName = u.searchParams.get('v');
          } else if (u.pathname.startsWith('/@')) {
            cleanName = u.pathname.split('/')[1];
          } else if (u.pathname.startsWith('/channel/')) {
            cleanName = u.pathname.split('/')[2];
          } else if (u.pathname.startsWith('/live/')) {
            cleanName = u.pathname.split('/')[2];
          } else if (u.pathname.startsWith('/shorts/')) {
            cleanName = u.pathname.split('/')[2];
          }
        } catch (e) {}
      }
      if (!cleanName.startsWith('@') && !cleanName.startsWith('UC') && !/^[a-zA-Z0-9_-]{11}$/.test(cleanName)) {
        cleanName = `@${cleanName.replace(/^@+/, '')}`;
      }

      // --- NEW MULTI-STREAM AUTO-EXPANSION FOR @HANDLES ---
      if (cleanName.startsWith('@')) {
        try {
          const res = await fetch(`/api/youtube/proxy?url=https://www.youtube.com/${cleanName}/streams`);
          if (res.ok) {
            const text = await res.text();
            const ytInitialDataStr = text.match(/ytInitialData\s*=\s*({.*?});/);
            if (ytInitialDataStr) {
              const ytData = JSON.parse(ytInitialDataStr[1]);
              const tabs = ytData.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
              const liveTab = tabs.find(t => t.tabRenderer?.title?.toLowerCase() === 'live');
              if (liveTab) {
                const items = liveTab.tabRenderer.content?.richGridRenderer?.contents || [];
                const liveStreams = [];
                for (const item of items) {
                  const lockup = item.richItemRenderer?.content?.lockupViewModel;
                  if (lockup) {
                      let isLive = false;
                      let targetId = null;
                      const overlays = lockup.contentImage?.thumbnailViewModel?.overlays || [];
                      for (const o of overlays) {
                        const badges = o.thumbnailBottomOverlayViewModel?.badges || [];
                        for (const b of badges) {
                          const tvm = b.thumbnailBadgeViewModel;
                          if (tvm?.badgeStyle === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE' || tvm?.text === 'LIVE') {
                            isLive = true;
                            targetId = tvm.animationActivationTargetId;
                          }
                        }
                      }
                      if (isLive) {
                        if (!targetId && lockup.contentId) targetId = lockup.contentId;
                        if (!targetId && lockup.metadata?.lockupMetadataViewModel?.videoId) targetId = lockup.metadata.lockupMetadataViewModel.videoId;
                        const title = lockup.metadata?.lockupMetadataViewModel?.title?.content || '';
                        if (targetId && !liveStreams.some(s => s.vid === targetId)) {
                          liveStreams.push({ vid: targetId, title });
                        }
                      }
                  }
                  const video = item.richItemRenderer?.content?.videoRenderer;
                  if (video) {
                    const isLive = video.thumbnailOverlays?.some(o => o.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE');
                    const title = video.title?.runs?.[0]?.text || '';
                    if (isLive && video.videoId && !liveStreams.some(s => s.vid === video.videoId)) {
                      liveStreams.push({ vid: video.videoId, title });
                    }
                  }
                }
                
                if (liveStreams.length > 0) {
                    const baseHandle = cleanName.replace(/^@+/, '');
                    const channelsToCreate = [];

                    const hasVerticalTitle = liveStreams.some(s => s.title.toLowerCase().includes('vertical') || s.title.toLowerCase().includes('shorts'));

                    const streamsToAdd = liveStreams.length > 2 ? liveStreams.slice(0, 2) : liveStreams;

                    // Resolve true orientation via live-info before falling back to list-order guess
                    let detectedOrientationByVid = {};
                    if (streamsToAdd.length > 1 && !hasVerticalTitle) {
                      try {
                        const infos = await Promise.all(
                          streamsToAdd.map(async (st) => {
                            try {
                              const r = await fetch(`/api/youtube/live-info?videoId=${encodeURIComponent(st.vid)}`, { cache: 'no-store' });
                              if (r.ok) {
                                const j = await r.json();
                                return { vid: st.vid, isShorts: !!j.isShorts, isExactOrientation: !!j.isExactOrientation };
                              }
                            } catch {}
                            return { vid: st.vid, isShorts: false, isExactOrientation: false };
                          })
                        );
                        const hasAnyExactOrTrue = infos.some(i => i.isExactOrientation || i.isShorts);
                        if (hasAnyExactOrTrue) {
                          infos.forEach(i => { detectedOrientationByVid[i.vid] = i.isShorts; });
                        }
                      } catch {}
                    }

                    streamsToAdd.forEach((stream, idx) => {
                      const hasDetected = Object.prototype.hasOwnProperty.call(detectedOrientationByVid, stream.vid);
                      const isVertical = hasDetected
                        ? detectedOrientationByVid[stream.vid]
                        : (
                            stream.title.toLowerCase().includes('vertical') ||
                            stream.title.toLowerCase().includes('shorts') ||
                            (streamsToAdd.length > 1 && !hasVerticalTitle && idx === 0)
                          );

                      let displayName = baseHandle;
                      if (liveStreams.length > 1) {
                        displayName = isVertical 
                          ? `${baseHandle} (Vertical)` 
                          : `${baseHandle} (Horizontal)`;
                      }

                      if (isVertical) {
                        setYoutubeShortsChannels(prev => {
                          const next = new Set(Array.from(prev, s => String(s).toLowerCase()));
                          next.add(stream.vid.toLowerCase());
                          try { localStorage.setItem('prochat_cached_youtube_shorts_channels', JSON.stringify(Array.from(next))); } catch (e) {}
                          return next;
                        });
                      }

                      setResolvedStreamerNames(prev => ({
                        ...prev,
                        [stream.vid.toLowerCase().trim()]: displayName
                      }));

                      channelsToCreate.push({
                        name: stream.vid,
                        displayName,
                        channelHandle: cleanName,
                        title: stream.title,
                        isShorts: isVertical
                      });
                    });

                    addChannel(platform, channelsToCreate);
                    return;
                }
              }
            }
          }
        } catch (err) {
          console.error("Failed to auto-expand multiple streams for handle:", err);
        }
      }
    } else if (platform === 'kick') {
      if (input.includes('kick.com/')) {
        cleanName = input.split('kick.com/')[1].split('/')[0].split('?')[0];
      }
      cleanName = cleanName.toLowerCase().replace(/^@+/, '').trim();
    } else if (platform === 'twitch') {
      if (input.includes('twitch.tv/')) {
        cleanName = input.split('twitch.tv/')[1].split('/')[0].split('?')[0];
      }
      cleanName = cleanName.toLowerCase().replace(/^@+/, '').replace(/^#+/, '').trim();
    }

    const checkKey = cleanName.toLowerCase().replace(/^@+/, '').trim();
    if (activeChannels.some(ch => ch.platform === platform && ch.name.toLowerCase().replace(/^@+/, '').trim() === checkKey)) {
      throw new Error('Channel already added');
    }
    addChannel(platform, cleanName);
  };

  // Uptime, Viewers, and Filter Tab state
  const [activeTab, setActiveTab] = useState('all');
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('multichat_sidebar_expanded') === 'true';
      } catch (e) {
        return false;
      }
    }
    return false;
  });
  const [isSidebarHidden, setIsSidebarHidden] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const handleToggleSidebar = React.useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setIsMobileSidebarOpen(prev => !prev);
    } else {
      setIsSidebarHidden(prev => !prev);
    }
  }, []);

  const handleSelectTab = React.useCallback((tab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setIsMobileSidebarOpen(false);
    }
  }, []);
  const [streamStartTimes, setStreamStartTimes] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('multichat_stream_start_times_v2');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
    }
    return {};
  });
  const [viewerCount, setViewerCount] = useState(19);

  // Drag and Drop state for reordering channels
  const [draggedIndex, setDraggedIndex] = useState(null);

  const handleDragStart = (e, id) => {
    e.dataTransfer.effectAllowed = 'move';
    const index = activeChannels.findIndex(ch => ch.id === id);
    setDraggedIndex(index);
  };

  const handleDragOver = (e, id) => {
    e.preventDefault();
    if (draggedIndex === null) return;
    
    const targetIndex = activeChannels.findIndex(ch => ch.id === id);
    if (draggedIndex === targetIndex) return;

    const items = [...activeChannels];
    const draggedItem = items[draggedIndex];
    items.splice(draggedIndex, 1);
    items.splice(targetIndex, 0, draggedItem);
    
    reorderChannels(items);
    setDraggedIndex(targetIndex);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // Track unread system events
  const [hasUnreadEvents, setHasUnreadEvents] = useState(false);
  const prevMessagesLengthRef = useRef(messages.length);

  useEffect(() => {
    if (activeTab === 'events') {
      setHasUnreadEvents(false);
      prevMessagesLengthRef.current = messages.length;
      return;
    }

    if (messages.length > prevMessagesLengthRef.current) {
      const newMessages = messages.slice(prevMessagesLengthRef.current);
      const hasNewEvent = newMessages.some(msg => msg.isSystemEvent);
      if (hasNewEvent) {
        setHasUnreadEvents(true);
      }
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages, activeTab]);

  const activeChannelsRef = useRef(activeChannels);
  useEffect(() => {
    activeChannelsRef.current = activeChannels;
  }, [activeChannels]);

  // Setup Connections
  useEffect(() => {
    let messageBuffer = [];
    let dripTimer = null;

    const drainBuffer = () => {
      if (messageBuffer.length === 0) {
        if (dripTimer) {
          clearInterval(dripTimer);
          dripTimer = null;
        }
        return;
      }

      // Smooth adaptive batch flush (designed to trickle messages over 3-second polling gaps)
      let batchSize = 1;
      if (messageBuffer.length > 150) batchSize = 10;
      else if (messageBuffer.length > 80) batchSize = 5;
      else if (messageBuffer.length > 40) batchSize = 3;
      else if (messageBuffer.length > 20) batchSize = 2;
      
      batchSize = Math.min(messageBuffer.length, batchSize);
      const batch = messageBuffer.splice(0, batchSize);

      setMessages(prev => {
        if (!batch || batch.length === 0) return prev;
        const seen = new Set();
        const startIdx = Math.max(0, prev.length - 200);
        for (let i = startIdx; i < prev.length; i++) {
          if (prev[i]?.id) seen.add(prev[i].id);
        }
        const toAdd = [];
        for (let i = 0; i < batch.length; i++) {
          const item = batch[i];
          if (item && item.id) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
          }
          // Extra guard against duplicate gift purchases in batch or recent history
          const isItemGift = item?.platform === 'youtube' && (
            item?.eventDetails?.subType === 'gift_purchase' || 
            item?.isGift || 
            item?.eventDetails?.isGift ||
            (typeof item?.text === 'string' && /membership\s*gift/i.test(item.text))
          );
          if (isItemGift) {
            const itemUser = (item.channelId || item.authorChannelId || item.username || '').replace(/^@+/, '').trim().toLowerCase();
            const itemDisplay = (item.displayName || '').replace(/^@+/, '').trim().toLowerCase();
            const itemTime = Number(item.rawTimestamp) || Date.now();
            const matchesGift = (m) => {
              if (m.platform !== 'youtube') return false;
              const mIsGift = m.isGift || m.eventDetails?.isGift || m.eventDetails?.subType === 'gift_purchase' || (typeof m.text === 'string' && /membership\s*gift/i.test(m.text));
              if (!mIsGift) return false;
              const mUser = (m.channelId || m.authorChannelId || m.username || '').replace(/^@+/, '').trim().toLowerCase();
              const mDisplay = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
              const sameUser = (itemUser && mUser && itemUser === mUser) || (itemDisplay && mDisplay && itemDisplay === mDisplay) || (!itemUser && !mUser);
              if (!sameUser) return false;
              const mTime = Number(m.rawTimestamp) || itemTime;
              return Math.abs(itemTime - mTime) < 15000;
            };
            const isDupInBatchOrPrev = toAdd.some(matchesGift) || prev.some(matchesGift);
            if (isDupInBatchOrPrev) continue;
          }
          toAdd.push(item);
        }
        if (toAdd.length === 0) return prev;
        return [...prev, ...toAdd];
      });

      // Process notifications / sounds / TTS for the batch
      const cfg = settingsRef.current;
      const u = userRef.current;
      const nameLower = (u?.username || 'streamer').toLowerCase();

      for (const msg of batch) {
        try {
          if (msg.isSystemEvent) {
            if (cfg.enableAlertSound) {
              playAlertSound(
                (cfg.alertSoundVolume !== undefined ? cfg.alertSoundVolume : 50) / 100,
                cfg.alertSoundType || 'bell'
              );
            }
            if (cfg.enableSuperchatTts && (msg.eventType === 'donation' || msg.isSuperChat)) {
              const amountStr = msg.eventDetails?.amount || '';
              const textToSpeak = `${msg.displayName || msg.username || 'Someone'} sent ${amountStr}${msg.text ? ': ' + msg.text : ''}`;
              speakMessage(
                '',
                textToSpeak,
                (cfg.ttsVolume !== undefined ? cfg.ttsVolume : 50) / 100,
                cfg.ttsSpeed !== undefined ? cfg.ttsSpeed : 1.0,
                false,
                cfg.ttsVoiceName
              );
            }
          } else {
            const hasBroadcasterBadge = Array.isArray(msg.badges) && msg.badges.includes('broadcaster');
            const isMe = (msg.username || '').toLowerCase() === (u?.username || '').toLowerCase() || hasBroadcasterBadge;
            const isBot = isBotMessage(msg);

            if (!isMe) {
              // Mention sound
              if (cfg.enableMentionSound && (!isBot || !cfg.hideBotMessages)) {
                const rawTextStr = typeof msg.text === 'string' ? msg.text : String(msg.text || '');
                const msgLower = rawTextStr.toLowerCase();
                const isMentioned = msgLower.includes(`@${nameLower}`) || msgLower.includes(nameLower);
                if (isMentioned) {
                  playMentionSound(
                    (cfg.mentionSoundVolume !== undefined ? cfg.mentionSoundVolume : 50) / 100,
                    cfg.mentionSoundType || 'bell'
                  );
                }
              }

              // TTS speak checking - respect hideBotMessages and ttsIgnoreBots
              const shouldIgnoreBot = isBot && (cfg.hideBotMessages || cfg.ttsIgnoreBots !== false);
              if (cfg.enableTts && !shouldIgnoreBot) {
                const rawTextStr = typeof msg.text === 'string' ? msg.text : String(msg.text || '');
                speakMessage(
                  msg.displayName || msg.username || 'User',
                  rawTextStr,
                  (cfg.ttsVolume !== undefined ? cfg.ttsVolume : 50) / 100,
                  cfg.ttsSpeed !== undefined ? cfg.ttsSpeed : 1.0,
                  cfg.ttsReadUsernames !== false,
                  cfg.ttsVoiceName,
                  cfg.ttsAntiSpam !== false,
                  cfg.ttsMaxChars || 150
                );
              }
            }
          }

          // Auto-trigger live native Super Chats, Gifts & Memberships; ignore unmapped bots,
          // while already-mapped tip bot donor names refresh username/DP & auto-launch immediately.
          if (
            cfg.ytSuperchatAutoTrigger !== false &&
            handleHighlightMessageRef.current
          ) {
            const msgId = msg.id || `${msg.platform || 'yt'}-${msg.username || ''}-${msg.rawTimestamp || Date.now()}`;
            const isRecentLive =
              !msg.rawTimestamp ||
              (msg.rawTimestamp >= dashboardMountedAtRef.current - 5000 &&
                Date.now() - msg.rawTimestamp < 30000);

            const isBotSender = Boolean(msg.isBot) || isBotMessage(msg);

            if (isRecentLive && !autoHighlightedIdsRef.current.has(msgId)) {
              if (isBotSender) {
                const parsedTip = parseExternalTipBotMessage(typeof msg.text === 'string' ? msg.text : String(msg.text || ''));
                const mappedProfile = parsedTip?.donorName ? findMappedViewerByAlias(parsedTip.donorName) : null;
                if (mappedProfile) {
                  const refreshed = refreshMappedProfileFromLiveChat(
                    mappedProfile,
                    messagesRef.current || [],
                    GLOBAL_AVATAR_CACHE
                  );
                  if (refreshed?.syntheticViewerMsg) {
                    autoHighlightedIdsRef.current.add(msgId);
                    if (autoHighlightedIdsRef.current.size > 500) autoHighlightedIdsRef.current.clear();
                    handleHighlightMessageRef.current(refreshed.syntheticViewerMsg, {
                      force: true,
                      autoTriggered: true,
                      overrideAmount: parsedTip.donationAmount,
                      overrideMessage: parsedTip.messageText || parsedTip.headerPart
                    });
                  }
                }
              } else {
                const isNativeDonation =
                  msg.eventType === 'donation' || msg.isSuperChat || Boolean(msg.eventDetails?.amount);
                const isNativeMember =
                  msg.eventType === 'subscription' || msg.eventType === 'membership';
                const isNativeGift =
                  msg.eventType === 'gift' ||
                  msg.isGift ||
                  Boolean(msg.giftDetails) ||
                  msg.eventDetails?.subType === 'gift_purchase' ||
                  msg.eventDetails?.subType === 'gift_redemption';

                if (isNativeDonation || isNativeMember || isNativeGift) {
                  autoHighlightedIdsRef.current.add(msgId);
                  if (autoHighlightedIdsRef.current.size > 500) autoHighlightedIdsRef.current.clear();
                  handleHighlightMessageRef.current(msg, { force: true, autoTriggered: true });
                }
              }
            }
          }
        } catch (err) {
          console.warn('[MultiChat] Notification processing error:', err);
        }
      }
    };

    // Drip / adaptive batch flush
    const startDrip = () => {
      if (dripTimer) return;
      drainBuffer();
      dripTimer = setInterval(drainBuffer, 100);
    };

    // Callback for incoming messages — never drops messages & deduplicates optimistic/sent messages
    const handleNewMessage = (msgOrChannel, maybeMsg) => {
      const msg = (typeof msgOrChannel === 'string' && maybeMsg && typeof maybeMsg === 'object') ? maybeMsg : msgOrChannel;
      if (!msg || typeof msg !== 'object') return;
      
      const isGift = msg.eventType === 'gift' || msg.isGift || Boolean(msg.giftDetails) || msg.eventDetails?.subType === 'gift';
      if (!isGift && msg.eventType !== 'donation' && msg.isSystemEvent && msg.rawTimestamp && clearedEventsAtRef.current > 0) {
        if (msg.rawTimestamp <= clearedEventsAtRef.current && (Date.now() - msg.rawTimestamp > 30000)) {
          return;
        }
      }

      // Filter out messages from channels that were removed or disabled
      if (!modeDemo && activeChannelsRef.current) {
        try {
          const isChannelActive = activeChannelsRef.current.some(ch => {
            if (!ch.enabled) return false;
            if (ch.platform !== msg.platform) return false;

            const msgChan = String(msg.channel || '').toLowerCase().replace(/^@+/, '').trim();
            // If this is a Kick message and channel is generic or empty, accept if any Kick channel is enabled
            if (msg.platform === 'kick' && (!msgChan || msgChan === 'kick')) {
              return true;
            }
            // If this is a YouTube message and channel is generic or global, accept if any YouTube channel is enabled
            if (msg.platform === 'youtube' && (!msgChan || msgChan === 'youtube' || msgChan === 'global')) {
              return true;
            }
            // If only 1 channel of this platform is active in the dashboard, match automatically
            const enabledSamePlatform = activeChannelsRef.current.filter(c => c.enabled && c.platform === msg.platform);
            if (enabledSamePlatform.length === 1) {
              return true;
            }

            const cleanChan = String(ch.name || '').toLowerCase().replace(/^@+/, '').trim();
            const cleanId = String(ch.id || '').toLowerCase().trim();
            const cleanDisplay = String(ch.displayName || '').toLowerCase().replace(/^@+/, '').trim();
            const cleanHandle = String(ch.channelHandle || '').toLowerCase().replace(/^@+/, '').trim();
            const cleanVid = String(ch.videoId || '').toLowerCase().trim();
            const msgVid = String(msg.videoId || '').toLowerCase().trim();
            const msgAuthorChan = String(msg.channelId || msg.authorChannelId || '').toLowerCase().trim();

            if (!msgChan) return true;
            return cleanChan === msgChan || 
                   cleanId === msgChan || 
                   cleanDisplay === msgChan ||
                   (cleanHandle && cleanHandle === msgChan) ||
                   (cleanId && cleanId === msgAuthorChan) ||
                   (msgVid && (cleanChan === msgVid || cleanId === msgVid)) ||
                   (cleanVid && msgVid && cleanVid === msgVid);
          });
          if (!isChannelActive) {
            return; // Ignore messages from disconnected/removed channels
          }
        } catch (filterErr) {
          console.warn('[MultiChat] Warning in isChannelActive check:', filterErr.message);
        }
      }

      if (msg && msg.text) {
        const normText = String(msg.text).trim();
        const existingIdx = (messagesRef.current || []).findIndex(m =>
          m.platform === msg.platform &&
          String(m.id || '').startsWith('opt_') &&
          String(m.text || '').trim() === normText &&
          (m.rawTimestamp || 0) >= Date.now() - 15000
        );
        if (existingIdx !== -1) {
          // Replace the broadcaster's optimistic message in-place with official received message
          setMessages(prev => prev.map((m, idx) => {
            if (idx === existingIdx) {
              return {
                ...msg,
                avatarUrl: msg.avatarUrl || msg.avatar || m.avatarUrl,
                badges: msg.badges || m.badges
              };
            }
            return m;
          }));
          return;
        }
      }

      // Deduplicate membership and gift events (prevent double membership gift cards)
      const isGiftEvent = msg && msg.platform === 'youtube' && (
        msg.eventType === 'subscription' || 
        msg.eventType === 'membership' || 
        msg.isGift || 
        msg.eventDetails?.isGift || 
        msg.eventDetails?.subType === 'gift_purchase' ||
        (typeof msg.text === 'string' && /membership\s*gift/i.test(msg.text))
      );
      if (isGiftEvent) {
        const u = (msg.username || '').replace(/^@+/, '').trim().toLowerCase();
        const d = (msg.displayName || '').replace(/^@+/, '').trim().toLowerCase();
        const cId = (msg.channelId || msg.authorChannelId || '').trim().toLowerCase();
        const subType = msg.eventDetails?.subType || msg.eventType;
        const msgTime = Number(msg.rawTimestamp) || Date.now();

        // Check both rendered messages and buffered messages waiting to drain
        const allCandidates = [
          ...(messagesRef.current || []),
          ...(messageBuffer || [])
        ];

        const isDuplicateGift = allCandidates.some(m => {
          if (m.platform !== 'youtube') return false;
          if (m.id && msg.id && m.id === msg.id) return true;
          const mTime = Number(m.rawTimestamp) || msgTime;
          if (Math.abs(msgTime - mTime) > 15000) return false;

          const mU = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
          const mD = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const mCId = (m.channelId || m.authorChannelId || '').trim().toLowerCase();
          const sameUser = (cId && mCId && cId === mCId) || (u && mU && u === mU) || (d && mD && d === mD) || (!cId && !mCId && !u && !mU);
          if (!sameUser) return false;

          const mIsGift = m.isGift || m.eventDetails?.isGift || m.eventDetails?.subType === 'gift_purchase' || (typeof m.text === 'string' && /membership\s*gift/i.test(m.text));
          const msgIsGift = msg.isGift || msg.eventDetails?.isGift || subType === 'gift_purchase' || (typeof msg.text === 'string' && /membership\s*gift/i.test(msg.text));
          if (mIsGift && msgIsGift) {
            return true;
          }
          if (m.text && msg.text && m.text.trim().toLowerCase() === msg.text.trim().toLowerCase()) {
            return true;
          }
          return false;
        });

        if (isDuplicateGift) {
          return; // Ignore duplicate membership / gift event
        }
      }

      // Deduplicate incoming system moderation events (prevent double timeout/mod messages)
      if (msg && msg.isSystemEvent && msg.eventType === 'moderation') {
        const target = (msg.eventDetails?.targetUser || '').replace(/^@+/, '').trim().toLowerCase();

        // 1. Resolve duration from recentTimeoutsRef only if triggered locally in UI within last 15s
        let msgDuration = msg.eventDetails?.duration || '';
        if (!msgDuration && target) {
          const cachedRef = recentTimeoutsRef.current.get(target);
          if (cachedRef && (Date.now() - (cachedRef.timestamp || 0)) < 15000) {
            msgDuration = cachedRef.durationStr || formatDurationText(cachedRef.durationSeconds);
          }
        }

        if (msgDuration) {
          msg.eventDetails = { ...(msg.eventDetails || {}), duration: msgDuration };
          if (msg.eventDetails.targetUser && msg.eventDetails.modUser) {
            msg.text = `@${msg.eventDetails.targetUser} was timed out by @${msg.eventDetails.modUser} for ${msgDuration}.`;
          } else if (msg.text && !msg.text.includes(' for ')) {
            msg.text = msg.text.replace(/\s*\.?$/, ` for ${msgDuration}.`);
          }
        } else {
          // No duration known (e.g. timeout performed externally on YouTube without public duration)
          // Clean text so it doesn't show fake "for 5 minutes"
          let cleanText = (msg.text || '').replace(/\s+for\s+[0-9]+\s*[a-zA-Z]+\.?/i, '.');
          if (msg.eventDetails?.targetUser && msg.eventDetails?.modUser) {
            cleanText = `@${msg.eventDetails.targetUser} was timed out by @${msg.eventDetails.modUser}.`;
          } else if (msg.eventDetails?.targetUser) {
            cleanText = `@${msg.eventDetails.targetUser} was timed out.`;
          }
          msg.text = cleanText;
          if (msg.eventDetails) {
            delete msg.eventDetails.duration;
          }
        }

        // Sync moderation state with the actual parsed timeout duration
        if (target && (msg.eventDetails?.action === 'timeout' || (msg.text && /timed\s+out|timeout/i.test(msg.text)))) {
          const durMs = msgDuration ? getDurationMs(msgDuration, 10) : 10000;
          const expiryTime = (msg.rawTimestamp ? Number(msg.rawTimestamp) : Date.now()) + durMs;

          setModeration(prev => {
            const nextTimed = new Map(prev.timedOutUsers || []);
            nextTimed.set(target, expiryTime);

            const nextActors = new Map(prev.timeoutActorMap || []);
            if (msg.eventDetails?.modUser) {
              nextActors.set(target, msg.eventDetails.modUser);
            }

            const nextDurations = new Map(prev.timeoutDurationMap || []);
            if (msgDuration) {
              nextDurations.set(target, msgDuration);
            }

            return {
              ...prev,
              timedOutUsers: nextTimed,
              timeoutActorMap: nextActors,
              timeoutDurationMap: nextDurations
            };
          });

          if (msgDuration) {
            recentTimeoutsRef.current.set(target, {
              target,
              durationStr: msgDuration,
              durationSeconds: Math.round(durMs / 1000),
              modHandle: msg.eventDetails?.modUser || null,
              timestamp: Date.now()
            });
          }
        }

        const existingModIdx = (messagesRef.current || []).findIndex(m =>
          m.isSystemEvent &&
          m.eventType === 'moderation' &&
          (m.rawTimestamp || 0) >= Date.now() - 15000 &&
          (
            (target && (m.eventDetails?.targetUser || '').replace(/^@+/, '').trim().toLowerCase() === target) ||
            (target && m.text && m.text.toLowerCase().includes(`@${target}`)) ||
            (m.text && msg.text && m.text.trim().toLowerCase() === msg.text.trim().toLowerCase())
          )
        );
        if (existingModIdx !== -1) {
          // If the incoming message or existing message has richer information, update in-place while strictly preserving duration
          setMessages(prev => prev.map((m, idx) => {
            if (idx === existingModIdx) {
              const bestMod = msg.eventDetails?.modUser || m.eventDetails?.modUser;
              const bestTarget = msg.eventDetails?.targetUser || m.eventDetails?.targetUser;
              const bestDuration = msg.eventDetails?.duration || m.eventDetails?.duration || msgDuration || '';
              const bestText = (bestTarget && bestMod)
                ? (bestDuration ? `@${bestTarget} was timed out by @${bestMod} for ${bestDuration}.` : `@${bestTarget} was timed out by @${bestMod}.`)
                : (bestDuration && m.text && !m.text.includes(' for ') ? m.text.replace(/\s*\.?$/, ` for ${bestDuration}.`) : (msg.text || m.text));
              return {
                ...m,
                ...msg,
                id: m.id, // preserve key
                text: bestText,
                eventDetails: {
                  ...(m.eventDetails || {}),
                  ...(msg.eventDetails || {}),
                  duration: bestDuration || undefined,
                  modUser: bestMod,
                  targetUser: bestTarget
                }
              };
            }
            return m;
          }));
          return; // Ignore duplicate system event
        }
      }

      // If a regular chat message arrives, the user is chatting in the live stream,
      // which proves their timeout has ended. Immediately clear any timeout for this user.
      if (msg && !msg.isSystemEvent) {
        const u = (msg.username || '').replace(/^@+/, '').trim().toLowerCase();
        const d = (msg.displayName || '').replace(/^@+/, '').trim().toLowerCase();
        const c = (msg.channelId || msg.authorChannelId || msg.authorExternalChannelId || '').trim().toLowerCase();
        const keysToCheck = [u, d, c, `@${u}`, `@${d}`].filter(Boolean);
        setModeration(prev => {
          if (!prev?.timedOutUsers) return prev;
          const timedMap = prev.timedOutUsers instanceof Map 
            ? prev.timedOutUsers 
            : new Map(Object.entries(prev.timedOutUsers || {}));
          
          let changed = false;
          const nextTimed = new Map(timedMap);
          for (const [k] of timedMap.entries()) {
            const cleanK = String(k).replace(/^@+/, '').trim().toLowerCase();
            if (keysToCheck.includes(cleanK) || keysToCheck.includes(k)) {
              nextTimed.delete(k);
              changed = true;
            }
          }

          if (!changed) return prev;

          const nextActors = prev.timeoutActorMap instanceof Map ? new Map(prev.timeoutActorMap) : new Map(Object.entries(prev.timeoutActorMap || {}));
          for (const k of nextActors.keys()) {
            const cleanK = String(k).replace(/^@+/, '').trim().toLowerCase();
            if (keysToCheck.includes(cleanK) || keysToCheck.includes(k)) {
              nextActors.delete(k);
            }
          }

          const nextDurations = prev.timeoutDurationMap instanceof Map ? new Map(prev.timeoutDurationMap) : new Map(Object.entries(prev.timeoutDurationMap || {}));
          for (const k of nextDurations.keys()) {
            const cleanK = String(k).replace(/^@+/, '').trim().toLowerCase();
            if (keysToCheck.includes(cleanK) || keysToCheck.includes(k)) {
              nextDurations.delete(k);
            }
          }

          return { 
            ...prev, 
            timedOutUsers: nextTimed,
            timeoutActorMap: nextActors,
            timeoutDurationMap: nextDurations
          };
        });
      }

      messageBuffer.push(msg);
      startDrip();
    };

    // Callback for connection status updates
    const handleStatusUpdate = (ch, status, metadata, platform = 'youtube') => {
      if (metadata && metadata.displayName) {
        const rawClean = ch.replace(/^@+/, '').trim();
        const atClean = `@${rawClean}`;
        const lowerRaw = rawClean.toLowerCase();
        const lowerAt = atClean.toLowerCase();
        setResolvedStreamerNames(prev => ({
          ...prev,
          [ch]: metadata.displayName,
          [rawClean]: metadata.displayName,
          [atClean]: metadata.displayName,
          [lowerRaw]: metadata.displayName,
          [lowerAt]: metadata.displayName
        }));
      }
      if (ch === 'all') {
        setPlatformStatuses(prev => ({ ...prev, twitch: status }));
      } else if (ch === 'kick_all') {
        setPlatformStatuses(prev => ({ ...prev, kick: status }));
      } else if (ch === 'youtube_all') {
        setPlatformStatuses(prev => ({ ...prev, youtube: status }));
      } else {
        // Individual channel status - map across platform-prefixed AND plain variants
        const rawClean = ch.replace(/^@+/, '').trim();
        const atClean = `@${rawClean}`;
        const justClean = ch.replace('@', '').trim();
        const lowerCh = ch.toLowerCase();
        const lowerRaw = rawClean.toLowerCase();
        const lowerAt = atClean.toLowerCase();

        setPlatformStatuses(prev => ({ 
          ...prev, 
          [ch]: status,
          [rawClean]: status,
          [atClean]: status,
          [justClean]: status,
          [lowerCh]: status,
          [lowerRaw]: status,
          [lowerAt]: status,
          [`${platform}_${ch}`]: status,
          [`${platform}_${rawClean}`]: status,
          [`${platform}_${atClean}`]: status,
          [`${platform}_${justClean}`]: status,
          [`${platform}_${lowerCh}`]: status,
          [`${platform}_${lowerRaw}`]: status,
          [`${platform}_${lowerAt}`]: status
        }));
      }

      // Handle stream metrics based on status
      const rawClean = ch.replace(/^@+/, '').trim();
      const atClean = `@${rawClean}`;
      const justClean = ch.replace('@', '').trim();
      const lowerCh = ch.toLowerCase();
      const lowerRaw = rawClean.toLowerCase();
      const lowerAt = atClean.toLowerCase();

      if (status === 'connected') {
        const startTimeVal = metadata?.startTime;
        if (startTimeVal) {
          const parsedMs = parseStartTimeMs(startTimeVal);
          if (parsedMs && parsedMs > 0 && parsedMs <= Date.now() + 60000) {
            setStreamStartTimes(prev => {
              const existingMs = parseStartTimeMs(prev[`${platform}_${rawClean}`] || prev[ch] || prev[rawClean]);
              // Protect from stale VOD dates (older by > 24 hours than already established live start time)
              if (existingMs && (existingMs - parsedMs > 24 * 3600 * 1000)) {
                return prev;
              }
              const next = { 
                ...prev, 
                [ch]: startTimeVal, 
                [rawClean]: startTimeVal, 
                [atClean]: startTimeVal, 
                [justClean]: startTimeVal,
                [lowerCh]: startTimeVal,
                [lowerRaw]: startTimeVal,
                [lowerAt]: startTimeVal,
                [`${platform}_${ch}`]: startTimeVal,
                [`${platform}_${rawClean}`]: startTimeVal,
                [`${platform}_${atClean}`]: startTimeVal,
                [`${platform}_${justClean}`]: startTimeVal,
                [`${platform}_${lowerCh}`]: startTimeVal,
                [`${platform}_${lowerRaw}`]: startTimeVal,
                [`${platform}_${lowerAt}`]: startTimeVal
              };
              try { localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next)); } catch (e) {}
              return next;
            });
          }
        } else if (platform === 'youtube') {
          // If startTimeVal was not provided in this payload, restore from existing cache if available
          try {
            const stored = localStorage.getItem('multichat_stream_start_times_v2');
            if (stored) {
              const parsed = JSON.parse(stored);
              const cached = parsed[`${platform}_${rawClean}`] || parsed[ch] || parsed[rawClean] || parsed[atClean] || parsed[justClean] || parsed[lowerCh] || parsed[lowerRaw] || parsed[lowerAt];
              if (cached) {
                setStreamStartTimes(prev => {
                  if (prev[`${platform}_${rawClean}`] || prev[ch] || prev[rawClean]) return prev;
                  return {
                    ...prev,
                    [ch]: cached, [rawClean]: cached, [atClean]: cached, [justClean]: cached, [lowerCh]: cached, [lowerRaw]: cached, [lowerAt]: cached,
                    [`${platform}_${ch}`]: cached, [`${platform}_${rawClean}`]: cached, [`${platform}_${atClean}`]: cached, [`${platform}_${justClean}`]: cached, [`${platform}_${lowerCh}`]: cached, [`${platform}_${lowerRaw}`]: cached, [`${platform}_${lowerAt}`]: cached
                  };
                });
              }
            }
          } catch (e) {}
        }
        if (metadata && metadata.viewers !== undefined && metadata.viewers !== null && metadata.viewers >= 0) {
          setStreamViewers(prev => {
            const next = { 
              ...prev, 
              [`${platform}_${ch}`]: metadata.viewers, 
              [`${platform}_${rawClean}`]: metadata.viewers, 
              [`${platform}_${atClean}`]: metadata.viewers, 
              [`${platform}_${justClean}`]: metadata.viewers,
              [`${platform}_${lowerCh}`]: metadata.viewers,
              [`${platform}_${lowerRaw}`]: metadata.viewers,
              [`${platform}_${lowerAt}`]: metadata.viewers
            };
            try { localStorage.setItem('prochat_cached_stream_viewers', JSON.stringify(next)); } catch (e) {}
            return next;
          });
        }
        if (metadata && metadata.likes !== undefined && metadata.likes !== null) {
          setStreamLikes(prev => {
            const next = { 
              ...prev, 
              [`${platform}_${ch}`]: metadata.likes, 
              [`${platform}_${rawClean}`]: metadata.likes, 
              [`${platform}_${atClean}`]: metadata.likes, 
              [`${platform}_${justClean}`]: metadata.likes,
              [`${platform}_${lowerCh}`]: metadata.likes,
              [`${platform}_${lowerRaw}`]: metadata.likes,
              [`${platform}_${lowerAt}`]: metadata.likes
            };
            try { localStorage.setItem('prochat_cached_stream_likes', JSON.stringify(next)); } catch (e) {}
            return next;
          });
        }
        if (metadata && metadata.videoId) {
          setStreamVideoIds(prev => ({
            ...prev,
            [`${platform}_${ch}`]: metadata.videoId,
            [`${platform}_${rawClean}`]: metadata.videoId,
            [`${platform}_${atClean}`]: metadata.videoId,
            [`${platform}_${justClean}`]: metadata.videoId,
            [`${platform}_${lowerCh}`]: metadata.videoId,
            [`${platform}_${lowerRaw}`]: metadata.videoId,
            [`${platform}_${lowerAt}`]: metadata.videoId
          }));
        }
        if (metadata && metadata.isShorts !== undefined) {
          setYoutubeShortsChannels(prev => {
            const next = new Set(Array.from(prev, s => String(s).toLowerCase()));
            const targets = [ch, rawClean, atClean, justClean, lowerCh, lowerRaw, lowerAt]
              .filter(Boolean)
              .map(s => String(s).toLowerCase());
            if (metadata.isShorts) {
              targets.forEach(t => next.add(t));
            } else {
              targets.forEach(t => next.delete(t));
            }
            try { localStorage.setItem('prochat_cached_youtube_shorts_channels', JSON.stringify(Array.from(next))); } catch (e) {}
            return next;
          });
          if (metadata.isExactShorts || metadata.isShorts === true) {
            setYoutubeExactOrientations(prev => ({
              ...prev,
              [lowerRaw]: !!metadata.isShorts,
              [lowerCh]: !!metadata.isShorts
            }));
          }
        }
      } else if (status === 'offline' || status === 'disconnected') {
        if (status === 'offline') {
          setStreamStartTimes(prev => {
            const next = { ...prev };
            delete next[ch];
            delete next[rawClean];
            delete next[atClean];
            delete next[justClean];
            delete next[lowerCh];
            delete next[lowerRaw];
            delete next[lowerAt];
            delete next[`${platform}_${ch}`];
            delete next[`${platform}_${rawClean}`];
            delete next[`${platform}_${atClean}`];
            delete next[`${platform}_${justClean}`];
            delete next[`${platform}_${lowerCh}`];
            delete next[`${platform}_${lowerRaw}`];
            delete next[`${platform}_${lowerAt}`];
            try { localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next)); } catch (e) {}
            return next;
          });
        }
        setStreamViewers(prev => {
          const next = { ...prev };
          delete next[`${platform}_${ch}`];
          delete next[`${platform}_${rawClean}`];
          delete next[`${platform}_${atClean}`];
          delete next[`${platform}_${justClean}`];
          delete next[`${platform}_${lowerCh}`];
          delete next[`${platform}_${lowerRaw}`];
          delete next[`${platform}_${lowerAt}`];
          try { localStorage.setItem('prochat_cached_stream_viewers', JSON.stringify(next)); } catch (e) {}
          return next;
        });
        setStreamLikes(prev => {
          const next = { ...prev };
          delete next[`${platform}_${ch}`];
          delete next[`${platform}_${rawClean}`];
          delete next[`${platform}_${atClean}`];
          delete next[`${platform}_${justClean}`];
          delete next[`${platform}_${lowerCh}`];
          delete next[`${platform}_${lowerRaw}`];
          delete next[`${platform}_${lowerAt}`];
          try { localStorage.setItem('prochat_cached_stream_likes', JSON.stringify(next)); } catch (e) {}
          return next;
        });

        if (platform === 'youtube') {
          setStreamVideoIds(prev => {
            const next = { ...prev };
            delete next[`${platform}_${ch}`];
            delete next[`${platform}_${rawClean}`];
            delete next[`${platform}_${atClean}`];
            delete next[`${platform}_${justClean}`];
            delete next[`${platform}_${lowerCh}`];
            delete next[`${platform}_${lowerRaw}`];
            delete next[`${platform}_${lowerAt}`];
            return next;
          });
          setYoutubeShortsChannels(prev => {
            const next = new Set(Array.from(prev, s => String(s).toLowerCase()));
            [ch, rawClean, atClean, justClean, lowerCh, lowerRaw, lowerAt]
              .filter(Boolean)
              .forEach(t => next.delete(String(t).toLowerCase()));
            try { localStorage.setItem('prochat_cached_youtube_shorts_channels', JSON.stringify(Array.from(next))); } catch (e) {}
            return next;
          });
          if (status === 'offline') {
            setYoutubeExactOrientations(prev => {
              const next = { ...prev };
              delete next[lowerRaw];
              delete next[lowerCh];
              return next;
            });
          }
        }
      }
    };

    // Initialize Twitch Client
    twitchClientRef.current = new TwitchChatClient(
      handleNewMessage,
      (ch, st, meta) => handleStatusUpdate(ch, st, meta, 'twitch')
    );

    // Initialize Kick Client
    kickClientRef.current = new KickChatClient(
      handleNewMessage,
      (ch, st, meta) => handleStatusUpdate(ch, st, meta, 'kick')
    );

    // Initialize YouTube Client
    youtubeClientRef.current = new YoutubeChatClient(
      handleNewMessage, 
      (ch, st, meta) => handleStatusUpdate(ch, st, meta, 'youtube'),
      (channelId, realName) => {
        if (realName && !realName.toLowerCase().includes('404') && !realName.toLowerCase().includes('not found')) {
          const cleanName = (channelId || '').toLowerCase().replace(/^@+/, '').trim();
          setResolvedStreamerNames(prev => ({
            ...prev,
            [cleanName]: realName
          }));
        }
        setMessages(prev => prev.map(msg => {
          if (msg.platform === 'youtube' && msg.channelId === channelId) {
            return { ...msg, displayName: realName };
          }
          return msg;
        }));
      },
      (msgId, authorChannelId, deletedBy, channelName, rawSnippetText, timeoutDuration) => {
        if (handleRemoteMessageDeletedRef.current) {
          handleRemoteMessageDeletedRef.current(msgId, authorChannelId, deletedBy, channelName, rawSnippetText, timeoutDuration);
        }
      }
    );

    // Initialize Simulator
    simulatorRef.current = new ChatSimulator(handleNewMessage);

    setClientsInitialized(true);

    return () => {
      messageBuffer = [];
      if (dripTimer) clearInterval(dripTimer);
      if (twitchClientRef.current) twitchClientRef.current.disconnect();
      if (kickClientRef.current) kickClientRef.current.disconnect();
      if (youtubeClientRef.current) youtubeClientRef.current.disconnect();
      if (simulatorRef.current) simulatorRef.current.stop();
      if (window.ttsManager) window.ttsManager.cancel();
      setClientsInitialized(false);
    };
  }, []);

  // Cancel currently queued/speaking messages if TTS settings are toggled off
  useEffect(() => {
    if (settings && !settings.enableTts && !settings.enableSuperchatTts) {
      if (window.ttsManager) {
        window.ttsManager.cancel();
      }
    }
  }, [settings?.enableTts, settings?.enableSuperchatTts]);

  // Update channels subscription whenever the list of active channels changes
  useEffect(() => {
    const enabledChannels = activeChannels.filter(ch => ch.enabled);

    // 1. Manage Twitch IRC connections
    const twitchChannels = enabledChannels.filter(ch => ch.platform === 'twitch');
    if (twitchClientRef.current && !modeDemo) {
      if (twitchChannels.length > 0) {
        if (!twitchClientRef.current.isConnected) {
          twitchClientRef.current.connect();
        }
        if (twitchClientRef.current.channels) {
          Array.from(twitchClientRef.current.channels).forEach(ch => {
            if (!twitchChannels.some(tc => tc.name.toLowerCase().replace(/^@+/, '').trim() === ch.toLowerCase().replace(/^@+/, '').trim())) {
              twitchClientRef.current.leave(ch);
            }
          });
        }
        twitchChannels.forEach(ch => {
          twitchClientRef.current.join(ch.name);
        });
        setPlatformStatuses(prev => ({
          ...prev,
          twitch: twitchClientRef.current.isConnected ? 'connected' : 'connecting'
        }));
      } else {
        if (twitchClientRef.current.isConnected || twitchClientRef.current.socket) {
          twitchClientRef.current.disconnect();
        }
        setPlatformStatuses(prev => ({
          ...prev,
          twitch: 'disconnected'
        }));
      }
    }

    // 2. Manage Kick Pusher connections & Kick Live Status Polling
    const kickChannels = enabledChannels.filter(ch => ch.platform === 'kick');
    if (kickClientRef.current && !modeDemo) {
      if (kickChannels.length > 0) {
        if (!kickClientRef.current.isConnected) {
          kickClientRef.current.connect();
        }
        if (kickClientRef.current.channelsMap) {
          Array.from(kickClientRef.current.channelsMap.keys()).forEach(ch => {
            if (!kickChannels.some(kc => kc.name.toLowerCase().replace(/^@+/, '').trim() === ch)) {
              kickClientRef.current.leave(ch);
            }
          });
        }
        kickChannels.forEach(ch => {
          const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
          kickClientRef.current.join(ch.name);

          // Fetch real-time Kick stream status (LIVE vs OFFLINE)
          fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/kick/api/v2/channels/${cleanName}`)
            .then(res => res.ok ? res.json() : null)
            .then(data => {
              const kickUser = data?.user;
              const kickDisplayName = kickUser?.username || kickUser?.display_name || kickUser?.name || data?.username || data?.name;
              if (kickDisplayName) {
                setResolvedStreamerNames(prev => ({ ...prev, [cleanName]: kickDisplayName }));
              }
              const livestream = data?.livestream;
              if (livestream && livestream.is_live !== false) {
                // Stream is LIVE on Kick
                const viewers = livestream.viewer_count || 0;
                const startTime = livestream.created_at || livestream.start_time;
                setStreamViewers(prev => {
                  const next = { ...prev, [`kick_${cleanName}`]: viewers, [`kick_${ch.name}`]: viewers, [`kick_@${cleanName}`]: viewers };
                  try { localStorage.setItem('prochat_cached_stream_viewers', JSON.stringify(next)); } catch (e) {}
                  return next;
                });
                if (startTime) {
                  setStreamStartTimes(prev => {
                    const next = { ...prev, [`kick_${cleanName}`]: startTime, [`kick_${ch.name}`]: startTime, [`kick_@${cleanName}`]: startTime };
                    try { localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next)); } catch (e) {}
                    return next;
                  });
                }
                setPlatformStatuses(prev => ({ ...prev, [`kick_${cleanName}`]: 'connected', kick: kickClientRef.current?.isConnected ? 'connected' : prev.kick }));
              } else {
                // Stream is OFFLINE on Kick (Chatroom is still active)
                setStreamViewers(prev => {
                  const next = { ...prev };
                  delete next[`kick_${cleanName}`];
                  delete next[`kick_${ch.name}`];
                  delete next[`kick_@${cleanName}`];
                  try { localStorage.setItem('prochat_cached_stream_viewers', JSON.stringify(next)); } catch (e) {}
                  return next;
                });
                setStreamStartTimes(prev => {
                  const next = { ...prev };
                  delete next[`kick_${cleanName}`];
                  delete next[`kick_${ch.name}`];
                  delete next[`kick_@${cleanName}`];
                  try { localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next)); } catch (e) {}
                  return next;
                });
                if (kickClientRef.current && kickClientRef.current.isConnected) {
                  setPlatformStatuses(prev => ({ ...prev, [`kick_${cleanName}`]: 'offline', kick: 'connected' }));
                }
              }
            })
            .catch(() => {
              // Maintain current stream viewers/start times during transient network errors
              if (kickClientRef.current && kickClientRef.current.isConnected) {
                setPlatformStatuses(prev => ({ ...prev, [`kick_${cleanName}`]: 'connected', kick: 'connected' }));
              }
            });
        });
      } else {
        if (kickClientRef.current.isConnected || kickClientRef.current.socket) {
          kickClientRef.current.disconnect();
        }
        setPlatformStatuses(prev => ({
          ...prev,
          kick: 'disconnected'
        }));
      }
    }

    // 3. Manage YouTube polling connections
    const youtubeChannels = enabledChannels.filter(ch => ch.platform === 'youtube');
    if (youtubeClientRef.current && !modeDemo) {
      if (youtubeChannels.length > 0) {
        if (youtubeClientRef.current.activePolls) {
          Array.from(youtubeClientRef.current.activePolls.keys()).forEach(ch => {
            if (!youtubeChannels.some(yc => {
              const cleanYc = (yc.name || '').toLowerCase().replace(/^@+/, '').trim();
              const cleanHandle = (yc.channelHandle || '').toLowerCase().replace(/^@+/, '').trim();
              const cleanId = String(yc.id || '').toLowerCase().trim();
              return cleanYc === ch || cleanHandle === ch || cleanId === ch;
            })) {
              youtubeClientRef.current.leave(ch);
            }
          });
        }
        youtubeChannels.forEach(ch => {
          const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
          setPlatformStatuses(prev => ({
            ...prev,
            [cleanName]: prev[cleanName] === 'connected' ? 'connected' : 'connecting',
            youtube: 'connected'
          }));
          youtubeClientRef.current.join(ch.name, settings.youtubeChatMode || 'live');

          // Resolve YouTube channel display name (e.g. "@duplicatebunnysank9" -> "Duplicate Bunny Sank")
          if (youtubeClientRef.current && youtubeClientRef.current.resolveChannelName) {
            youtubeClientRef.current.resolveChannelName(ch.name).then(resolvedTitle => {
              if (resolvedTitle && !resolvedTitle.toLowerCase().includes('404') && !resolvedTitle.toLowerCase().includes('not found') && resolvedTitle.toLowerCase() !== 'youtube') {
                setResolvedStreamerNames(prev => ({
                  ...prev,
                  [cleanName]: resolvedTitle.replace(/^@+/, '')
                }));
              }
            }).catch(() => {});
          }
        });
      } else {
        youtubeClientRef.current.disconnect();
        setPlatformStatuses(prev => ({
          ...prev,
          youtube: 'disconnected'
        }));
      }
    }

    // 4. Manage Simulator for simulated streams / demo mode
    const simulatedChannels = enabledChannels.filter(ch => 
      ch.platform === 'tiktok' || ch.platform === 'rumble' || ch.platform === 'x'
    );
    if (simulatorRef.current) {
      if (simulatedChannels.length > 0 || modeDemo) {
        const channelsToSimulate = modeDemo 
          ? [
              { id: 'demo-youtube', name: 'DemoStreamerYT', platform: 'youtube', enabled: true }
            ]
          : simulatedChannels;
        simulatorRef.current.start(channelsToSimulate);
        
        // Force YouTube status to connected in demo mode
        if (modeDemo) {
          setPlatformStatuses(prev => ({
            ...prev,
            youtube: 'connected'
          }));
        }
      } else {
        simulatorRef.current.stop();
      }
    }

    const currentEnabledKeys = new Set();
    enabledChannels.forEach(ch => {
      const raw = (ch.name || '').toLowerCase().trim();
      const clean = raw.replace(/^@+/, '').trim();
      const plat = (ch.platform || '').toLowerCase().trim();
      currentEnabledKeys.add(raw);
      currentEnabledKeys.add(clean);
      currentEnabledKeys.add(`@${clean}`);
      currentEnabledKeys.add(ch.name);
      if (plat) {
        currentEnabledKeys.add(`${plat}_${raw}`);
        currentEnabledKeys.add(`${plat}_${clean}`);
        currentEnabledKeys.add(`${plat}_@${clean}`);
        currentEnabledKeys.add(`${plat}_${ch.name}`);
        currentEnabledKeys.add(`${plat}_@${raw}`);
      }
    });

    setPlatformStatuses(prev => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        const cleanK = k.toLowerCase().replace(/^@+/, '').trim();
        if (k !== 'youtube' && k !== 'kick' && k !== 'twitch' && !currentEnabledKeys.has(cleanK) && !currentEnabledKeys.has(k)) {
          delete next[k];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
    setStreamViewers(prev => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        const cleanK = k.toLowerCase().replace(/^@+/, '').trim();
        if (!currentEnabledKeys.has(k) && !currentEnabledKeys.has(cleanK)) {
          delete next[k];
          changed = true;
        }
      });
      if (changed) localStorage.setItem('prochat_cached_stream_viewers', JSON.stringify(next));
      return changed ? next : prev;
    });
    setStreamLikes(prev => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        const cleanK = k.toLowerCase().replace(/^@+/, '').trim();
        if (!currentEnabledKeys.has(k) && !currentEnabledKeys.has(cleanK)) {
          delete next[k];
          changed = true;
        }
      });
      if (changed) localStorage.setItem('prochat_cached_stream_likes', JSON.stringify(next));
      return changed ? next : prev;
    });
    setStreamStartTimes(prev => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        const cleanK = k.toLowerCase().replace(/^@+/, '').trim();
        if (!currentEnabledKeys.has(k) && !currentEnabledKeys.has(cleanK) && !currentEnabledKeys.has(k.replace(/^@+/, ''))) {
          delete next[k];
          changed = true;
        }
      });
      if (changed) localStorage.setItem('multichat_stream_start_times_v2', JSON.stringify(next));
      return changed ? next : prev;
    });

  }, [activeChannels, modeDemo, settings.youtubeChatMode, clientsInitialized]);



  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Handle sending a streamer message to selected targets
  const handleSendMessage = async (text, targets) => {
    const promises = targets.map(async (target) => {
      let handleName = target.name || 'Streamer';
      let realDisplayName = target.displayName || handleName;
      let rawAvatar = target.avatar;

      if (target.platform === 'kick') {
        const storedKickUser = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_username') : null) || '';
        const storedKickAvatar = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_avatar') : null) || '';
        handleName = storedKickUser || target.name;
        realDisplayName = storedKickUser || (target.displayName && !target.displayName.startsWith('@') ? target.displayName : handleName);
        if (storedKickAvatar) rawAvatar = storedKickAvatar;
      } else if (target.platform === 'youtube') {
        handleName = user?.ytCustomHandle || target.name;
        realDisplayName = user?.ytChannelName || (target.displayName && !target.displayName.startsWith('@') ? target.displayName : handleName);
        if (user?.avatarUrl || user?.avatar) rawAvatar = user.avatarUrl || user.avatar;
      } else if (target.platform === 'twitch') {
        handleName = target.name;
        realDisplayName = target.displayName || target.name;
      }

      const validAvatarUrl = typeof rawAvatar === 'string' && rawAvatar.startsWith('http') ? rawAvatar : null;

      let tempOptId = 'opt_' + Math.random().toString(36).substring(2, 11);
      const streamerMsg = {
        id: tempOptId,
        platform: target.platform,
        channel: target.name.toLowerCase(),
        username: handleName,
        displayName: realDisplayName,
        avatarUrl: validAvatarUrl || undefined,
        color: target.platform === 'twitch' ? '#9146ff' : target.platform === 'kick' ? '#53fc18' : '#ffc107',
        text: text,
        badges: ['broadcaster'],
        rawTimestamp: Date.now(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      };
      setMessages(prev => [...prev, streamerMsg].slice(-800));

      // Direct YouTube Live Chat API Posting
      if (target.platform === 'youtube') {
        const liveChatId = resolveLiveChatId(target);

        try {
          console.log('[MultiChat] Posting YouTube chat message with auto-detected live broadcast...');
          const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user?.id,
              userEmail: user?.email,
              channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
              liveChatId: liveChatId,
              message: text
            })
          });

          const result = await res.json();
          if (!res.ok) {
            console.warn('[MultiChat] YouTube Chat Send notice:', result.error || result);
            const rawErr = typeof result.error === 'string' ? result.error : JSON.stringify(result.error || '');
            const cleanErr = rawErr.replace(/<[^>]*>?/gm, '').trim();
            showToast('YouTube Chat Notice', cleanErr || 'Failed to send YouTube live chat message.', 'error');
          }
        } catch (err) {
          console.warn('[MultiChat] Failed to dispatch YouTube message:', err);
        }
      }

      // Direct Kick Live Chat API Posting
      if (target.platform === 'kick') {
        try {
          const cleanName = target.name.toLowerCase().replace(/^@+/, '').trim();
          const kickToken = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_auth_token') : null) || '';
          const kickRefreshToken = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_refresh_token') : null) || '';
          const kickUser = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_username') : null) || '';
          const kickCookie = (typeof window !== 'undefined' ? localStorage.getItem('prochat_kick_cookie') : null) || '';
          const cachedChatroomId = (typeof window !== 'undefined' ? localStorage.getItem(`prochat_kick_chatroom_id_${cleanName}`) : null) ||
                                    kickClientRef.current?.channelsMap?.get(cleanName) || '';

          const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/kick/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'send',
              channel: target.name,
              message: text,
              userEmail: user?.email,
              userId: user?.id,
              kickUser,
              chatroomId: cachedChatroomId,
              kickToken,
              kickRefreshToken,
              kickCookie
            })
          });

          const result = await res.json();
          if (!res.ok || !result.success) {
            console.warn('[MultiChat] Kick Chat Send notice:', result?.error);
            // Roll back optimistic message if delivery to Kick failed
            if (tempOptId) {
              setMessages(prev => prev.filter(m => m.id !== tempOptId));
            }
            const errStr = typeof result?.error === 'string' ? result.error : 'Failed to send Kick chat message';
            showToast('Kick Chat Notice', errStr, 'error');
          } else {
            console.log('[MultiChat] Successfully posted Kick chat message:', result);
            if (result.newToken && typeof window !== 'undefined') {
              localStorage.setItem('prochat_kick_auth_token', result.newToken);
            }
            if (result.chatroomId && typeof window !== 'undefined') {
              localStorage.setItem(`prochat_kick_chatroom_id_${cleanName}`, String(result.chatroomId));
            }
          }
        } catch (err) {
          console.warn('[MultiChat] Failed to dispatch Kick message:', err);
          if (tempOptId) {
            setMessages(prev => prev.filter(m => m.id !== tempOptId));
          }
          showToast('Kick Chat Notice', `Network error when posting to Kick chat (${err.message}).`, 'error');
        }
      }
    });

    await Promise.all(promises);
  };

  const handleHeadlessConnectYouTube = async () => {
    try {
      showToast('YouTube Auth', 'Opening Google Account Picker window... Please select your account in the window.', 'info');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/headless-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user?.email })
      });
      const data = await res.json();
      if (data.success) {
        showToast('YouTube Connected', `YouTube account ${data.handle} connected successfully.`, 'success');
      } else {
        showToast('Connection Notice', data.error || 'Could not complete login.', 'error');
      }
    } catch (e) {
      console.warn('Headless connect exception:', e);
    }
  };

  const resolveLiveChatId = (msgObj) => {
    if (msgObj?.liveChatId && typeof msgObj.liveChatId === 'string') {
      const trimmed = msgObj.liveChatId.trim();
      if (trimmed.length >= 11 && !trimmed.startsWith('sys-') && !trimmed.startsWith('LCC.') && !trimmed.startsWith('@') && !trimmed.startsWith('UC')) {
        return trimmed;
      }
    }
    if (msgObj?.videoId && typeof msgObj.videoId === 'string') {
      const trimmed = msgObj.videoId.trim();
      if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    }
    const channelKey = (msgObj?.channel || msgObj?.name || '').toLowerCase().replace(/^@+/, '').trim();
    if (channelKey && youtubeClientRef.current?.activePolls?.has(channelKey)) {
      const poll = youtubeClientRef.current.activePolls.get(channelKey);
      if (poll?.videoId) return poll.videoId;
      if (poll?.liveChatId) return poll.liveChatId;
    }
    if (youtubeClientRef.current?.activePolls) {
      for (const [_, p] of youtubeClientRef.current.activePolls) {
        if (p?.videoId) return p.videoId;
        if (p?.liveChatId) return p.liveChatId;
      }
    }
    return '';
  };

  const resolveTargetChannelId = (msgObj) => {
    if (msgObj && typeof msgObj === 'object') {
      const candidates = [msgObj.channelId, msgObj.authorChannelId, msgObj.userId, msgObj.authorExternalChannelId];
      for (const cand of candidates) {
        if (cand && typeof cand === 'string' && cand.startsWith('UC')) {
          return cand;
        }
      }
    }
    const username = (msgObj?.username || msgObj?.displayName || (typeof msgObj === 'string' ? msgObj : '')).replace(/^@+/, '').trim().toLowerCase();
    if (username && Array.isArray(messages)) {
      const match = messages.find(m => {
        const u1 = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
        const u2 = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
        return (u1 === username || u2 === username) && (
          (m.channelId && typeof m.channelId === 'string' && m.channelId.startsWith('UC')) ||
          (m.authorChannelId && typeof m.authorChannelId === 'string' && m.authorChannelId.startsWith('UC')) ||
          (m.userId && typeof m.userId === 'string' && m.userId.startsWith('UC'))
        );
      });
      if (match) {
        return match.channelId || match.authorChannelId || match.userId;
      }
    }
    return (msgObj && typeof msgObj === 'object') ? (msgObj.channelId || msgObj.authorChannelId || msgObj.userId || '') : (typeof msgObj === 'string' ? msgObj : '');
  };

  const getModeratorHandle = (msgObj) => {
    // 1. Check user custom handle (e.g., @duplicatebunnysank9)
    const custom = user?.custom_handle || user?.ytCustomHandle || user?.user_metadata?.custom_handle;
    if (custom && custom !== '@user' && !custom.toLowerCase().includes('404')) {
      return custom.replace(/^@+/, '').trim();
    }

    // 2. Check verified channel's @username / handle
    const verifiedCh = activeChannels.find(ch => ch.enabled && ch.verified && ch.platform === (msgObj?.platform || 'youtube'));
    if (verifiedCh) {
      const handle = (verifiedCh.name && verifiedCh.name.startsWith('@') ? verifiedCh.name : null) || verifiedCh.customHandle || (verifiedCh.displayName && verifiedCh.displayName.startsWith('@') ? verifiedCh.displayName : null) || verifiedCh.name;
      if (handle && !handle.toLowerCase().includes('404')) {
        return handle.replace(/^@+/, '').trim();
      }
    }

    // 3. Any active channel's @username / handle
    const anyCh = activeChannels.find(ch => ch.enabled && ch.platform === (msgObj?.platform || 'youtube'));
    if (anyCh) {
      const handle = (anyCh.name && anyCh.name.startsWith('@') ? anyCh.name : null) || anyCh.customHandle || anyCh.name;
      if (handle && !handle.toLowerCase().includes('404')) {
        return handle.replace(/^@+/, '').trim();
      }
    }

    // 4. Message stream channel (the channel owner's handle/name)
    if (msgObj?.channel && !msgObj.channel.toLowerCase().includes('global')) {
      return msgObj.channel.replace(/^@+/, '').trim();
    }

    // 5. Fallback to username
    const username = user?.username || user?.user_metadata?.full_name;
    if (username && username !== 'Streamer' && !username.toLowerCase().includes('404')) {
      return username.replace(/^@+/, '').trim();
    }
    return '';
  };

  const formatDurationText = (sec) => {
    if (sec === 10) return '10 seconds';
    if (sec === 60) return '60 seconds';
    if (sec === 300) return '5 minutes';
    if (sec === 600) return '10 minutes';
    if (sec === 1800) return '30 minutes';
    if (sec === 86400) return '24 hours';
    return sec >= 60 ? `${Math.floor(sec / 60)} minutes` : `${sec} seconds`;
  };

  const normalizeDurationText = (val) => {
    if (!val) return '';
    if (typeof val === 'number') return formatDurationText(val);
    const str = String(val).trim();
    const m = str.match(/([0-9]+)\s*([a-zA-Z]+)?/i);
    if (!m) return str;
    const num = parseInt(m[1], 10);
    const unit = (m[2] || '').toLowerCase();
    if (!unit || unit.startsWith('s')) {
      if (num === 10) return '10 seconds';
      if (num === 60) return '60 seconds';
      if (num === 300) return '5 minutes';
      if (num === 600) return '10 minutes';
      if (num === 1800) return '30 minutes';
      if (num === 86400) return '24 hours';
      return `${num} seconds`;
    }
    if (unit.startsWith('m')) {
      if (num === 1) return '60 seconds';
      if (num === 5) return '5 minutes';
      if (num === 10) return '10 minutes';
      if (num === 30) return '30 minutes';
      return `${num} minutes`;
    }
    if (unit.startsWith('h')) {
      if (num === 24) return '24 hours';
      if (num === 1) return '1 hour';
      return `${num} hours`;
    }
    if (unit.startsWith('d')) {
      if (num === 1) return '24 hours';
      return `${num} days`;
    }
    return str;
  };

  const getDurationMs = (durationStr, defaultSec = 10) => {
    if (!durationStr) return defaultSec * 1000;
    const m = String(durationStr).match(/([0-9]+)\s*([a-zA-Z]+)?/i);
    if (!m) return defaultSec * 1000;
    const num = parseInt(m[1], 10);
    const unit = (m[2] || '').toLowerCase();
    if (!unit || unit.startsWith('s')) return num * 1000;
    if (unit.startsWith('m')) return num * 60 * 1000;
    if (unit.startsWith('h')) return num * 3600 * 1000;
    if (unit.startsWith('d')) return num * 86400 * 1000;
    return defaultSec * 1000;
  };

  // Moderation Handlers
  // Handle remote deletion events received from YouTube live chat stream
  const handleRemoteMessageDeleted = (msgId, authorChannelId, explicitDeletedBy = null, channelName = null, rawSnippetText = null, explicitDuration = null) => {
    if (msgId) {
      setModeration(prev => {
        const next = new Set(prev.deletedMessageIds);
        next.add(msgId);
        const nextMap = new Map(prev.deletedByMap || []);

        let actor = explicitDeletedBy ? explicitDeletedBy.replace(/^@+/, '').replace(/\.$/, '').trim() : null;
        if (!actor && rawSnippetText) {
          const tm = String(rawSnippetText).match(/(?:put\s+on\s+timeout|timed\s+out)(?:\s+for\s+[0-9]+\s*[a-zA-Z]+)?\s+by\s+@?([^\s.]+)/i) || 
                     String(rawSnippetText).match(/(?:put\s+on\s+timeout|timed\s+out)\s+by\s+@?([^\s.]+)/i) ||
                     String(rawSnippetText).match(/(?:message\s+deleted|messages\s+deleted|deleted|hidden)\s+by\s+@?([^\s.\[\r\n]+)/i);
          if (tm) actor = tm[1].replace(/^@+/, '').replace(/\.$/, '').trim();
        }

        const liveMessages = messagesRef.current || messages;
        const targetMsg = liveMessages.find(m => String(m.id) === String(msgId));
        if (targetMsg) {
          const u = (targetMsg.username || '').replace(/^@+/, '').trim().toLowerCase();
          const d = (targetMsg.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const c = (targetMsg.channelId || targetMsg.authorChannelId || targetMsg.authorExternalChannelId || '').trim().toLowerCase();

          if (!actor && prev.timeoutActorMap) {
            actor = prev.timeoutActorMap.get(u) || prev.timeoutActorMap.get(d) || prev.timeoutActorMap.get(c);
          }

          if (!actor) {
            // Find recent system moderation event explicitly targeting this message author
            const modEvent = [...liveMessages].reverse().find(m =>
              m.isSystemEvent &&
              m.eventType === 'moderation' &&
              m.eventDetails?.modUser &&
              (
                (m.eventDetails.targetUser && (
                  m.eventDetails.targetUser.toLowerCase() === u ||
                  m.eventDetails.targetUser.toLowerCase() === d ||
                  (c && m.eventDetails.targetUser.toLowerCase() === c)
                )) ||
                (m.text && (
                  (u && m.text.toLowerCase().includes(`@${u}`)) ||
                  (d && m.text.toLowerCase().includes(`@${d}`))
                ))
              )
            );
            if (modEvent) {
              actor = modEvent.eventDetails.modUser;
            }
          }

          if (!actor) {
            const modMsg = [...liveMessages].reverse().find(m =>
              m.platform === 'youtube' && 
              (
                (m.badges && (
                  m.badges.includes('moderator') || 
                  m.badges.includes('mod') || 
                  m.badges.some(b => String(b?.icon || b).toLowerCase().includes('mod'))
                )) ||
                m.isModerator || m.authorIsModerator ||
                m.eventDetails?.modUser
              ) &&
              (m.username || '').replace(/^@+/, '').trim().toLowerCase() !== u &&
              (m.displayName || '').replace(/^@+/, '').trim().toLowerCase() !== d &&
              (m.channelId || m.authorChannelId || '').trim().toLowerCase() !== c
            );
            if (modMsg) {
              actor = modMsg.eventDetails?.modUser || (modMsg.username || modMsg.displayName || '').replace(/^@+/, '').trim();
            }
          }
        }

        // Only set actor if a real moderator was identified. NEVER fallback to user?.custom_handle!
        if (actor) {
          nextMap.set(msgId, actor);
        }
        return { ...prev, deletedMessageIds: next, deletedByMap: nextMap };
      });
    } else if (authorChannelId) {
      handleDeleteUserMessages(authorChannelId, explicitDeletedBy, channelName, rawSnippetText, explicitDuration);
    }
  };
  handleRemoteMessageDeletedRef.current = handleRemoteMessageDeleted;

  const handleDeleteMessage = async (msgOrId, explicitDeletedBy = null) => {
    const msgId = typeof msgOrId === 'object' ? msgOrId.id : msgOrId;
    const msgObj = typeof msgOrId === 'object' 
      ? msgOrId 
      : messages.find(m => String(m.id) === String(msgId));

    let modActor = explicitDeletedBy || (typeof msgOrId === 'object' && msgOrId?.deletedBy ? msgOrId.deletedBy : null);
    if (!modActor) {
      const handle = getModeratorHandle(msgObj);
      if (handle) modActor = handle;
    }

    setModeration(prev => {
      const next = new Set(prev.deletedMessageIds);
      next.add(msgId);
      const nextMap = new Map(prev.deletedByMap || []);
      if (modActor) {
        nextMap.set(msgId, modActor.replace(/^@+/, '').trim());
      }
      return { ...prev, deletedMessageIds: next, deletedByMap: nextMap };
    });

    const platform = msgObj?.platform || 'youtube';
    const liveChatId = resolveLiveChatId(msgObj);
    const targetChannelId = resolveTargetChannelId(msgObj) || msgObj?.username || msgObj?.displayName || '';
    const activeVideoId = settings?.youtubeVideoId || (liveChatId && /^[a-zA-Z0-9_-]{11}$/.test(liveChatId.trim()) ? liveChatId.trim() : (msgObj?.videoId || ''));

    if (platform === 'youtube' && user) {
      console.log('[MultiChat] Executing YouTube API delete message:', msgId, 'videoId:', activeVideoId);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id, userEmail: user?.email,
              channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
              action: 'delete',
            messageId: msgId,
            videoId: activeVideoId,
            video_id: activeVideoId,
            params: msgObj?.deleteParams || msgObj?.params || '',
            deleteParams: msgObj?.deleteParams || msgObj?.params || '',
            menuParams: msgObj?.menuParams || '',
            message: msgObj?.text || msgObj?.message || '',
            liveChatId: liveChatId,
            targetChannelId: targetChannelId,
            username: msgObj?.username || msgObj?.displayName || ''
          })
        });
        const data = await res.json();
        console.log('[MultiChat] YouTube API delete result:', data);

        if (!res.ok || !data.success || data.error) {
          const failReason = data.error || 'YouTube rejected message deletion';
          const isAuthErr = res.status === 401 || data.isAuthExpired || failReason.toLowerCase().includes('expired') || failReason.toLowerCase().includes('signed in');
          setModeration(prev => {
            const rolledBackIds = new Set(prev.deletedMessageIds);
            rolledBackIds.delete(msgId);
            const rolledBackActors = new Map(prev.deletedByMap || []);
            rolledBackActors.delete(msgId);
            return { ...prev, deletedMessageIds: rolledBackIds, deletedByMap: rolledBackActors };
          });
          setMessages(prev => [
            ...prev,
            {
              id: 'sys-del-err-' + Date.now(),
              platform: msgObj?.platform || 'youtube',
              channel: msgObj?.channel || 'global',
              username: 'System',
              displayName: 'System',
              text: isAuthErr
                ? '⚠️ YouTube Session Expired: Please re-link your channel in Settings or Connect YouTube to refresh your moderation credentials.'
                : `⚠️ YouTube rejected message deletion: ${failReason}`,
              isSystemEvent: true,
              eventType: 'error',
              rawTimestamp: Date.now(),
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
            }
          ]);
        }
      } catch (err) {
        console.warn('[MultiChat] YouTube API delete error:', err);
      }
    }
  };

  const handleDeleteUserMessages = (authorChannelId, explicitDeletedBy = null, channelName = null, rawSnippetText = null, explicitDuration = null) => {
    const cleanAuthorParam = String(authorChannelId || '').replace(/^@+/, '').trim().toLowerCase();
    
    // 1. Resolve duration from explicitDuration argument or rawSnippetText
    let durationStr = explicitDuration ? normalizeDurationText(explicitDuration) : '';
    if (!durationStr && rawSnippetText) {
      const dm = String(rawSnippetText).match(/(?:for|during|timeout\s+for)\s+([0-9]+\s*[a-zA-Z]+)/i);
      if (dm) durationStr = normalizeDurationText(dm[1]);
    }

    setMessages(prevMessages => {
      const targetMsgs = prevMessages.filter(msg => {
        if (msg.platform !== 'youtube') return false;
        const cId = String(msg.channelId || msg.authorChannelId || msg.authorExternalChannelId || '').trim().toLowerCase();
        const uName = String(msg.username || '').replace(/^@+/, '').trim().toLowerCase();
        const dName = String(msg.displayName || '').replace(/^@+/, '').trim().toLowerCase();
        return (cId && cId === cleanAuthorParam) || (uName && uName === cleanAuthorParam) || (dName && dName === cleanAuthorParam);
      });
      const targetIds = targetMsgs.map(msg => msg.id);

      // Prefer handle without spaces for target user to match YouTube @handle format
      const rawTargetHandle = targetMsgs[0]?.username || targetMsgs[0]?.displayName || authorChannelId || '';
      const targetUser = rawTargetHandle.replace(/^@+/, '').trim();

      // Collect all representations for this user so lookups work regardless of channel ID or @handle
      const userIdentifiers = new Set([cleanAuthorParam, targetUser.toLowerCase()]);
      targetMsgs.forEach(m => {
        if (m.username) userIdentifiers.add(m.username.replace(/^@+/, '').trim().toLowerCase());
        if (m.displayName) userIdentifiers.add(m.displayName.replace(/^@+/, '').trim().toLowerCase());
        if (m.channelId) userIdentifiers.add(String(m.channelId).trim().toLowerCase());
        if (m.authorChannelId) userIdentifiers.add(String(m.authorChannelId).trim().toLowerCase());
        if (m.authorExternalChannelId) userIdentifiers.add(String(m.authorExternalChannelId).trim().toLowerCase());
      });

      // 2. Resolve duration from recentTimeoutsRef only if triggered locally in UI within last 15s
      if (!durationStr) {
        for (const idKey of userIdentifiers) {
          if (!idKey) continue;
          const cachedRef = recentTimeoutsRef.current.get(idKey);
          if (cachedRef && (Date.now() - (cachedRef.timestamp || 0)) < 15000) {
            durationStr = cachedRef.durationStr || formatDurationText(cachedRef.durationSeconds);
            break;
          }
        }
      }

      let actor = explicitDeletedBy ? explicitDeletedBy.replace(/^@+/, '').replace(/\.$/, '').trim() : null;

      // Extract moderator from rawSnippetText if present
      if (!actor && rawSnippetText) {
        const tm = String(rawSnippetText).match(/(?:put\s+on\s+timeout|timed\s+out)(?:\s+for\s+[0-9]+\s*[a-zA-Z]+)?\s+by\s+@?([^\s.]+)/i) || 
                   String(rawSnippetText).match(/(?:put\s+on\s+timeout|timed\s+out)\s+by\s+@?([^\s.]+)/i) ||
                   String(rawSnippetText).match(/(?:message\s+deleted|messages\s+deleted|deleted|hidden)\s+by\s+@?([^\s.\[\r\n]+)/i);
        if (tm) actor = tm[1].replace(/^@+/, '').replace(/\.$/, '').trim();
      }

      // Check timeoutActorMap in moderation state across all identifiers
      if (!actor && moderation?.timeoutActorMap) {
        const map = moderation.timeoutActorMap;
        for (const idKey of userIdentifiers) {
          const found = map instanceof Map ? map.get(idKey) : map[idKey];
          if (found) {
            actor = found;
            break;
          }
        }
      }

      // Check recent timeouts recorded in memory
      if (!actor) {
        for (const idKey of userIdentifiers) {
          if (!idKey) continue;
          const cachedRef = recentTimeoutsRef.current.get(idKey);
          if (cachedRef?.modHandle && (Date.now() - (cachedRef.timestamp || 0)) < 120000) {
            actor = cachedRef.modHandle.replace(/^@+/, '').trim();
            break;
          }
        }
      }

      // Check system events in messages specifically targeting this user
      if (!actor) {
        const modEvent = [...prevMessages].reverse().find(m => 
          m.isSystemEvent && 
          m.eventType === 'moderation' && 
          m.eventDetails?.modUser &&
          (
            (m.eventDetails.targetUser && userIdentifiers.has(m.eventDetails.targetUser.toLowerCase())) ||
            (m.eventDetails.targetChannelId && userIdentifiers.has(m.eventDetails.targetChannelId.toLowerCase())) ||
            (m.text && Array.from(userIdentifiers).some(u => u && (m.text.toLowerCase().includes(`@${u}`) || m.text.toLowerCase().includes(u))))
          )
        );
        if (modEvent) {
          actor = modEvent.eventDetails.modUser;
        }
      }

      // Check if any target message already has a known actor in deletedByMap
      if (!actor && moderation?.deletedByMap) {
        const dMap = moderation.deletedByMap;
        for (const mId of targetIds) {
          const knownActor = dMap instanceof Map ? dMap.get(mId) : dMap[mId];
          if (knownActor && knownActor !== user?.custom_handle) {
            actor = knownActor;
            break;
          }
        }
      }

      // Check recent messages for active moderator in chat (excluding the timed-out user)
      if (!actor) {
        const modMsg = [...prevMessages].reverse().find(m => 
          m.platform === 'youtube' && 
          (
            (m.badges && (
              m.badges.includes('moderator') || 
              m.badges.includes('mod') || 
              m.badges.some(b => String(b?.icon || b).toLowerCase().includes('mod'))
            )) ||
            m.isModerator || m.authorIsModerator ||
            m.eventDetails?.modUser
          ) &&
          !userIdentifiers.has((m.username || '').replace(/^@+/, '').trim().toLowerCase()) &&
          !userIdentifiers.has((m.displayName || '').replace(/^@+/, '').trim().toLowerCase()) &&
          !userIdentifiers.has((m.channelId || m.authorChannelId || '').trim().toLowerCase())
        );
        if (modMsg) {
          actor = modMsg.eventDetails?.modUser || (modMsg.username || modMsg.displayName || '').replace(/^@+/, '').trim();
        }
      }

      // Check active channels for configured moderator if matching explicitly
      if (!actor) {
        const modCh = activeChannels.find(ch => ch.enabled && (ch.role === 'moderator' || ch.isModerator) && ch.name && !userIdentifiers.has(ch.name.toLowerCase()));
        if (modCh?.name && modCh.name !== user?.custom_handle) {
          actor = modCh.name.replace(/^@+/, '').trim();
        }
      }

      const durationMs = durationStr ? getDurationMs(durationStr, 10) : 10000;
      const expiryTime = Date.now() + durationMs;
      const cleanMod = actor;

      setModeration(prev => {
        const next = new Set(prev.deletedMessageIds);
        const nextMap = new Map(prev.deletedByMap || []);
        targetIds.forEach(id => {
          next.add(id);
          if (cleanMod) {
            nextMap.set(id, cleanMod);
          }
        });
        const nextTimed = new Map(prev.timedOutUsers || []);
        userIdentifiers.forEach(idKey => {
          if (idKey) nextTimed.set(idKey, expiryTime);
        });

        const nextTimeoutActors = new Map(prev.timeoutActorMap || []);
        if (cleanMod) {
          userIdentifiers.forEach(idKey => {
            if (idKey) nextTimeoutActors.set(idKey, cleanMod);
          });
        }

        const nextTimeoutDurations = new Map(prev.timeoutDurationMap || []);
        if (durationStr) {
          userIdentifiers.forEach(idKey => {
            if (idKey) nextTimeoutDurations.set(idKey, durationStr);
          });
        }

        return { 
          ...prev, 
          deletedMessageIds: next, 
          deletedByMap: nextMap, 
          timedOutUsers: nextTimed,
          timeoutActorMap: nextTimeoutActors,
          timeoutDurationMap: nextTimeoutDurations
        };
      });

      // Inject a visible system notification when a timeout / mod action is detected,
      // deduplicated so we never show double notifications for the same event
      const channel = targetMsgs[0]?.channel || (channelName ? channelName.toLowerCase() : 'global');
      const platform = 'youtube';

      const timeoutText = durationStr
        ? (cleanMod 
            ? `@${targetUser} was timed out by @${cleanMod} for ${durationStr}.`
            : `@${targetUser} was timed out for ${durationStr}.`)
        : (cleanMod 
            ? `@${targetUser} was timed out by @${cleanMod}.`
            : `@${targetUser} was timed out.`);

      const alreadyExists = prevMessages.some(m => 
        m.isSystemEvent && 
        m.eventType === 'moderation' && 
        (Date.now() - (m.rawTimestamp || 0)) < 15000 &&
        (
          (m.eventDetails?.targetUser && userIdentifiers.has(m.eventDetails.targetUser.toLowerCase())) ||
          (m.eventDetails?.targetChannelId && userIdentifiers.has(m.eventDetails.targetChannelId.toLowerCase())) ||
          (m.text && Array.from(userIdentifiers).some(u => u && (m.text.toLowerCase().includes(`@${u}`) || m.text.toLowerCase().includes(u))))
        )
      );

      if (!alreadyExists && targetUser) {
        const sysMsgId = 'sys-mod-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

        // If targetUser fell back to a raw YouTube Channel ID (e.g. UCjerlCIbLPQwSnYlClkjDXg),
        // resolve the real handle/name asynchronously and update the timeout message in-place
        if (/^UC[a-zA-Z0-9_-]{22}$/i.test(targetUser) && youtubeClientRef.current?.resolveChannelName) {
          const rawChannelId = targetUser;
          youtubeClientRef.current.resolveChannelName(rawChannelId).then(resolvedName => {
            if (!resolvedName || resolvedName.toLowerCase().includes('404') || resolvedName.toLowerCase().includes('not found') || resolvedName.toLowerCase() === 'youtube') return;
            const cleanResolved = resolvedName.replace(/^@+/, '').trim();
            if (!cleanResolved) return;
            const updatedText = durationStr
              ? (cleanMod
                  ? `@${cleanResolved} was timed out by @${cleanMod} for ${durationStr}.`
                  : `@${cleanResolved} was timed out for ${durationStr}.`)
              : (cleanMod
                  ? `@${cleanResolved} was timed out by @${cleanMod}.`
                  : `@${cleanResolved} was timed out.`);
            setMessages(curr => curr.map(m =>
              m.id === sysMsgId
                ? { ...m, text: updatedText, eventDetails: { ...(m.eventDetails || {}), targetUser: cleanResolved } }
                : m
            ));
          }).catch(() => {});
        }

        return [
          ...prevMessages,
          {
            id: sysMsgId,
            platform,
            channel,
            username: 'System',
            displayName: 'System',
            text: timeoutText,
            isSystemEvent: true,
            eventType: 'moderation',
            eventDetails: {
              targetUser,
              targetChannelId: cleanAuthorParam,
              modUser: cleanMod,
              duration: durationStr || undefined,
              durationSeconds: durationStr ? Math.round(durationMs / 1000) : undefined,
              action: 'timeout'
            },
            rawTimestamp: Date.now(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
          }
        ];
      }

      return prevMessages;
    });
  };

  const handleTimeoutUser = async (msgOrUser, durationSeconds = 300) => {
    const isObj = typeof msgOrUser === 'object' && msgOrUser !== null;
    const rawUsername = isObj ? (msgOrUser.username || msgOrUser.displayName) : msgOrUser;
    const cleanUser = (rawUsername || '').replace(/^@+/, '').trim();
    const cleanUserLower = cleanUser.toLowerCase();

    const msgObj = (isObj && (msgOrUser.timeoutParams || msgOrUser.menuParams || msgOrUser.params))
      ? msgOrUser 
      : ([...messages].reverse().find(m => {
          const u1 = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
          const u2 = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const u3 = (m.author || '').replace(/^@+/, '').trim().toLowerCase();
          const u4 = (m.channelId || m.authorChannelId || m.authorExternalChannelId || '').replace(/^@+/, '').trim().toLowerCase();
          return u1 === cleanUserLower || u2 === cleanUserLower || u3 === cleanUserLower || (u4 && u4 === cleanUserLower);
        }) || (isObj ? msgOrUser : null));

    const targetUsernames = new Set([cleanUserLower]);
    if (msgObj?.username) targetUsernames.add(msgObj.username.replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.displayName) targetUsernames.add(msgObj.displayName.replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.channelId) targetUsernames.add(String(msgObj.channelId).trim().toLowerCase());
    if (msgObj?.authorChannelId) targetUsernames.add(String(msgObj.authorChannelId).trim().toLowerCase());
    if (msgObj?.userId) targetUsernames.add(String(msgObj.userId).trim().toLowerCase());

    const expiryTime = Date.now() + durationSeconds * 1000;
    const modHandle = getModeratorHandle(msgObj);
    const durationStr = formatDurationText(durationSeconds);

    // Save in recentTimeoutsRef so handleDeleteUserMessages can match it immediately
    targetUsernames.forEach(name => {
      if (name) {
        recentTimeoutsRef.current.set(name, {
          durationStr,
          durationSeconds,
          modHandle,
          timestamp: Date.now()
        });
      }
    });

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('prochat_recent_timeouts') || '{}');
        targetUsernames.forEach(name => {
          if (name) {
            stored[name] = { durationStr, durationSeconds, modHandle, timestamp: Date.now() };
          }
        });
        localStorage.setItem('prochat_recent_timeouts', JSON.stringify(stored));
      } catch (e) {}
    }

    setModeration(prev => {
      const nextTimedOut = (prev.timedOutUsers instanceof Map) 
        ? new Map(prev.timedOutUsers) 
        : new Map();
      targetUsernames.forEach(name => {
        if (name) nextTimedOut.set(name, expiryTime);
      });

      const nextDeletedIds = new Set(prev.deletedMessageIds);
      const nextDeletedByMap = new Map(prev.deletedByMap || []);
      if (modHandle) {
        messages.forEach(m => {
          const u = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
          const d = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const c = (m.channelId || m.authorChannelId || '').trim().toLowerCase();
          if (targetUsernames.has(u) || targetUsernames.has(d) || (c && targetUsernames.has(c))) {
            nextDeletedIds.add(m.id);
            nextDeletedByMap.set(m.id, modHandle.replace(/^@+/, '').trim());
          }
        });
      }

      const nextTimeoutActors = new Map(prev.timeoutActorMap || []);
      if (modHandle) {
        targetUsernames.forEach(name => {
          if (name) nextTimeoutActors.set(name, modHandle.replace(/^@+/, '').trim());
        });
      }

      const nextTimeoutDurations = new Map(prev.timeoutDurationMap || []);
      targetUsernames.forEach(name => {
        if (name) nextTimeoutDurations.set(name, durationStr);
      });

      return { 
        ...prev, 
        timedOutUsers: nextTimedOut, 
        deletedMessageIds: nextDeletedIds, 
        deletedByMap: nextDeletedByMap,
        timeoutActorMap: nextTimeoutActors,
        timeoutDurationMap: nextTimeoutDurations
      };
    });
    setSelectedChatter(null);

    setMessages(prev => [
      ...prev,
      {
        id: 'sys-timeout-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        platform: msgObj?.platform || 'youtube',
        channel: msgObj?.channel || 'global',
        username: 'System',
        displayName: 'System',
        text: `@${cleanUser} was timed out by @${modHandle} for ${durationStr}.`,
        isSystemEvent: true,
        eventType: 'moderation',
        eventDetails: {
          targetUser: cleanUser,
          targetChannelId: msgObj?.channelId || msgObj?.authorChannelId,
          modUser: modHandle,
          duration: durationStr,
          durationSeconds: durationSeconds,
          action: 'timeout'
        },
        rawTimestamp: Date.now(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      }
    ]);

    const targetChannelId = resolveTargetChannelId(msgObj) || cleanUser;
    const liveChatId = resolveLiveChatId(msgObj);
    const targetEmail = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('prochat_user_email') : null);
    const activeVideoId = settings?.youtubeVideoId || (liveChatId && /^[a-zA-Z0-9_-]{11}$/.test(liveChatId.trim()) ? liveChatId.trim() : (msgObj?.videoId || ''));

    const msgPlatform = (msgObj?.platform || 'youtube').toLowerCase();
    if (msgPlatform !== 'youtube') {
      return;
    }

    console.log('[MultiChat] Executing YouTube API timeout user:', cleanUser, 'videoId:', activeVideoId, 'durationSeconds:', durationSeconds);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id, userEmail: user?.email || targetEmail,
            channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
            action: 'timeout',
          videoId: activeVideoId,
          video_id: activeVideoId,
          targetChannelId: targetChannelId,
          durationSeconds: durationSeconds,
          liveChatId: liveChatId,
          messageId: msgObj?.id,
          params: msgObj?.timeoutParams || msgObj?.params || '',
          timeoutParams: msgObj?.timeoutParams || msgObj?.params || '',
          menuParams: msgObj?.menuParams || ''
        })
      });
      const data = await res.json();
      console.log('[MultiChat] YouTube API timeout result:', data);

      if (!res.ok || !data.success || data.error || (data.note && data.note.includes('dashboard'))) {
        const failReason = data.error || data.note || 'YouTube rejected timeout';
        const isAuthErr = res.status === 401 || data.isAuthExpired || failReason.toLowerCase().includes('expired') || failReason.toLowerCase().includes('signed in');
        console.warn('[MultiChat] YouTube timeout was rejected by YouTube API:', failReason);
        setModeration(prev => {
          const rolledBack = new Map(prev.timedOutUsers || []);
          const nextActors = new Map(prev.timeoutActorMap || []);
          const nextDurations = new Map(prev.timeoutDurationMap || []);
          targetUsernames.forEach(name => {
            if (name) {
              rolledBack.delete(name);
              nextActors.delete(name);
              nextDurations.delete(name);
            }
          });
          return { ...prev, timedOutUsers: rolledBack, timeoutActorMap: nextActors, timeoutDurationMap: nextDurations };
        });
        setMessages(prev => [
          ...prev,
          {
            id: 'sys-timeout-err-' + Date.now(),
            platform: msgObj?.platform || 'youtube',
            channel: msgObj?.channel || 'global',
            username: 'System',
            displayName: 'System',
            text: isAuthErr
              ? '⚠️ YouTube Session Expired: Please re-link your channel in Settings or Connect YouTube to refresh your moderation credentials.'
              : `⚠️ YouTube rejected timeout for @${cleanUser}: ${failReason}`,
            isSystemEvent: true,
            eventType: 'moderation',
            rawTimestamp: Date.now(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
          }
        ]);
      }
    } catch (err) {
      console.warn('[MultiChat] YouTube API timeout error:', err);
    }
  };

  const handleBanUser = async (msgOrUser) => {
    const isObj = typeof msgOrUser === 'object' && msgOrUser !== null;
    const username = isObj ? (msgOrUser.displayName || msgOrUser.username || msgOrUser.author) : msgOrUser;
    const cleanUser = (username || '').replace(/^@+/, '').trim();
    const cleanUserLower = cleanUser.toLowerCase();

    const msgObj = (isObj && (msgOrUser.banParams || msgOrUser.menuParams || msgOrUser.params))
      ? msgOrUser 
      : ([...messages].reverse().find(m => {
          const u1 = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
          const u2 = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const u3 = (m.author || '').replace(/^@+/, '').trim().toLowerCase();
          const u4 = (m.channelId || m.authorChannelId || m.authorExternalChannelId || '').replace(/^@+/, '').trim().toLowerCase();
          return u1 === cleanUserLower || u2 === cleanUserLower || u3 === cleanUserLower || (u4 && u4 === cleanUserLower);
        }) || (isObj ? msgOrUser : null));

    const targetUsernames = new Set([cleanUserLower]);
    if (msgObj?.username) targetUsernames.add(msgObj.username.replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.displayName) targetUsernames.add(msgObj.displayName.replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.channelId) targetUsernames.add(msgObj.channelId);
    if (msgObj?.userId) targetUsernames.add(msgObj.userId);

    const modHandle = getModeratorHandle(msgObj);

    setModeration(prev => {
      const nextBanned = (prev.bannedUsers instanceof Set) ? new Set(prev.bannedUsers) : new Set();
      targetUsernames.forEach(name => {
        if (name) nextBanned.add(name);
      });

      const nextDeletedIds = new Set(prev.deletedMessageIds);
      const nextDeletedByMap = new Map(prev.deletedByMap || []);
      if (modHandle) {
        messages.forEach(m => {
          const u = (m.username || '').replace(/^@+/, '').trim().toLowerCase();
          const d = (m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
          const c = m.channelId || m.authorChannelId;
          if (targetUsernames.has(u) || targetUsernames.has(d) || (c && targetUsernames.has(c))) {
            nextDeletedIds.add(m.id);
            nextDeletedByMap.set(m.id, modHandle.replace(/^@+/, '').trim());
          }
        });
      }

      return { ...prev, bannedUsers: nextBanned, deletedMessageIds: nextDeletedIds, deletedByMap: nextDeletedByMap };
    });
    setSelectedChatter(null);

    setMessages(prev => [
      ...prev,
      {
        id: 'sys-ban-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        platform: msgObj?.platform || 'youtube',
        channel: msgObj?.channel || 'global',
        username: 'System',
        displayName: 'System',
        text: `@${cleanUser} was banned/hidden by @${modHandle}.`,
        isSystemEvent: true,
        eventType: 'moderation',
        rawTimestamp: Date.now(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      }
    ]);

    const targetChannelId = resolveTargetChannelId(msgObj) || cleanUser;
    const liveChatId = resolveLiveChatId(msgObj);
    const targetEmail = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('prochat_user_email') : null);
    const activeVideoId = settings?.youtubeVideoId || (liveChatId && /^[a-zA-Z0-9_-]{11}$/.test(liveChatId.trim()) ? liveChatId.trim() : (msgObj?.videoId || ''));

    const banPlatform = (msgObj?.platform || 'youtube').toLowerCase();
    let banApiRejected = false;
    if (banPlatform === 'youtube') {
      console.log('[MultiChat] Executing YouTube API ban user:', cleanUser, 'videoId:', activeVideoId);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id, userEmail: user?.email || targetEmail,
              channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
              action: 'ban',
            videoId: activeVideoId,
            video_id: activeVideoId,
            targetChannelId: targetChannelId,
            liveChatId: liveChatId,
            messageId: msgObj?.id,
            params: msgObj?.banParams || msgObj?.params || '',
            banParams: msgObj?.banParams || msgObj?.params || '',
            menuParams: msgObj?.menuParams || ''
          })
        });
        const data = await res.json();
        console.log('[MultiChat] YouTube API ban result:', data);

        if (!res.ok || !data.success || data.error) {
          banApiRejected = true;
          const failReason = data.error || 'YouTube rejected ban/hide';
          const isAuthErr = res.status === 401 || data.isAuthExpired || failReason.toLowerCase().includes('expired') || failReason.toLowerCase().includes('signed in');
          console.warn('[MultiChat] YouTube ban was rejected by YouTube API:', failReason);
          setModeration(prev => {
            const rolledBack = new Set(prev.bannedUsers || []);
            targetUsernames.forEach(name => { if (name) rolledBack.delete(name); });
            return { ...prev, bannedUsers: rolledBack };
          });
          setMessages(prev => [
            ...prev,
            {
              id: 'sys-ban-err-' + Date.now(),
              platform: msgObj?.platform || 'youtube',
              channel: msgObj?.channel || 'global',
              username: 'System',
              displayName: 'System',
              text: isAuthErr
                ? '⚠️ YouTube Session Expired: Please re-link your channel in Settings or Connect YouTube to refresh your moderation credentials.'
                : `⚠️ YouTube rejected hide/ban for @${cleanUser}: ${failReason}`,
              isSystemEvent: true,
              eventType: 'moderation',
              rawTimestamp: Date.now(),
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
            }
          ]);
        }
      } catch (err) {
        banApiRejected = true;
        console.warn('[MultiChat] YouTube API ban error:', err);
      }
    }

    if (banApiRejected) {
      return;
    }

    const keysToBan = new Set();
    if (cleanUser) keysToBan.add(String(cleanUser).toLowerCase());
    if (msgObj?.username) keysToBan.add(String(msgObj.username).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.displayName) keysToBan.add(String(msgObj.displayName).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.author) keysToBan.add(String(msgObj.author).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.channelId) keysToBan.add(String(msgObj.channelId).toLowerCase());
    if (msgObj?.authorChannelId) keysToBan.add(String(msgObj.authorChannelId).toLowerCase());
    if (msgObj?.userId) keysToBan.add(String(msgObj.userId).toLowerCase());

    setModeration(prev => {
      const nextBanned = new Set(prev.bannedUsers);
      keysToBan.forEach(k => nextBanned.add(k));

      const nextDeleted = new Set(prev.deletedMessageIds);
      messages.forEach(m => {
        const u1 = String(m.username || '').replace(/^@+/, '').trim().toLowerCase();
        const u2 = String(m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
        const u3 = String(m.author || '').replace(/^@+/, '').trim().toLowerCase();
        const cId = String(m.channelId || m.authorChannelId || m.userId || '').toLowerCase();
        if (keysToBan.has(u1) || keysToBan.has(u2) || keysToBan.has(u3) || keysToBan.has(cId)) {
          nextDeleted.add(m.id);
        }
      });

      return { ...prev, bannedUsers: nextBanned, deletedMessageIds: nextDeleted };
    });
    setBlockedUsers(prev => {
      const next = new Set(prev);
      keysToBan.forEach(k => next.add(k));
      return next;
    });
    setSelectedChatter(null);
  };

  const handleUnbanUser = async (msgOrUser) => {
    const username = typeof msgOrUser === 'object' ? (msgOrUser.displayName || msgOrUser.username || msgOrUser.author) : msgOrUser;
    const cleanUser = String(username || '').replace(/^@+/, '').trim();
    const msgObj = typeof msgOrUser === 'object' ? msgOrUser : messages.find(m => {
      const u1 = String(m.username || '').replace(/^@+/, '').trim().toLowerCase();
      const u2 = String(m.displayName || '').replace(/^@+/, '').trim().toLowerCase();
      return u1 === cleanUser.toLowerCase() || u2 === cleanUser.toLowerCase();
    });
    const modHandle = getModeratorHandle(msgObj);

    const keysToUnban = new Set();
    if (cleanUser) keysToUnban.add(String(cleanUser).toLowerCase());
    if (msgObj?.username) keysToUnban.add(String(msgObj.username).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.displayName) keysToUnban.add(String(msgObj.displayName).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.author) keysToUnban.add(String(msgObj.author).replace(/^@+/, '').trim().toLowerCase());
    if (msgObj?.channelId) keysToUnban.add(String(msgObj.channelId).toLowerCase());
    if (msgObj?.authorChannelId) keysToUnban.add(String(msgObj.authorChannelId).toLowerCase());
    if (msgObj?.userId) keysToUnban.add(String(msgObj.userId).toLowerCase());

    setModeration(prev => {
      const nextBanned = new Set(prev.bannedUsers);
      keysToUnban.forEach(k => nextBanned.delete(k));
      return { ...prev, bannedUsers: nextBanned };
    });
    setBlockedUsers(prev => {
      const next = new Set(prev);
      keysToUnban.forEach(k => next.delete(k));
      return next;
    });
    setSelectedChatter(null);

    setMessages(prev => [
      ...prev,
      {
        id: 'sys-unban-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        platform: msgObj?.platform || 'youtube',
        channel: msgObj?.channel || 'global',
        username: 'System',
        displayName: 'System',
        text: `@${cleanUser} was unhidden on channel by @${modHandle}.`,
        isSystemEvent: true,
        eventType: 'moderation',
        rawTimestamp: Date.now(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
      }
    ]);

    const platform = msgObj?.platform || 'youtube';
    if (platform === 'youtube' && user) {
      const liveChatId = resolveLiveChatId(msgObj);
      const targetChannelId = resolveTargetChannelId(msgObj) || cleanUser;
      console.log('[MultiChat] Executing YouTube API unban user:', cleanUser, 'targetChannelId:', targetChannelId);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id, userEmail: user?.email,
              channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
              action: 'unban',
            targetChannelId: targetChannelId,
            username: cleanUser,
            displayName: msgObj?.displayName || cleanUser,
            liveChatId: liveChatId
          })
        });
        const data = await res.json();
        console.log('[MultiChat] YouTube API unban result:', data);
      } catch (err) {
        console.warn('[MultiChat] YouTube API unban error:', err);
      }
    }
  };

  const handleToggleModerator = async (msg) => {
    if (!msg || (msg.platform && msg.platform !== 'youtube')) return;
    const liveChatId = resolveLiveChatId(msg);
    const cleanUser = (msg.displayName || msg.username || msg.author || '').replace(/^@+/, '').trim();
    const targetChannelId = resolveTargetChannelId(msg) || cleanUser;
    const isMod = msg.badges && msg.badges.includes('moderator');
    const action = isMod ? 'remove_moderator' : 'add_moderator';
    const targetEmail = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('prochat_user_email') : null);
    const activeVideoId = settings?.youtubeVideoId || (liveChatId && /^[a-zA-Z0-9_-]{11}$/.test(liveChatId.trim()) ? liveChatId.trim() : (msg?.videoId || ''));

    console.log('[MultiChat] Executing YouTube API toggle moderator:', action, 'cleanUser:', cleanUser, 'targetChannelId:', targetChannelId);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/youtube/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id, userEmail: user?.email || targetEmail,
            channelId: user?.ytCustomHandle || user?.ytChannelId || user?.username,
            action: action,
          videoId: activeVideoId,
          video_id: activeVideoId,
          targetChannelId: targetChannelId,
          username: cleanUser,
          displayName: cleanUser,
          modId: msg.modId || targetChannelId,
          liveChatId: liveChatId,
          messageId: msg?.id,
          params: msg?.menuParams || msg?.params || '',
          menuParams: msg?.menuParams || ''
        })
      });
      const data = await res.json();
      console.log('[MultiChat] YouTube API toggle moderator result:', data);

      if (res.ok && data.success && !data.error && !data.note?.includes('locally')) {
        setMessages(prev => prev.map(m => {
          const mUser = (m.displayName || m.username || m.author || '').replace(/^@+/, '').trim();
          if (mUser.toLowerCase() === cleanUser.toLowerCase() || (targetChannelId && m.channelId === targetChannelId)) {
            const currentBadges = m.badges || [];
            const newBadges = isMod ? currentBadges.filter(b => b !== 'moderator') : [...new Set([...currentBadges, 'moderator'])];
            return { ...m, badges: newBadges };
          }
          return m;
        }));

        setMessages(prev => [
          ...prev,
          {
            id: 'sys-mod-ok-' + Date.now(),
            platform: 'youtube',
            channel: msg.channel || 'global',
            username: 'System',
            displayName: 'System',
            text: isMod ? `@${cleanUser} is no longer a moderator on YouTube.` : `@${cleanUser} was granted moderator status on YouTube!`,
            isSystemEvent: true,
            eventType: 'moderation',
            rawTimestamp: Date.now(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
          }
        ]);
      } else {
        const failReason = data.error || data.warning || 'Failed to update moderator status on YouTube.';
        const isAuthErr = res.status === 401 || data.isAuthExpired || failReason.toLowerCase().includes('expired') || failReason.toLowerCase().includes('signed in');
        setMessages(prev => [
          ...prev,
          {
            id: 'sys-mod-err-' + Date.now(),
            platform: 'youtube',
            channel: msg.channel || 'global',
            username: 'System',
            displayName: 'System',
            text: isAuthErr
              ? '⚠️ YouTube Session Expired: Please re-link your channel in Settings or Connect YouTube to refresh your moderation credentials.'
              : `⚠️ YouTube API Moderator Notice for @${cleanUser}: ${failReason}`,
            isSystemEvent: true,
            eventType: 'error',
            rawTimestamp: Date.now(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
          }
        ]);
      }
    } catch (err) {
      console.warn('[MultiChat] YouTube API moderator toggle error:', err);
    }
  };

  // Memoized: only recomputes when the messages array changes, not on every render
  const uniqueChatters = useMemo(() => {
    const chattersMap = new Map();
    messages.forEach(msg => {
      if (!msg.username) return;
      if (msg.isSystemEvent && msg.eventType !== 'donation' && msg.eventType !== 'subscription' && msg.eventType !== 'gift' && !msg.isGift) return;
      const lower = msg.username.toLowerCase();
      if (!chattersMap.has(lower)) {
        chattersMap.set(lower, {
          username: msg.username,
          displayName: msg.displayName || msg.username,
          platform: msg.platform,
          channel: msg.channel,
          channelId: msg.channelId || msg.authorChannelId,
          authorChannelId: msg.authorChannelId,
          isShorts: msg.isShorts,
          avatar: msg.avatar,
          badges: msg.badges ? [...msg.badges] : [],
          badgeImages: msg.badgeImages || {},
          badgeVersions: msg.badgeVersions || {},
          color: msg.color,
          youtubeRank: msg.youtubeRank,
          monthsSubscribed: msg.monthsSubscribed,
          giftedSubsCount: msg.giftedSubsCount
        });
      } else {
        const existing = chattersMap.get(lower);
        if (msg.youtubeRank && !existing.youtubeRank) existing.youtubeRank = msg.youtubeRank;
        if (msg.badges && msg.badges.length > 0) {
          existing.badges = Array.from(new Set([...existing.badges, ...msg.badges]));
        }
        if (msg.avatar && (!existing.avatar || existing.avatar.includes('default'))) {
          existing.avatar = msg.avatar;
        }
      }
    });
    return Array.from(chattersMap.values());
  }, [messages]);

  const youtubeTop3Ranks = useMemo(() => calculateYoutubeTop3Ranks(messages), [messages]);
  const youtubeTop3RanksRef = useRef(youtubeTop3Ranks);
  youtubeTop3RanksRef.current = youtubeTop3Ranks;

  // windowEnd = null  →  live mode: always show the last 200 messages (newest at bottom)
  // windowEnd = N      →  history mode: show messages[N-200 .. N], frozen while user reads
  const [windowEnd, setWindowEnd] = useState(null);

  useEffect(() => {
    setWindowEnd(null);
  }, [activeTab]);

  // Offset windowEnd when messages array shifts from the front to prevent scroll jumps
  const prevMessagesRef = useRef([]);
  useEffect(() => {
    const oldMessages = prevMessagesRef.current;
    prevMessagesRef.current = messages;

    if (windowEnd !== null && oldMessages.length > 0 && messages.length > 0) {
      const newFirstId = messages[0]?.id;
      const oldIndex = oldMessages.findIndex(m => m.id === newFirstId);
      if (oldIndex > 0) {
        setWindowEnd(prev => {
          if (prev === null) return null;
          return Math.max(200, prev - oldIndex);
        });
      } else if (oldIndex === -1) {
        setWindowEnd(prev => {
          if (prev === null) return null;
          return Math.min(prev, messages.length);
        });
      }
    }
  }, [messages, windowEnd]);

  // Stable ref so handleLoadMore can read messages.length without being in its dep array
  const messagesLengthRef = useRef(messages.length);
  messagesLengthRef.current = messages.length;

  // Slide the window 200 messages further back into history.
  // First call freezes the window at the current live end; subsequent calls keep sliding.
  const handleLoadMore = useCallback(() => {
    setWindowEnd(prev => {
      const currentEnd = prev !== null ? prev : messagesLengthRef.current;
      return Math.max(200, currentEnd - 200); // never go before the 200th message
    });
  }, []);

  // Return to live mode — window snaps back to the latest 200 messages
  const handleResetDisplay = useCallback(() => {
    setWindowEnd(null);
  }, []);

  // Freeze the window at the current end when scrolling up manually
  const handleScrollUp = useCallback(() => {
    setWindowEnd(prev => {
      if (prev !== null) return prev;
      return messagesLengthRef.current;
    });
  }, []);

  const recentMessages = useMemo(() => {
    if (activeTab === 'events') {
      return messages.filter(m => m.isSystemEvent || m.eventType === 'gift' || m.isGift || Boolean(m.giftDetails));
    }
    if (activeTab === 'mentions') {
      const mentions = messages.filter(m => checkIsMentioned(m.text, user, activeChannels));
      if (mentions.length <= 200) return mentions;
      return mentions.slice(-200);
    }

    if (windowEnd === null) {
      if (messages.length <= 200) return messages;
      return messages.slice(-200); // live: always newest 200
    }
    const end = Math.min(windowEnd, messages.length);
    const start = Math.max(0, end - 200);
    return messages.slice(start, end);            // history: frozen 200-message window
  }, [messages, windowEnd, activeTab, user, activeChannels]);

  // True when the visible window doesn't start at the very beginning of history
  const hasMore = windowEnd !== null ? windowEnd > 200 : messages.length > 200;

  const [viewerDisplayMode, setViewerDisplayMode] = useState('individual'); // 'individual' | 'combined' | 'hidden'
  const [uptimeDisplayMode, setUptimeDisplayMode] = useState('individual'); // 'individual' | 'combined' | 'hidden'
  const [likesDisplayMode, setLikesDisplayMode] = useState('individual'); // 'individual' | 'combined' | 'hidden'
  const [superchatDisplayMode, setSuperchatDisplayMode] = useState('amount'); // 'amount' | 'hidden'
  const [membershipDisplayMode, setMembershipDisplayMode] = useState('count'); // 'count' | 'hidden'
  const [jewelsDisplayMode, setJewelsDisplayMode] = useState('count'); // 'count' | 'hidden'
  const [participantFilter, setParticipantFilter] = useState('all');

  // Memoized counts — only recalculate when uniqueChatters changes
  const { youtubeCount, kickCount, twitchCount, totalCount } = useMemo(() => ({
    youtubeCount: uniqueChatters.filter(c => c.platform === 'youtube').length,
    kickCount:    uniqueChatters.filter(c => c.platform === 'kick').length,
    twitchCount:  uniqueChatters.filter(c => c.platform === 'twitch').length,
    totalCount:   uniqueChatters.length,
  }), [uniqueChatters]);

  const filteredChatters = useMemo(() =>
    uniqueChatters.filter(c => participantFilter === 'all' || c.platform === participantFilter),
  [uniqueChatters, participantFilter]);

  const isChannelLive = useCallback((ch) => {
    const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
    const rawClean = ch.name.toLowerCase().replace('@', '').trim();
    const lowerName = ch.name.toLowerCase();
    const status = platformStatuses[`${ch.platform}_${cleanName}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[`${ch.platform}_${lowerName}`] || platformStatuses[ch.platform];
    const realCount = streamViewers[`${ch.platform}_${cleanName}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${cleanName}`] ?? streamViewers[`${ch.platform}_${ch.name}`] ?? streamViewers[`${ch.platform}_${lowerName}`] ?? 0;
    const realLikes = streamLikes[`${ch.platform}_${cleanName}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${cleanName}`] ?? streamLikes[`${ch.platform}_${ch.name}`] ?? streamLikes[`${ch.platform}_${lowerName}`] ?? 0;
    const startTime = streamStartTimes[`${ch.platform}_${cleanName}`] ?? streamStartTimes[`${ch.platform}_${rawClean}`] ?? streamStartTimes[`${ch.platform}_@${cleanName}`] ?? streamStartTimes[`${ch.platform}_@${rawClean}`] ?? streamStartTimes[`${ch.platform}_${ch.name}`] ?? streamStartTimes[`${ch.platform}_${lowerName}`];
    const isConnected = status === 'connected' || status === 'live';
    return isConnected || realCount > 0 || realLikes > 0 || !!startTime;
  }, [platformStatuses, streamViewers, streamLikes, streamStartTimes]);

  const enabledChannels = useMemo(() => activeChannels.filter(ch => ch.enabled), [activeChannels]);
  const liveChannels = useMemo(() => enabledChannels.filter(ch => isChannelLive(ch)), [enabledChannels, isChannelLive]);
  const hasAnyLive = liveChannels.length > 0;

  const { viewersByPlatform: activeViewersByPlatform, likesByPlatform: activeLikesByPlatform } = useMemo(() => {
    const viewersByPlatform = {};
    const likesByPlatform = {};

    const targetChannelsForMetrics = hasAnyLive ? liveChannels : enabledChannels;

    targetChannelsForMetrics.forEach(ch => {
      const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
      const rawClean = ch.name.toLowerCase().replace('@', '').trim();
      const lowerName = ch.name.toLowerCase();
      const status = platformStatuses[`${ch.platform}_${cleanName}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[`${ch.platform}_${lowerName}`] || platformStatuses[ch.platform];
      const isShorts = isYoutubeShortsChannel(youtubeShortsChannels, ch);
      const displayPlatform = isShorts ? 'youtube_shorts' : ch.platform;

      // 1. Calculate watchers count for this channel
      const realCount = streamViewers[`${ch.platform}_${cleanName}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${cleanName}`] ?? streamViewers[`${ch.platform}_${ch.name}`] ?? streamViewers[`${ch.platform}_${lowerName}`] ?? 0;
      const isChannelConnected = status === 'connected' || status === 'live' || realCount > 0;
      
      let count = isChannelConnected ? realCount : (realCount > 0 ? realCount : 0);
      if (!viewersByPlatform[displayPlatform]) {
        viewersByPlatform[displayPlatform] = 0;
      }
      viewersByPlatform[displayPlatform] += count;

      // 2. Calculate likes count for this channel (YouTube only)
      if (ch.platform === 'youtube') {
        const realLikes = streamLikes[`${ch.platform}_${cleanName}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${cleanName}`] ?? streamLikes[`${ch.platform}_${ch.name}`] ?? streamLikes[`${ch.platform}_${lowerName}`] ?? 0;
        let lCount = isChannelConnected ? realLikes : (realLikes > 0 ? realLikes : 0);
        if (!likesByPlatform[displayPlatform]) {
          likesByPlatform[displayPlatform] = 0;
        }
        likesByPlatform[displayPlatform] += lCount;
      }
    });

    return { viewersByPlatform, likesByPlatform };
  }, [hasAnyLive, liveChannels, enabledChannels, platformStatuses, youtubeShortsChannels, streamViewers, streamLikes]);

  const handleWatchersClick = () => {
    setViewerDisplayMode(prev => {
      if (prev === 'individual') return 'combined';
      if (prev === 'combined') return 'hidden';
      return 'individual';
    });
  };

  const handleUptimeClick = () => {
    setUptimeDisplayMode(prev => {
      if (prev === 'individual') return 'combined';
      if (prev === 'combined') return 'hidden';
      return 'individual';
    });
  };

  const handleLikesClick = () => {
    setLikesDisplayMode(prev => {
      if (prev === 'individual') return 'combined';
      if (prev === 'combined') return 'hidden';
      return 'individual';
    });
  };

  const handleSuperchatClick = () => {
    setSuperchatDisplayMode(prev => {
      if (prev === 'amount') return 'hidden';
      return 'amount';
    });
  };

  const handleMembershipClick = () => {
    setMembershipDisplayMode(prev => {
      if (prev === 'count') return 'hidden';
      return 'count';
    });
  };

  const handleJewelsClick = () => {
    setJewelsDisplayMode(prev => {
      if (prev === 'count') return 'hidden';
      return 'count';
    });
  };

  const getWatchersTooltip = () => {
    const parts = [];
    activeChannels.filter(ch => ch.enabled).forEach(ch => {
      const clean = ch.name.toLowerCase().replace(/^@+/, '').trim();
      const rawClean = ch.name.toLowerCase().replace('@', '').trim();
      const status = platformStatuses[`${ch.platform}_${clean}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[ch.platform];
      const isChannelConnected = status === 'connected' || (streamViewers[`${ch.platform}_${clean}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? 0) > 0;
      const count = isChannelConnected ? (streamViewers[`${ch.platform}_${clean}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${clean}`] ?? 0) : 0;
      const likesCount = isChannelConnected ? (streamLikes[`${ch.platform}_${clean}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${clean}`] ?? 0) : 0;
      const statusLabel = isChannelConnected ? 'Live' : 'Offline';
      if (ch.platform === 'youtube') {
        parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): ${count.toLocaleString()} viewers • ${likesCount.toLocaleString()} likes (${statusLabel})`);
      } else {
        parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): ${count.toLocaleString()} viewers (${statusLabel})`);
      }
    });
    return parts.length > 0 ? parts.join('\n') : 'No active streams';
  };

  const getLikesTooltip = () => {
    const parts = [];
    activeChannels.filter(ch => ch.enabled && ch.platform === 'youtube').forEach(ch => {
      const clean = ch.name.toLowerCase().replace(/^@+/, '').trim();
      const rawClean = ch.name.toLowerCase().replace('@', '').trim();
      const status = platformStatuses[`${ch.platform}_${clean}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[ch.platform];
      const isChannelConnected = status === 'connected' || (streamViewers[`${ch.platform}_${clean}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? 0) > 0;
      const likesCount = isChannelConnected ? (streamLikes[`${ch.platform}_${clean}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${clean}`] ?? 0) : 0;
      const statusLabel = isChannelConnected ? 'Live' : 'Offline';
      parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): ${likesCount.toLocaleString()} likes (${statusLabel})`);
    });
    return parts.length > 0 ? parts.join('\n') : 'No active streams';
  };

  const getUptimeTooltip = () => {
    const parts = [];
    activeChannels.filter(ch => ch.enabled).forEach(ch => {
      const clean = ch.name.toLowerCase().replace(/^@+/, '').trim();
      const rawClean = ch.name.toLowerCase().replace('@', '').trim();
      const status = platformStatuses[`${ch.platform}_${clean}`] || platformStatuses[`${ch.platform}_${rawClean}`] || platformStatuses[ch.platform];
      const lowerName = ch.name.toLowerCase();
      const startTime = streamStartTimes[`${ch.platform}_${clean}`] ?? 
                        streamStartTimes[`${ch.platform}_${rawClean}`] ?? 
                        streamStartTimes[`${ch.platform}_@${clean}`] ?? 
                        streamStartTimes[`${ch.platform}_@${rawClean}`] ?? 
                        streamStartTimes[`${ch.platform}_${ch.name}`] ?? 
                        streamStartTimes[`${ch.platform}_${lowerName}`];
      if (startTime) {
        const startMs = parseStartTimeMs(startTime);
        if (startMs) {
          const diffSecs = Math.floor((Date.now() - startMs) / 1000);
          const durationStr = diffSecs >= 0 ? formatUptime(diffSecs) : '00:00:00';
          parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): ${durationStr}`);
          return;
        }
      } else if (status === 'connected') {
        parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): 00:00:00`);
        return;
      }
      parts.push(`${ch.platform.toUpperCase()} (${getChannelDisplayName(ch)}): N/A`);
    });
    return parts.length > 0 ? parts.join('\n') : 'No active streams';
  };

  const currencySymbol = settings.superchatCurrency || '₹';

  const { liveSuperchatTotal, liveSuperchatCount, liveMembershipCount, liveJewelsTotal, liveJewelsCount } = useMemo(() => {
    let sum = 0;
    let count = 0;
    let memberCount = 0;
    let jewelsSum = 0;
    let jewelsCount = 0;
    messages.forEach(msg => {
      if (msg.platform === 'youtube') {
        if (msg.isSystemEvent && msg.eventType === 'donation') {
          const amt = convertDonationToTargetCurrency(msg.eventDetails?.amount, currencySymbol);
          sum += amt;
          count += 1;
        } else if (msg.isSystemEvent && (msg.eventType === 'subscription' || msg.eventType === 'membership')) {
          const gifts = msg.eventDetails?.giftCount || 1;
          memberCount += gifts;
        } else {
          const rawJewels = msg.giftDetails?.jewels ?? msg.eventDetails?.jewels ?? null;
          if (rawJewels !== null && rawJewels !== undefined && rawJewels !== '' && (msg.isGift || msg.eventType === 'gift' || msg.giftDetails)) {
            const parsedJewels = parseInt(String(rawJewels).replace(/[^\d]/g, ''), 10);
            if (!isNaN(parsedJewels) && parsedJewels > 0) {
              jewelsSum += parsedJewels;
              jewelsCount += 1;
            }
          }
        }
      }
    });
    return { liveSuperchatTotal: sum, liveSuperchatCount: count, liveMembershipCount: memberCount, liveJewelsTotal: jewelsSum, liveJewelsCount: jewelsCount };
  }, [messages, currencySymbol]);

  const formatSuperchatAmount = (val) => {
    const num = Math.round((val || 0) * 100) / 100;
    const formatted = num.toLocaleString('en-US', {
      minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2
    });
    return `${currencySymbol}${formatted}`;
  };

  const { totalConnectedViewers, displayViewerCount, totalConnectedLikes, displayLikesCount } = useMemo(() => {
    const totalConnectedViewers = Object.values(activeViewersByPlatform).reduce((sum, count) => sum + (count || 0), 0);
    const displayViewerCount = activeChannels.some(ch => ch.enabled) ? totalConnectedViewers : 0;

    const totalConnectedLikes = Object.values(activeLikesByPlatform).reduce((sum, count) => sum + (count || 0), 0);
    const displayLikesCount = activeChannels.some(ch => ch.enabled && ch.platform === 'youtube') ? totalConnectedLikes : 0;

    return { totalConnectedViewers, displayViewerCount, totalConnectedLikes, displayLikesCount };
  }, [activeViewersByPlatform, activeLikesByPlatform, activeChannels]);

  const formatLikesNumber = (num) => {
    if (!num || isNaN(num)) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(num);
  };



  const activeEnabledChannels = activeChannels.filter(ch => ch.enabled);
  const hasYoutubeChannel = activeEnabledChannels.some(ch => ch.platform === 'youtube');
  const selectedCh = activeChannels.find(ch => 
    activeTab === `${ch.platform}_${ch.name.toLowerCase()}` ||
    activeTab === `${ch.platform}_${ch.name.toLowerCase().replace(/^@+/, '')}` ||
    activeTab === ch.name.toLowerCase() || 
    activeTab === ch.name.toLowerCase().replace(/^@+/, '')
  );
  const channelUrl = selectedCh ? getChannelUrl(selectedCh) : null;
  const channelDisplayName = selectedCh 
    ? getChannelDisplayName(selectedCh) 
    : (activeTab === 'all' ? 'General' : activeTab === 'events' ? 'Events' : activeTab === 'mentions' ? 'Mentions' : activeTab);

  const combinedMetricsPillNode = (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <div
          className="combined-metrics-pill"
          style={{ cursor: 'pointer', userSelect: 'none' }}
        >
          <div className="metric-pill-section" onClick={handleWatchersClick}>
            {viewerDisplayMode === 'hidden' ? (
              <EyeOffIcon size={14} color="var(--text-muted)" />
            ) : (
              <EyeIcon size={14} color="var(--text-muted)" />
            )}
            {viewerDisplayMode === 'hidden' ? (
              <span>--</span>
            ) : !hasAnyLive ? (
              <span>0</span>
            ) : viewerDisplayMode === 'individual' ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {Object.keys(activeViewersByPlatform).length > 0 ? (
                  Object.entries(activeViewersByPlatform).map(([platform, count]) => (
                    <span key={platform} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <PlatformLogo platform={platform} size={12} />
                      <span>{count}</span>
                    </span>
                  ))
                ) : (
                  <span>0</span>
                )}
              </span>
            ) : (
              <span>{displayViewerCount}</span>
            )}
          </div>
          <div className="metric-pill-divider" />
          <StreamUptimeBadge
            activeChannels={activeChannels}
            streamStartTimes={streamStartTimes}
            platformStatuses={platformStatuses}
            youtubeShortsChannels={youtubeShortsChannels}
            streamViewers={streamViewers}
            uptimeDisplayMode={uptimeDisplayMode}
            onClick={handleUptimeClick}
            PlatformLogo={PlatformLogo}
          />
          {(hasYoutubeChannel || !hasAnyLive) && (
            <>
              <div className="metric-pill-divider" />
              <div className="metric-pill-section" onClick={handleLikesClick}>
                <LikeIcon size={14} color="var(--text-muted)" />
                {likesDisplayMode === 'hidden' ? (
                  <span>--</span>
                ) : !hasAnyLive ? (
                  <span>0</span>
                ) : likesDisplayMode === 'individual' ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {Object.keys(activeLikesByPlatform).length > 0 ? (
                      Object.entries(activeLikesByPlatform).map(([platform, count]) => (
                        <span key={platform} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <PlatformLogo platform={platform} size={12} />
                          <span>{formatLikesNumber(count)}</span>
                        </span>
                      ))
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <PlatformLogo platform="youtube" size={12} />
                        <span>0</span>
                      </span>
                    )}
                  </span>
                ) : (
                  <span>{formatLikesNumber(displayLikesCount)}</span>
                )}
              </div>
              <div className="metric-pill-divider" />
              <div className="metric-pill-section" onClick={handleSuperchatClick}>
                <EarningIcon size={14} color="#eab308" currency={currencySymbol} />
                {!hasAnyLive || superchatDisplayMode === 'hidden' ? (
                  <span>--</span>
                ) : (
                  <span>{formatSuperchatAmount(liveSuperchatTotal)}</span>
                )}
              </div>
              <div className="metric-pill-divider" />
              <div className="metric-pill-section" onClick={handleMembershipClick}>
                <MembershipIcon size={14} color="#10b981" />
                {!hasAnyLive || membershipDisplayMode === 'hidden' ? (
                  <span>--</span>
                ) : (
                  <span>{liveMembershipCount}</span>
                )}
              </div>
              {hasAnyLive && liveJewelsTotal > 0 && (
                <>
                  <div className="metric-pill-divider" />
                  <div className="metric-pill-section" onClick={handleJewelsClick}>
                    <YoutubeJewelIcon size={14} />
                    {jewelsDisplayMode === 'hidden' ? (
                      <span>--</span>
                    ) : (
                      <span>{liveJewelsTotal.toLocaleString('en-US')}</span>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" align="center">
        {activeEnabledChannels.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(() => {
              const channelsToDisplay = hasAnyLive ? liveChannels : enabledChannels;

              return channelsToDisplay.map(ch => {
                const cleanName = ch.name.toLowerCase().replace(/^@+/, '').trim();
                const rawClean = ch.name.toLowerCase().replace('@', '').trim();
                const lowerName = ch.name.toLowerCase();
                const v = streamViewers[`${ch.platform}_${cleanName}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${cleanName}`] ?? streamViewers[`${ch.platform}_${ch.name}`] ?? streamViewers[`${ch.platform}_${lowerName}`] ?? 0;
                const l = streamLikes[`${ch.platform}_${cleanName}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${cleanName}`] ?? streamLikes[`${ch.platform}_${ch.name}`] ?? streamLikes[`${ch.platform}_${lowerName}`] ?? 0;
                const startTime = streamStartTimes[`${ch.platform}_${cleanName}`] ??
                                  streamStartTimes[`${ch.platform}_${rawClean}`] ??
                                  streamStartTimes[`${ch.platform}_@${cleanName}`] ??
                                  streamStartTimes[`${ch.platform}_@${rawClean}`] ??
                                  streamStartTimes[`${ch.platform}_${ch.name}`] ??
                                  streamStartTimes[`${ch.platform}_${lowerName}`];

                const isConnected = platformStatuses[`${ch.platform}_${cleanName}`] === 'connected' || platformStatuses[`${ch.platform}_${rawClean}`] === 'connected';
                const isStreamLive = v > 0 || l > 0 || (isConnected && !!startTime);

                const isYoutube = ch.platform === 'youtube';
                let durationStr = 'offline';
                if (isStreamLive) {
                  durationStr = 'Live';
                  if (startTime) {
                    const startMs = parseStartTimeMs(startTime);
                    if (startMs && !isNaN(startMs)) {
                      const diffSecs = Math.floor((Date.now() - startMs) / 1000);
                      if (diffSecs >= 0) {
                        durationStr = formatUptime(diffSecs);
                      }
                    }
                  }
                }
                return (
                  <div key={ch.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <PlatformLogo platform={ch.platform} isShorts={isYoutubeShortsChannel(youtubeShortsChannels, ch)} size={12} />
                    <span style={{ fontWeight: 600 }}>{getChannelDisplayName(ch)}:</span>
                    <span>
                      {v} viewers
                      {isYoutube ? ` • ${formatLikesNumber(l)} likes` : ''}
                      {` (${durationStr})`}
                    </span>
                  </div>
                );
              });
            })()}
            {hasYoutubeChannel && (
              <>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '6px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                  <EarningIcon size={12} color="#eab308" currency={currencySymbol} />
                  <span style={{ fontWeight: 600 }}>Super Chats:</span>
                  <span>{formatSuperchatAmount(liveSuperchatTotal)} ({liveSuperchatCount} {liveSuperchatCount === 1 ? 'donation' : 'donations'})</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                  <MembershipIcon size={12} color="#10b981" />
                  <span style={{ fontWeight: 600 }}>Memberships:</span>
                  <span>{liveMembershipCount} {liveMembershipCount === 1 ? 'member' : 'members'}</span>
                </div>
                {hasAnyLive && liveJewelsTotal > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                    <YoutubeJewelIcon size={12} />
                    <span style={{ fontWeight: 600 }}>Jewels:</span>
                    <span>{liveJewelsTotal.toLocaleString('en-US')} ({liveJewelsCount} {liveJewelsCount === 1 ? 'gift' : 'gifts'})</span>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          'No active streams'
        )}
      </TooltipContent>
    </Tooltip>
  );

  return (
    <div className={`dashboard-container theme-${settings.theme} ${settings?.cleanUi ? 'clean-ui-active' : ''}`} id="main-content" style={{ display: 'flex' }}>
      {/* Dashboard Top Header */}
      <header className="dashboard-header" id="top-bar-container">
        <div id="top-bar-container-left-header" style={{ display: 'flex', alignItems: 'center' }}>
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button 
                type="button"
                className="header-sidebar-toggle-btn"
                onClick={handleToggleSidebar}
              >
                {isSidebarHidden ? (
                  <SidebarClosedIcon size={18} />
                ) : (
                  <SidebarOpenedIcon size={18} />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start">
              {isSidebarHidden ? "Show Sidebar" : "Hide Sidebar"}
            </TooltipContent>
          </Tooltip>
          <Link href="/" className="header-brand-link" aria-label="MultiChat Home">
            <BrandLogo className="brand-logo-full" />
            <BrandLogo compact className="brand-logo-compact" />
          </Link>
        </div>

        <div className="header-center">
          {combinedMetricsPillNode}
        </div>

        <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <HeaderUtilityCluster
            onOpenUpdates={() => {
              setUpdatesOpen(true);
              markSeen();
            }}
            onOpenBug={() => setBugOpen(true)}
            hasUnreadUpdates={hasUnread}
            includeMoreOptions
            showUpdatesButton={false}
            showBugButton={false}
            showUpdatesInMoreOptions={true}
            showBugInMoreOptions={true}
            showDashboardLink={false}
          />

          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                id="chatter-list-button"
                className={showParticipants ? 'active' : ''}
                onClick={handleToggleParticipants}
                aria-label="Chatters List"
                aria-pressed={showParticipants}
              >
                <ChattersIcon size={19} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center">
              Chatters List
            </TooltipContent>
          </Tooltip>

          <ProfilePillCard
            displayName={user?.username || 'Streamer'}
            email={user?.email || 'Live Workspace'}
            avatarUrl={
              user?.avatar &&
              (user.avatar.startsWith('http://') ||
                user.avatar.startsWith('https://') ||
                user.avatar.startsWith('data:'))
                ? user.avatar
                : undefined
            }
            roleLabel="Live Workspace"
            onLogout={logout}
            mobileBreakpoint={768}
            onMobileDrawerOpen={() => setIsMobileNavOpen((prev) => !prev)}
            showDashboardLink={false}
            extraMenuContent={
              <button
                type="button"
                onClick={() => handleOpenSettings('appearance')}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer"
              >
                <SettingsIcon size={14} className="opacity-75 shrink-0" />
                <span>Dashboard Settings</span>
              </button>
            }
          />
        </div>
      </header>

      {/* Main Panel Workspace Grid */}
      <div id="chat-messages-and-sidebar-container">
        {/* Left Navigation Sidebar */}
        <aside className={`left-sidebar ${isSidebarExpanded ? 'expanded' : ''} ${isSidebarHidden ? 'hidden' : ''} ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-top-section">
            {/* 1. All Chat nav item */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button 
                  className={`sidebar-nav-item ${activeTab === 'all' ? 'active' : ''}`}
                  onClick={() => handleSelectTab('all')}
                  style={{
                    color: activeTab === 'all' ? '#000000' : undefined
                  }}
                >
                  <ChatIcon size={20} color={activeTab === 'all' ? '#000000' : undefined} />
                  <span className="sidebar-nav-label" style={{ color: activeTab === 'all' ? '#000000' : undefined }}>All Chat</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">All Chat</TooltipContent>
            </Tooltip>

            {/* 2. Events nav item */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button 
                  className={`sidebar-nav-item ${activeTab === 'events' ? 'active' : ''}`}
                  onClick={() => handleSelectTab('events')}
                  style={{
                    color: activeTab === 'events' ? '#000000' : undefined
                  }}
                >
                  <NotesIcon size={20} color={activeTab === 'events' ? '#000000' : undefined} />
                  {hasUnreadEvents && <span className="sidebar-item-badge-dot" />}
                  <span className="sidebar-nav-label" style={{ color: activeTab === 'events' ? '#000000' : undefined }}>Events</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Events</TooltipContent>
            </Tooltip>

            <div className="sidebar-divider" />

            {/* 4. Mentions */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button 
                  className={`sidebar-nav-item ${activeTab === 'mentions' ? 'active' : ''}`}
                  onClick={() => handleSelectTab('mentions')}
                  style={{
                    color: activeTab === 'mentions' ? '#000000' : undefined
                  }}
                >
                  <AtSignIcon size={20} color={activeTab === 'mentions' ? '#000000' : undefined} />
                  <span className="sidebar-nav-label" style={{ color: activeTab === 'mentions' ? '#000000' : undefined }}>Mentions</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Mentions</TooltipContent>
            </Tooltip>
          </div>

          {activeChannels.filter(ch => ch.enabled).length > 0 && (
            <>
              <div className="sidebar-divider" style={{ margin: '8px 0', flexShrink: 0 }} />
              <div className="sidebar-channels-scroll-container">
                {/* 5. Dynamic Active Channels List */}
                {activeChannels.filter(ch => ch.enabled).map(ch => {
                  const cleanName = ch.name.toLowerCase().replace('@', '').trim();
                  const rawClean = ch.name.toLowerCase().replace(/^@+/, '').trim();
                  const tabId = `${ch.platform}_${rawClean}`;
                  const isActive = activeTab === tabId || activeTab === `${ch.platform}_${ch.name.toLowerCase()}` || activeTab === rawClean || activeTab === ch.name.toLowerCase();
                  const isConnected = platformStatuses[`${ch.platform}_${cleanName}`] === 'connected' || 
                                      platformStatuses[`${ch.platform}_${rawClean}`] === 'connected' ||
                                      platformStatuses[`${ch.platform}_${ch.name}`] === 'connected' ||
                                      platformStatuses[ch.name.toLowerCase()] === 'connected';
                  const lowerName = ch.name.toLowerCase();
                  const startTime = streamStartTimes[`${ch.platform}_${cleanName}`] ?? 
                                    streamStartTimes[`${ch.platform}_${rawClean}`] ?? 
                                    streamStartTimes[`${ch.platform}_@${cleanName}`] ?? 
                                    streamStartTimes[`${ch.platform}_@${rawClean}`] ?? 
                                    streamStartTimes[`${ch.platform}_${ch.name}`] ?? 
                                    streamStartTimes[`${ch.platform}_${lowerName}`];
                  const viewers = streamViewers[`${ch.platform}_${cleanName}`] ?? streamViewers[`${ch.platform}_${rawClean}`] ?? streamViewers[`${ch.platform}_@${cleanName}`] ?? streamViewers[`${ch.platform}_${ch.name}`] ?? streamViewers[`${ch.platform}_${lowerName}`] ?? 0;
                  const likes = streamLikes[`${ch.platform}_${cleanName}`] ?? streamLikes[`${ch.platform}_${rawClean}`] ?? streamLikes[`${ch.platform}_@${cleanName}`] ?? streamLikes[`${ch.platform}_${ch.name}`] ?? streamLikes[`${ch.platform}_${lowerName}`] ?? 0;
                  
                  const isOnline = isConnected || viewers > 0 || (ch.platform === 'youtube' ? (likes > 0 || !!startTime) : !!startTime);
                  
                  return (
                    <Tooltip key={ch.id} delayDuration={150}>
                      <TooltipTrigger asChild>
                        <button 
                          className={`sidebar-nav-item channel-item ${isActive ? 'active' : ''} ${draggedIndex !== null && activeChannels[draggedIndex]?.id === ch.id ? 'dragging' : ''}`}
                          onClick={() => handleSelectTab(tabId)}
                          draggable={true}
                          onDragStart={(e) => handleDragStart(e, ch.id)}
                          onDragOver={(e) => handleDragOver(e, ch.id)}
                          onDragEnd={handleDragEnd}
                          style={{
                            color: isActive ? '#000000' : (isOnline ? '#ffffff' : '#71717a'),
                            position: 'relative'
                          }}
                        >
                          {isOnline && (
                            <span className="live-left-indicator" />
                          )}
                          <PlatformLogo 
                            platform={ch.platform} 
                            isShorts={isYoutubeShortsChannel(youtubeShortsChannels, ch)} 
                            size={20} 
                          />
                          <span className="sidebar-nav-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0, color: isActive ? '#000000' : undefined }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: isActive ? '#000000' : undefined, fontWeight: isActive ? 700 : undefined }}>
                              {getChannelDisplayName(ch)}
                            </span>
                            {isOnline && (
                              <span className="sidebar-live-count-pill">
                                {viewers}
                              </span>
                            )}
                          </span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        {(() => {
                          if (!isOnline) return `${getChannelDisplayName(ch)} (Offline)`;
                          let durationPart = '';
                          if (startTime) {
                            const startMs = parseStartTimeMs(startTime);
                            if (startMs) {
                              const diffSecs = Math.floor((Date.now() - startMs) / 1000);
                              if (diffSecs >= 0) durationPart = ` • ${formatUptime(diffSecs)}`;
                            }
                          }
                          return `${getChannelDisplayName(ch)} (LIVE - ${viewers} viewers${ch.platform === 'youtube' ? ` • ${likes} likes` : ''}${durationPart})`;
                        })()}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </>
          )}

          <div className="sidebar-bottom-section">
            {/* Connect Channel Plus button */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button 
                  className="sidebar-add-btn"
                  onClick={() => {
                    handleOpenSettings('channels');
                    setIsMobileSidebarOpen(false);
                  }}
                >
                  <Plus size={20} />
                  <span className="sidebar-nav-label">Add Channel</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Manage Channels</TooltipContent>
            </Tooltip>

            {/* Sidebar toggle collapse button */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button 
                  className="sidebar-toggle-btn"
                  onClick={() => {
                    setIsSidebarExpanded(prev => {
                      const next = !prev;
                      try { localStorage.setItem('multichat_sidebar_expanded', String(next)); } catch (e) {}
                      return next;
                    });
                  }}
                  title={isSidebarExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
                >
                  <ChevronRight size={18} />
                  <span className="sidebar-nav-label">{isSidebarExpanded ? "Collapse" : "Expand"}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {isSidebarExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
              </TooltipContent>
            </Tooltip>
          </div>
        </aside>

        {/* Mobile sidebar backdrop overlay */}
        {isMobileSidebarOpen && (
          <div 
            className="sidebar-mobile-backdrop"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Unified Chat Feed & Input */}
        <section id="all-messages-container" className="full-width" style={{ position: 'relative' }}>
          {recentMessages.length === 0 && <SpidermanPet />}
          {/* Mobile / Vertical Metrics Pill (placed cleanly below dashboard-header & above breadcrumb-container) */}
          <div className="mobile-metrics-bar">
            {combinedMetricsPillNode}
          </div>
          {/* Breadcrumb path */}
          <div className="breadcrumb-container">
            <div className="breadcrumb-left">
              <span className="breadcrumb-item">
                {['all', 'events', 'mentions'].includes(activeTab) ? 'All' : (selectedCh?.platform.toUpperCase() || 'PLATFORM')}
              </span>
              <ChevronRight size={12} style={{ color: '#52525b' }} />
              {channelUrl ? (
                <a 
                  href={channelUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="breadcrumb-item active breadcrumb-channel-link"
                  style={{ textDecoration: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <span>{channelDisplayName}</span>
                  <ExternalLink size={11} style={{ opacity: 0.7 }} />
                </a>
              ) : (
                <span className="breadcrumb-item active">
                  {channelDisplayName}
                </span>
              )}
              {hasAnyLive && (
                <span className="breadcrumb-status-pill is-live">
                  <span className="breadcrumb-status-dot" />
                  Live
                </span>
              )}
            </div>
          </div>

          {heldSuper && (
            <div className="held-tip-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '15px' }}>💸</span>
                <span>
                  Tip <strong>{heldSuper.donationAmount || `₹${heldSuper.amountValue}`}</strong>
                  {heldSuper.botDonorName ? <> from <strong>&ldquo;{heldSuper.botDonorName}&rdquo;</strong></> : null} selected! Click any viewer in chat to {heldSuper.botDonorName ? 'link & feature them' : 'feature them with this tip'} on stream.
                </span>
              </div>
              <button 
                type="button" 
                onClick={() => setHeldSuper(null)}
                style={{ background: 'none', border: 'none', color: '#fef08a', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '4px' }}
                title="Cancel tip pairing"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {!heldSuper && pendingTipUndo && (
            <div
              className="held-tip-banner"
              style={{
                background: 'rgba(13, 13, 13, 0.94)',
                borderColor: 'rgba(255, 255, 255, 0.16)',
                color: '#e4e4e7'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '14px' }}>🔗</span>
                <span>
                  Saved <strong>&ldquo;{pendingTipUndo.alias}&rdquo;</strong> → <strong>{pendingTipUndo.profileDisplayName}</strong>. Wrong user? Press <kbd style={{ background: '#27272a', padding: '1px 5px', borderRadius: '4px', color: '#fff', fontSize: '11px' }}>ESC</kbd> within 1 min to remap.
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={handleUndoPendingTipMapping}
                  style={{
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Undo &amp; Remap
                </button>
                <button
                  type="button"
                  onClick={() => setPendingTipUndo(null)}
                  style={{ background: 'none', border: 'none', color: '#a1a1aa', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '4px' }}
                  title="Confirm mapping"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          <ChatFeed 
            messages={recentMessages}
            onChatterClick={setSelectedChatter}
            onThreadClick={setSelectedThreadMsg}
            settings={settings}
            moderation={moderation}
            activeTab={activeTab}
            selectedChatter={selectedChatter}
            onBlockUser={handleBlockUser}
            blockedUsers={blockedUsers}
            isInitialLoading={isInitialLoading}
            streamStartTimes={streamStartTimes}
            onLoadMore={handleLoadMore}
            hasMore={hasMore}
            onResetDisplay={handleResetDisplay}
            onScrollUp={handleScrollUp}
            totalMessagesCount={messages.length}
            onDeleteMessage={handleDeleteMessage}
            onTimeoutUser={handleTimeoutUser}
            onBanUser={handleBanUser}
            onUnbanUser={handleUnbanUser}
            onToggleModerator={handleToggleModerator}
            onClearChat={handleClearChat}
            onClearEvents={handleClearEvents}
            onClearAll={handleClearAll}
            onConnectChannel={() => handleOpenSettings('channels')}
            onExploreEvents={() => setActiveTab('events')}
            user={user}
            activeChannels={activeChannels}
            onHighlightMessage={handleHighlightMessage}
            activeHighlightId={activeHighlightId}
            heldSuper={heldSuper}
            resolvedStreamerNames={resolvedStreamerNames}
          />
          
          <ChatInput 
            activeChannels={activeChannels.filter(ch => ch.enabled)}
            user={user}
            onSendMessage={handleSendMessage}
            onToggleSettings={() => handleOpenSettings('appearance')}
            onClearChat={handleClearChat}
            onClearEvents={handleClearEvents}
            onClearAll={handleClearAll}
            youtubeShortsChannels={youtubeShortsChannels}
            resolvedStreamerNames={resolvedStreamerNames}
            youtubeChatMode={settings.youtubeChatMode || 'live'}
            onChangeYoutubeChatMode={(mode) => updateSettings({ youtubeChatMode: mode })}
            isSidebarHidden={isSidebarHidden}
            setIsSidebarHidden={setIsSidebarHidden}
            cleanUi={settings.cleanUi || false}
            onChangeCleanUi={(clean) => updateSettings({ cleanUi: clean })}
            enableTts={settings.enableTts || false}
            onChangeTts={(val) => updateSettings({ enableTts: val })}
            streamStartTimes={streamStartTimes}
          />
        </section>

        {/* Right Panel: Participants Sidebar Panel */}
        {showParticipants && (
          <aside className={`participants-panel ${isParticipantsClosing ? 'closing' : ''}`}>
            <div className="participants-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="participants-title">Participants ({filteredChatters.length})</h3>
                <button 
                  className="delete-btn" 
                  onClick={handleCloseParticipants}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="participants-filter-container">
                <AnimatedDropdown
                  value={participantFilter}
                  onChange={setParticipantFilter}
                  align="left"
                  items={[
                    { 
                      name: `All Platforms (${totalCount})`, 
                      value: 'all',
                      icon: <Globe size={14} style={{ color: '#ffffff' }} />
                    },
                    { 
                      name: `YouTube (${youtubeCount})`, 
                      value: 'youtube',
                      icon: <PlatformLogo platform="youtube" size={14} />
                    },
                    { 
                      name: `Kick (${kickCount})`, 
                      value: 'kick',
                      icon: <PlatformLogo platform="kick" size={14} />
                    },
                    { 
                      name: `Twitch (${twitchCount})`, 
                      value: 'twitch',
                      icon: <PlatformLogo platform="twitch" size={14} />
                    }
                  ]}
                  className="participants-filter-dropdown"
                />
              </div>
            </div>
            <div className="participants-list">
              {filteredChatters.length === 0 ? (
                <div className="participants-empty-state">
                  <div className="participants-empty-icon">
                    <ChattersIcon size={22} />
                  </div>
                  <p className="participants-empty-title">No chatters yet</p>
                  <p className="participants-empty-desc">
                    Active viewers from YouTube, Kick, and Twitch will appear here once chat activity starts.
                  </p>
                </div>
              ) : (
                filteredChatters.map(chatter => (
                <div 
                  key={chatter.username} 
                  className="participant-item"
                  onClick={() => setSelectedChatter(chatter)}
                >
                  <img 
                    className="participant-avatar" 
                    src={isDefaultAvatar(chatter.avatar) ? getDefaultAvatar(chatter.platform, chatter.username) : proxifyAvatarUrl(chatter.avatar)} 
                    alt={chatter.displayName} 
                    onError={(e) => {
                      e.target.src = getDefaultAvatar(chatter.platform, chatter.username);
                    }}
                  />
                  <span className="participant-name">{chatter.displayName}</span>
                  {(() => {
                    if (chatter.platform !== 'youtube') return null;
                    const chatterKeys = [chatter.channelId, chatter.authorChannelId, chatter.username, chatter.displayName]
                      .filter(Boolean).map(k => String(k).toLowerCase().trim());
                    let rank = (typeof chatter.youtubeRank === 'number' && chatter.youtubeRank >= 1 && chatter.youtubeRank <= 3) ? chatter.youtubeRank : null;

                    if (!rank && Array.isArray(chatter.badges)) {
                      if (chatter.badges.includes('rank_1')) rank = 1;
                      else if (chatter.badges.includes('rank_2')) rank = 2;
                      else if (chatter.badges.includes('rank_3')) rank = 3;
                    }

                    if (!rank && youtubeTop3Ranks) {
                      for (const k of chatterKeys) {
                        const found = youtubeTop3Ranks.get(k);
                        if (found && found >= 1 && found <= 3) {
                          rank = found;
                          break;
                        }
                      }
                    }
                    if (!rank || rank < 1 || rank > 3) return null;
                    const rankBg = '#FF0033';
                    return (
                      <span 
                        className={`youtube-rank-badge youtube-rank-${rank}`}
                        title={`Top Contributor #${rank}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '3.5px',
                          backgroundColor: rankBg,
                          color: '#FFFFFF',
                          padding: '2px 7px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '700',
                          lineHeight: '1.1',
                          letterSpacing: '-0.1px',
                          marginLeft: '4px',
                          flexShrink: 0
                        }}
                      >
                        <svg 
                          viewBox="0 0 24 24" 
                          fill="#FFFFFF" 
                          style={{ width: '11px', height: '11px', display: 'block', flexShrink: 0 }}
                        >
                          <path d="M5 16.5L3 7.5L8.2 11.5L12 5L15.8 11.5L21 7.5L19 16.5H5Z" />
                          <rect x="5" y="18.2" width="14" height="2.2" rx="1.1" />
                        </svg>
                        <span>#{rank}</span>
                      </span>
                    );
                  })()}
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <span className="msg-platform-icon" style={{ cursor: 'pointer', marginRight: 0, marginLeft: 'auto', opacity: 0.8 }}>
                        <PlatformLogo platform={chatter.platform} isShorts={chatter.isShorts} size={14} />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center">
                      <span style={{ textTransform: 'capitalize' }}>
                        {chatter.platform === 'youtube' ? 'YouTube' : chatter.platform}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                </div>
                ))
              )}
            </div>
          </aside>
        )}
        {showParticipants && (
          <div 
            className="participants-mobile-backdrop"
            onClick={handleCloseParticipants}
            aria-hidden="true"
          />
        )}

        {/* Center Panel Popup Modal: Chatter Insights */}
        {selectedChatter && selectedChatter.username !== 'insights' && (
          <ChatterInsights 
            chatter={selectedChatter}
            onClose={() => setSelectedChatter(null)}
            messages={messages}
            onBlockUser={handleBlockUser}
            onThreadClick={(msg) => {
              setSelectedChatter(null);
              setSelectedThreadMsg(msg);
            }}
            settings={settings}
          />
        )}

        {/* Conversation Thread Popup Modal */}
        {selectedThreadMsg && (
          <ThreadModal 
            activeMessage={selectedThreadMsg}
            onClose={() => setSelectedThreadMsg(null)}
            messages={messages}
            settings={settings}
          />
        )}
      </div>

      {/* Global settings sliding drawer overlay */}
      {isSettingsOpen && (
        <SettingsDrawer 
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          settings={settings}
          updateSettings={updateSettings}
          activeChannels={activeChannels}
          onAddChannel={handleAddChannel}
          removeChannel={removeChannel}
          toggleChannel={toggleChannel}
          platformStatuses={platformStatuses}
          blockedUsers={blockedUsers}
          onUnblockUser={handleUnblockUser}
          youtubeShortsChannels={youtubeShortsChannels}
          initialTab={settingsActiveTab}
          user={user}
          onLogout={logout}
        />
      )}

      <PortalToast
        isVisible={toast.open}
        title={toast.title}
        message={toast.message}
        variant={toast.variant}
      />

      <UpdatesAndBugModals
        updatesOpen={updatesOpen}
        setUpdatesOpen={setUpdatesOpen}
        bugOpen={bugOpen}
        setBugOpen={setBugOpen}
        onMarkUpdatesSeen={markSeen}
      />

      {typeof document !== 'undefined' && createPortal(
        <>
          <div
            id="mobileNavOverlay"
            className={`mobile-nav-overlay dashboard-mobile-overlay ${isMobileNavOpen ? 'open' : ''}`}
            aria-hidden={!isMobileNavOpen}
            onClick={() => setIsMobileNavOpen(false)}
          />
          <div
            id="mobileNavDrawer"
            className={`mobile-nav-drawer dashboard-mobile-drawer ${isMobileNavOpen ? 'open' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-hidden={!isMobileNavOpen}
            aria-label="Mobile Navigation & Metrics"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
              <Link
                href="/"
                className="brand-logo flex items-center gap-2.5"
                onClick={() => setIsMobileNavOpen(false)}
              >
                <BrandLogo compact />
                <span className="font-outfit font-bold text-white text-base tracking-tight">MultiChat</span>
              </Link>
              <button
                type="button"
                id="closeMobileNavBtn"
                onClick={() => setIsMobileNavOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-all cursor-pointer active:scale-95"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div id="mobile-drawer-profile-section">
              <div className="mobile-drawer-profile-row">
                <div className="mobile-drawer-avatar-wrap">
                  <img
                    id="mobileDrawerAvatar"
                    src={
                      user?.avatar &&
                      (user.avatar.startsWith('http://') ||
                        user.avatar.startsWith('https://') ||
                        user.avatar.startsWith('data:'))
                        ? user.avatar
                        : '/user.svg'
                    }
                    alt={user?.username || 'Streamer'}
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mobile-drawer-user-info">
                  <div id="mobileDrawerName">{user?.username || 'Streamer'}</div>
                  <div id="mobileDrawerEmail">{user?.email || 'Live Workspace'}</div>
                  <div>
                    <span id="mobileDrawerRole">Live Workspace</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1 mb-4 pb-4 border-b border-white/10">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                Workspace
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  handleOpenSettings('appearance');
                }}
                className="mobile-drawer-link"
              >
                <SettingsIcon size={18} />
                <span className="flex-1 font-semibold text-sm">Dashboard Settings</span>
                <ChevronRight className="w-4 h-4 text-zinc-500" />
              </button>
            </div>

            <div className="space-y-1 mb-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                More Options
              </div>
              <Link
                href="/connect-youtube"
                onClick={() => setIsMobileNavOpen(false)}
                className="mobile-drawer-link"
              >
                <img src="/youtube.svg" alt="YouTube Connect" />
                <span className="flex-1 font-semibold text-sm">YouTube Connect</span>
              </Link>
              <Link
                href="/overlay"
                onClick={() => setIsMobileNavOpen(false)}
                className="mobile-drawer-link"
              >
                <img src="/multiplatform.svg" alt="OBS Overlay" />
                <span className="flex-1 font-semibold text-sm">OBS Overlay</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  setUpdatesOpen(true);
                  markSeen();
                }}
                className="mobile-drawer-link"
              >
                <img src="/info.svg" alt="Release Notes" />
                <span className="flex-1 font-semibold text-sm">What&apos;s New</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  setBugOpen(true);
                }}
                className="mobile-drawer-link"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 43 42" className="mobile-drawer-icon">
                  <path strokeWidth="4" stroke="#cfcfcf" d="M20 7H23C26.866 7 30 10.134 30 14V28.5C30 33.1944 26.1944 37 21.5 37C16.8056 37 13 33.1944 13 28.5V14C13 10.134 16.134 7 20 7Z" />
                  <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M18 2V7M25 2V7M31 22H41M2 22H12M12.58 15.27C3.5 15.27 5 12 5 4M12.38 29.39C3.2 29.39 4.72 32.47 4.72 40.03M30 14.9C39.05 15.55 37.8 12.19 38.37 4.21M30 29.74C39.15 29.12 37.87 32.3 38.46 39.84" />
                </svg>
                <span className="flex-1 font-semibold text-sm">Report a Bug</span>
              </button>
            </div>

            <div className="mt-auto pt-4 border-t border-white/10">
              <button
                type="button"
                id="mobileDrawerLogoutBtn"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  if (logout) logout();
                }}
                className="w-full py-2.5 rounded-xl border border-white/12 bg-white/[0.04] text-zinc-200 hover:border-red-500 hover:bg-red-600 hover:text-white transition-all font-semibold text-xs cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

