import React, { useEffect, useLayoutEffect, useState, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PlatformLogo, { DefaultSubscriberBadge, KickGiftedSubsBadge, TwitchDefaultSubscriberBadge } from './PlatformLogo';
import { getLiveTwitchBadgeUrl } from '../utils/twitchChat';

// Color mapping for Super Chat / Donation amount tiers
export const colorForManualAmount = (amount) => {
  if (amount === null || typeof amount === 'undefined') return null;
  const a = Number(amount);
  if (isNaN(a) || a <= 10) return null;
  if (a > 10 && a < 40) return { bg: '#1E88E5', text: '#ffffff', tier: 'blue' };
  if (a >= 40 && a < 100) return { bg: '#00E5FF', text: '#111111', tier: 'cyan' };
  if (a >= 100 && a < 200) return { bg: '#1DE9B6', text: '#111111', tier: 'teal' };
  if (a >= 200 && a < 400) return { bg: '#FFCA28', text: '#111111', tier: 'yellow' };
  if (a >= 400 && a < 1000) return { bg: '#F57C00', text: '#ffffff', tier: 'orange' };
  if (a >= 1000 && a < 2000) return { bg: '#E91E63', text: '#ffffff', tier: 'pink' };
  if (a >= 2000) return { bg: '#E62117', text: '#ffffff', tier: 'red' };
  return null;
};

// Duration mapping (seconds) for Super Chat / Donation amount tiers
export const getDurationForAmount = (amount) => {
  if (amount === null || typeof amount === 'undefined' || isNaN(amount)) return null;
  const a = Number(amount);
  if (a <= 10) return 1 * 60;          // 1 min
  if (a > 10 && a < 40) return 2 * 60; // 2 min
  if (a >= 40 && a < 100) return 3 * 60;   // 3 min
  if (a >= 100 && a < 200) return 5 * 60;  // 5 min
  if (a >= 200 && a < 400) return 10 * 60; // 10 min
  if (a >= 400 && a < 1000) return 20 * 60;  // 20 min
  if (a >= 1000 && a < 2000) return 30 * 60; // 30 min
  if (a >= 2000 && a < 3000) return 2 * 60 * 60; // 2 hr
  if (a >= 3000) return 3 * 60 * 60;             // 3 hr
  return null;
};

export const parseAmountString = (s) => {
  if (!s && s !== 0) return null;
  if (typeof s !== 'string') s = String(s);
  s = s.replace(/\u00A0/g, ' ');
  s = s.replace(/\s+/g, ' ');
  const cleaned = s.replace(/[^\d.,-]/g, '').replace(/,/g, '');
  if (cleaned === '') return null;
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
};

export const detectCurrencySymbol = (text) => {
  if (!text) return '₹';
  const t = String(text).replace(/\u00A0/g, ' ').trim();
  const m = t.match(/([^\d.,\s]{1,3})\s*([0-9]+(?:[.,][0-9]+)?)/);
  if (m && m[1]) return m[1].trim();
  const m2 = t.match(/([0-9]+(?:[.,][0-9]+)?)\s*([A-Za-z]{2,4})/);
  if (m2 && m2[2]) return m2[2].toUpperCase();
  if (t.includes('₹')) return '₹';
  if (t.includes('$')) return '$';
  if (t.includes('€')) return '€';
  if (t.includes('£')) return '£';
  if (t.includes('¥')) return '¥';
  return '₹';
};

// Convert currency amount to approximate INR equivalent for YouTube duration/tier thresholds
export const parseSuperchatEffectiveRupees = (amountValue, donationAmount) => {
  const raw = (amountValue !== null && amountValue !== undefined && !isNaN(amountValue))
    ? Number(amountValue)
    : parseAmountString(donationAmount);
  if (raw === null || raw === undefined || isNaN(raw)) return null;
  const sym = detectCurrencySymbol(donationAmount);
  if (sym === '$') return raw * 85;
  if (sym === '€') return raw * 92;
  if (sym === '£') return raw * 108;
  if (sym === '¥') return raw * 0.55;
  return raw;
};

// 1 INR = 2 Jewels => convert Jewels Gift amount to INR equivalent for dynamic duration
export const getJewelsRupeesEquivalent = (data) => {
  const jewelsRaw = data?.giftDetails?.jewels ?? data?.jewels ?? null;
  if (jewelsRaw === null || jewelsRaw === undefined || jewelsRaw === '') return null;
  const parsed = parseFloat(String(jewelsRaw).replace(/[^\d.]/g, ''));
  if (isNaN(parsed) || parsed <= 0) return null;
  return parsed / 2;
};

const isLightHexColor = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62;
};

const KICK_BADGE_ORDER = ['broadcaster', 'moderator', 'vip', 'og', 'verified', 'staff', 'sub_gifter', 'founder', 'subscriber', 'bot'];
const sortKickBadges = (badges) => {
  if (!badges || !Array.isArray(badges)) return [];
  return [...badges].sort((a, b) => {
    const aIsLevel = typeof a === 'string' && a.startsWith('level_');
    const bIsLevel = typeof b === 'string' && b.startsWith('level_');
    if (aIsLevel && !bIsLevel) return -1;
    if (!aIsLevel && bIsLevel) return 1;
    if (aIsLevel && bIsLevel) return 0;
    const ai = KICK_BADGE_ORDER.indexOf(a);
    const bi = KICK_BADGE_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
};

const getKickLevelColor = (level) => {
  if (level < 10) return '#9e9e9e';
  if (level < 20) return '#FFEB3B';
  if (level < 30) return '#ff4b9f';
  if (level < 40) return '#00e5ff';
  if (level < 50) return '#ffaa00';
  if (level < 60) return '#ff4a4a';
  if (level < 70) return '#00e676';
  if (level < 80) return '#b533ff';
  return '#ff3366';
};

export const getHighResAvatarUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  const cleanUrl = url.trim();

  // Match any Google / YouTube / GGPHT / Googleusercontent avatar URL
  if (
    cleanUrl.includes('googleusercontent.com') || 
    cleanUrl.includes('ggpht.com') || 
    cleanUrl.includes('youtube.com') ||
    cleanUrl.includes('ytimg.com')
  ) {
    // If URL contains =sXX (e.g. =s32, =s48, =s64, =s88, =s128, =s176, =s800)
    if (/=s\d+/.test(cleanUrl)) {
      return cleanUrl.replace(/=s\d+/, '=s1280');
    }
    // If URL contains /sXX-c/ or /sXX/
    if (/\/s\d+(-c)?\//.test(cleanUrl)) {
      return cleanUrl.replace(/\/s\d+(-c)?\//, '/s1280-c/');
    }
    // If URL contains =wXX-hXX
    if (/=w\d+(-h\d+)?/.test(cleanUrl)) {
      return cleanUrl.replace(/=w\d+(-h\d+)?/, '=w1280-h1280');
    }
    // If URL has no parameter
    if (!cleanUrl.includes('=')) {
      return `${cleanUrl}=s1280`;
    }
  }
  
  // Kick avatar URLs
  if (cleanUrl.includes('kick.com') || cleanUrl.includes('kick-files')) {
    return cleanUrl.replace(/_(50x50|100x100|300x300)\./, '.').replace(/\/thumb\//, '/full/');
  }

  // Twitch avatar URLs
  if (cleanUrl.includes('jtvnw.net') || cleanUrl.includes('twitch.tv')) {
    return cleanUrl.replace(/-(50x50|70x70|150x150)\./, '-600x600.');
  }

  return cleanUrl;
};

const JewelCrystalIcon = ({ size = 14, gradientId = 'jewelGradient-hl' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ width: `${size}px`, height: `${size}px`, display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
  >
    <path d="M6 3h12l4 7-10 12L2 10l4-7z" fill={`url(#${gradientId})`} stroke="#ff74c8" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M2 10h20M12 22L7.5 10M12 22l4.5-12M6 3l1.5 7M18 3l-1.5 7M12 3v7" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.8" />
  </svg>
);

const resolveYtSuperchatPalette = (highlightData, config) => {
  const {
    donationAmount,
    amountValue,
    isSuperChat = false,
    isMembership = false,
    isGift = false,
    giftDetails = null,
    backgroundColor: customBg,
    textColor: customText,
    authorBgColor: customAuthorBg,
    authorTextColor: customAuthorText,
  } = highlightData || {};

  const effectiveAmount = (amountValue !== null && amountValue !== undefined && !isNaN(amountValue))
    ? Number(amountValue)
    : parseAmountString(donationAmount);
  const effectiveRupees = parseSuperchatEffectiveRupees(amountValue, donationAmount);

  const hasJewelsGift = Boolean(
    !isMembership && (effectiveAmount === null || effectiveAmount === undefined) &&
    ((isGift && giftDetails) || giftDetails?.jewels)
  );

  let dynamicBg = customBg || null;
  let dynamicText = customText || null;
  let tierName = '';

  if (effectiveRupees !== null && effectiveRupees !== undefined && !isNaN(effectiveRupees)) {
    const tierColor = colorForManualAmount(effectiveRupees) || (isSuperChat ? { bg: '#1E88E5', text: '#ffffff', tier: 'blue' } : null);
    if (tierColor) {
      dynamicBg = tierColor.bg;
      dynamicText = tierColor.text;
      tierName = tierColor.tier;
    }
  }

  const useYtTierColors = config.ytSuperchatUseTierColors !== undefined
    ? !!config.ytSuperchatUseTierColors
    : (highlightData?.ytSuperchatUseTierColors !== undefined ? !!highlightData.ytSuperchatUseTierColors : true);

  // 1. Jewels Gift -> Baby Pink Header (#F8BBD0 / #111111) + Obsidian Black Body (#121216 / #ffffff)
  if (hasJewelsGift) {
    return {
      effectiveAmount,
      tierName: 'baby-pink',
      headerBg: '#F8BBD0',
      headerText: '#111111',
      bodyBg: '#121216',
      bodyText: '#ffffff',
    };
  }

  // 2. Membership / Gifted Membership -> Emerald Green matching chat card
  if (isMembership) {
    const hBg = customAuthorBg || '#0f9d58';
    const bBg = customBg || '#0b8043';
    return {
      effectiveAmount,
      tierName: '',
      headerBg: hBg,
      headerText: customAuthorText || (isLightHexColor(hBg) ? '#111111' : '#ffffff'),
      bodyBg: bBg,
      bodyText: customText || (isLightHexColor(bBg) ? '#111111' : '#ffffff'),
    };
  }

  // 3. Explicit Super Chat event colors supplied directly from live/simulated ChatFeed
  if (useYtTierColors && customAuthorBg && customBg) {
    return {
      effectiveAmount,
      tierName: tierName || 'red',
      headerBg: customAuthorBg,
      headerText: customAuthorText || (isLightHexColor(customAuthorBg) ? '#111111' : '#ffffff'),
      bodyBg: customBg,
      bodyText: customText || (isLightHexColor(customBg) ? '#111111' : '#ffffff'),
    };
  }

  // 4. Amount tier fallback (manual Custom Tip / external tip bot) or Option 2 colors for regular chats
  let headerBg = customAuthorBg || config.authorBgColor || '#ffa500';
  let headerText = customAuthorText || config.authorTextColor || '#222222';
  let bodyBg = customBg || config.commentBgColor || '#222222';
  let bodyText = customText || config.commentTextColor || '#ffffff';

  if (useYtTierColors && tierName) {
    switch (tierName) {
      case 'blue': headerBg = '#1565C0'; break;
      case 'cyan': headerBg = '#00B8D4'; break;
      case 'teal': headerBg = '#00BFA5'; break;
      case 'yellow': headerBg = '#FFB300'; break;
      case 'orange': headerBg = '#E65100'; break;
      case 'pink': headerBg = '#C2185B'; break;
      case 'red': headerBg = '#D00000'; break;
      default: break;
    }
    headerText = (tierName === 'cyan' || tierName === 'teal' || tierName === 'yellow') ? '#111111' : '#ffffff';
    if (dynamicBg) bodyBg = dynamicBg;
    if (dynamicText) bodyText = dynamicText;
  } else if (!useYtTierColors && (isSuperChat || effectiveAmount !== null)) {
    headerBg = config.ytSuperchatHeaderBg || headerBg;
    headerText = config.ytSuperchatHeaderColor || headerText;
    bodyBg = config.ytSuperchatBodyBg || bodyBg;
    bodyText = config.ytSuperchatBodyColor || bodyText;
  }

  return { effectiveAmount, tierName, headerBg, headerText, bodyBg, bodyText };
};

const renderChatterBadgesForItem = (highlightData, badgeSize = 24) => {
  if (!highlightData) return null;
  const {
    platform = 'youtube',
    badges = [],
    badgeImages = {},
    badgeVersions = {},
    isOwner = false,
    isBroadcaster = false,
    isModerator = false,
    isMember = false,
    isVerified = false,
    youtubeRank = null,
    giftedSubsCount = null,
    channel = null,
  } = highlightData;

  const normPlatform = (platform || 'youtube').toLowerCase();

  if (normPlatform === 'twitch') {
    const channelName =
      typeof channel === 'string'
        ? channel
        : (channel?.name || channel?.username || '');
    const iconStyle = { width: badgeSize, height: badgeSize, verticalAlign: 'middle', display: 'inline-block' };

    return (Array.isArray(badges) ? badges : []).map((badgeKey, idx) => {
      const customImageUrl = badgeImages && badgeImages[badgeKey];
      const liveUrl = getLiveTwitchBadgeUrl(channelName, badgeKey, badgeVersions?.[badgeKey] || '1');
      const imageUrl = customImageUrl || liveUrl;

      if (badgeKey === 'subscriber' || badgeKey === 'founder') {
        if (imageUrl) {
          return <img key={`${badgeKey}-${idx}`} className="hl-badge-icon" src={imageUrl} alt={badgeKey} title={badgeKey} style={iconStyle} />;
        }
        return (
          <span key={`${badgeKey}-${idx}`} className="hl-badge-icon" title="Subscriber" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <TwitchDefaultSubscriberBadge size={badgeSize} />
          </span>
        );
      }
      if (imageUrl) {
        return <img key={`${badgeKey}-${idx}`} className="hl-badge-icon" src={imageUrl} alt={badgeKey} title={badgeKey} style={iconStyle} />;
      }
      const displayChar = badgeKey === 'broadcaster' ? '👑' : badgeKey === 'moderator' ? '🔧' : badgeKey === 'vip' ? '💎' : null;
      if (displayChar) {
        return (
          <span key={`${badgeKey}-${idx}`} className="hl-badge-icon" title={badgeKey} style={{ fontSize: Math.round(badgeSize * 0.84), lineHeight: 1 }}>
            {displayChar}
          </span>
        );
      }
      return null;
    });
  }

  if (normPlatform === 'youtube') {
    const iconStyle = { width: badgeSize, height: badgeSize, verticalAlign: 'middle', display: 'inline-block' };
    const badgeElements = [];
    const badgesList = Array.isArray(badges) ? badges : [];

    const hasOwnerBadge = isOwner || isBroadcaster || badgesList.includes('broadcaster') || badgesList.includes('owner');
    const hasModBadge = isModerator || badgesList.includes('moderator');
    const hasMemberBadge = isMember || badgesList.includes('member') || badgesList.includes('subscriber');
    const hasVerifiedBadge = isVerified || badgesList.includes('verified');

    if (hasOwnerBadge) {
      badgeElements.push(
        <span key="yt-owner" className="hl-badge-icon" title="Channel Owner" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
          <svg viewBox="0 0 24 24" fill="#FFD600" style={iconStyle}><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" /></svg>
        </span>
      );
    }

    if (hasVerifiedBadge) {
      badgeElements.push(
        <span key="yt-verified" className="hl-badge-icon" title="Verified" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
          <svg viewBox="0 0 24 24" fill="#aaaaaa" style={iconStyle}><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7L6 12.6l1.5-1.5 2.6 2.6 6.4-6.4 1.5 1.5-7.9 7.9z" /></svg>
        </span>
      );
    }

    if (hasModBadge) {
      badgeElements.push(
        <span key="yt-mod" className="hl-badge-icon" title="Moderator" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
          <svg viewBox="0 0 24 24" fill="#5e84f1" style={iconStyle}><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z" /></svg>
        </span>
      );
    }

    if (hasMemberBadge) {
      const customMemberImg = (badgeImages && badgeImages['member']) || (badgeImages && badgeImages['subscriber']);
      if (customMemberImg && !customMemberImg.includes('qLpx0c5tY4U2e18n2c27kC5vL1PzM3zK')) {
        badgeElements.push(<img key="yt-member-img" className="hl-badge-icon" src={customMemberImg} alt="Member" title="Channel Member" style={iconStyle} />);
      } else {
        badgeElements.push(
          <span key="yt-member" className="hl-badge-icon" title="Channel Member" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg viewBox="0 0 24 24" fill="#10b981" style={iconStyle}><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" /></svg>
          </span>
        );
      }
    }

    let rank = (typeof youtubeRank === 'number' && youtubeRank >= 1 && youtubeRank <= 3) ? youtubeRank : null;
    if (!rank && Array.isArray(badges)) {
      if (badges.includes('rank_1')) rank = 1;
      else if (badges.includes('rank_2')) rank = 2;
      else if (badges.includes('rank_3')) rank = 3;
    }
    if (rank && rank >= 1 && rank <= 3) {
      badgeElements.push(
        <span
          key={`yt-rank-${rank}`}
          className={`youtube-rank-badge youtube-rank-${rank}`}
          title={`Top Contributor #${rank}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '3.5px',
            width: 'auto',
            height: 'auto',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            backgroundColor: '#FF0033',
            color: '#FFFFFF',
            padding: '2px 7px',
            borderRadius: '9999px',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
            fontSize: `${Math.max(10.5, Math.round(badgeSize * 0.62))}px`,
            fontWeight: '700',
            lineHeight: '1.1',
            letterSpacing: '-0.1px',
            verticalAlign: 'middle'
          }}
        >
          <svg viewBox="0 0 24 24" fill="#FFFFFF" style={{ width: `${Math.max(10, Math.round(badgeSize * 0.65))}px`, height: `${Math.max(10, Math.round(badgeSize * 0.65))}px`, display: 'block', flexShrink: 0 }}>
            <path d="M5 16.5L3 7.5L8.2 11.5L12 5L15.8 11.5L21 7.5L19 16.5H5Z" />
            <rect x="5" y="18.2" width="14" height="2.2" rx="1.1" />
          </svg>
          <span>#{rank}</span>
        </span>
      );
    }

    return badgeElements;
  }

  if (normPlatform === 'kick') {
    const sorted = sortKickBadges(badges);
    const iconStyle = { width: badgeSize, height: badgeSize, verticalAlign: 'middle', display: 'inline-block' };

    return sorted.map((b) => {
      if (typeof b === 'string' && b.startsWith('level_')) {
        const lvl = parseInt(b.split('_')[1], 10) || 1;
        const col = getKickLevelColor(lvl);
        return (
          <span key={b} className="hl-badge-icon kick-level-badge" title={`Level ${lvl}`} style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg width={badgeSize} height={badgeSize} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
              {lvl < 10 ? (
                <circle cx="9" cy="9" r="7.5" fill="#EAEAEA" stroke="#A4A4A4" strokeWidth="0.8" />
              ) : lvl < 20 ? (
                <rect x="1.5" y="1.5" width="15" height="15" rx="3" fill="#FFEB3B" stroke="#C69A00" strokeWidth="0.8" />
              ) : lvl < 30 ? (
                <path d="M 9 1 C 9 1, 2 6.5, 2 11.5 C 2 15.5, 5.5 17, 9 17 C 12.5 17, 16 15.5, 16 11.5 C 16 6.5, 9 1, 9 1 Z" fill={col} stroke="#D01B7C" strokeWidth="0.8" />
              ) : lvl < 40 ? (
                <rect x="3.5" y="3.5" width="11" height="11" rx="2.2" transform="rotate(45 9 9)" fill="#00F1FF" stroke="#00B1BC" strokeWidth="0.8" />
              ) : (
                <path d="M 1.5 9 L 5 2 L 13 2 L 16.5 9 L 13 16 L 5 16 Z" fill={col} />
              )}
              <text x="9" y="9.5" fontFamily="system-ui, -apple-system, sans-serif" fontSize="10" fontWeight="900" fill="#000" textAnchor="middle" dominantBaseline="central">{lvl}</text>
            </svg>
          </span>
        );
      }

      if (b === 'subscriber') {
        const badgeImageUrl = badgeImages && badgeImages[b];
        if (badgeImageUrl) {
          return <img key={b} className="hl-badge-icon" src={badgeImageUrl} alt="Subscriber" title="Subscriber" style={iconStyle} />;
        }
        return (
          <span key={b} className="hl-badge-icon" title="Subscriber" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <DefaultSubscriberBadge size={badgeSize} />
          </span>
        );
      }

      if (b === 'sub_gifter') {
        const gCount = giftedSubsCount || 1;
        return (
          <span key={b} className="hl-badge-icon" title={`Gifted ${gCount} subs`} style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <KickGiftedSubsBadge giftedCount={gCount} size={badgeSize} style={iconStyle} />
          </span>
        );
      }

      if (b === 'moderator') {
        return (
          <span key={b} className="hl-badge-icon" title="Moderator" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" style={iconStyle}>
              <g clipPath="url(#KickModeratorBadgeClipPath-hl)">
                <path d="M30 0C31.1046 0 32 0.895431 32 2V30C32 31.1046 31.1046 32 30 32H2C0.895431 32 0 31.1046 0 30V2C0 0.895431 0.895431 0 2 0H30ZM16.2197 2.99316C15.8292 2.60266 15.1962 2.60265 14.8057 2.99316L8.36328 9.43555C7.97294 9.82608 7.97284 10.4591 8.36328 10.8496L10.0918 12.5781C10.4823 12.9686 11.1153 12.9685 11.5059 12.5781L11.585 12.499L13.9414 14.8564L3.57129 25.2275C2.70357 26.0954 2.7035 27.5023 3.57129 28.3701C4.43911 29.2376 5.84612 29.2377 6.71387 28.3701L17.084 17.999L19.4414 20.3564L19.3633 20.4346C18.9728 20.8251 18.9728 21.4581 19.3633 21.8486L21.0918 23.5771C21.4823 23.9676 22.1154 23.9676 22.5059 23.5771L28.9482 17.1348C29.3386 16.7443 29.3386 16.1112 28.9482 15.7207L27.2197 13.9922C26.8293 13.6017 26.1962 13.6018 25.8057 13.9922L25.7266 14.0703L23.3701 11.7139C24.2377 10.8461 24.2376 9.4391 23.3701 8.57129C22.5023 7.7035 21.0954 7.70357 20.2275 8.57129L17.8701 6.21387L17.9482 6.13574C18.3388 5.74522 18.3388 5.11221 17.9482 4.72168L16.2197 2.99316Z" fill="#0095FF" />
              </g>
            </svg>
          </span>
        );
      }

      if (b === 'verified') {
        return (
          <span key={b} className="hl-badge-icon" title="Verified" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style={iconStyle}>
              <path d="M30.8598 19.2368C30.1977 18.2069 29.5356 17.2138 28.8736 16.1839C28.7264 15.9632 28.7264 15.8161 28.8736 15.5954C29.5356 14.6023 30.1609 13.6092 30.823 12.6161C31.5954 11.4391 31.1908 10.2989 29.8667 9.82069C28.7632 9.41609 27.6598 8.97471 26.5563 8.57012C26.3356 8.49656 26.2253 8.34943 26.2253 8.09196C26.1885 6.87816 26.1149 5.66437 26.0414 4.48736C25.9678 3.2 24.9747 2.46437 23.7241 2.7954C22.5471 3.08966 21.3701 3.42069 20.2299 3.75173C19.9724 3.82529 19.8253 3.75173 19.6414 3.56782C18.9057 2.61149 18.1333 1.69195 17.3977 0.772414C16.5885 -0.257472 15.3379 -0.257472 14.492 0.772414C13.7563 1.69195 12.9839 2.61149 12.2851 3.53103C12.1012 3.7885 11.9172 3.82529 11.623 3.75173C10.4828 3.42069 9.34253 3.12644 8.53334 2.90575C6.95173 2.53793 5.99541 3.16322 5.92184 4.48736C5.84828 5.70115 5.77472 6.91495 5.73794 8.16552C5.73794 8.42299 5.62759 8.53333 5.4069 8.64368C4.26667 9.08506 3.12644 9.52644 1.98621 9.96782C0.809203 10.446 0.441387 11.5862 1.14023 12.6529C1.8023 13.6828 2.46437 14.6759 3.12644 15.7057C3.27356 15.9264 3.27356 16.0736 3.12644 16.331C2.42759 17.3609 1.76552 18.3908 1.10345 19.4575C0.478165 20.4506 0.882759 21.6276 1.98621 22.069C3.12644 22.5104 4.30345 22.9517 5.44368 23.3931C5.70115 23.4667 5.77471 23.6138 5.77471 23.8713C5.81149 25.0483 5.95862 26.1885 5.95862 27.3655C5.95862 28.5425 6.9885 29.6092 8.42298 29.1678C9.56321 28.8 10.7034 28.5425 11.8437 28.2115C12.0644 28.1379 12.2115 28.1747 12.3586 28.3954C13.131 29.3517 13.8667 30.2713 14.6391 31.2276C15.485 32.2575 16.6988 32.2575 17.508 31.2276C18.2805 30.2713 19.0161 29.3517 19.7885 28.3954C19.9356 28.2115 20.046 28.1379 20.3034 28.2115C21.4804 28.5425 22.6575 28.8368 23.8345 29.1678C25.0483 29.4988 26.0781 28.7632 26.1149 27.5126C26.1885 26.2989 26.2621 25.0851 26.2988 23.8345C26.2988 23.5402 26.446 23.4299 26.6667 23.3563C27.7701 22.9517 28.9103 22.5104 30.0138 22.069C31.1908 21.4805 31.5586 20.3034 30.8598 19.2368ZM22.069 13.2046L14.7127 20.5609C14.5287 20.7448 14.2713 20.892 14.0138 20.9287C13.9402 20.9287 13.8299 20.9655 13.7563 20.9655C13.4253 20.9655 13.0575 20.8184 12.8 20.5609L9.78392 17.5448C9.26898 17.0299 9.26898 16.1839 9.78392 15.669C10.2989 15.154 11.1448 15.154 11.6598 15.669L13.7196 17.7287L20.1196 11.3287C20.6345 10.8138 21.4805 10.8138 21.9954 11.3287C22.5839 11.8437 22.5839 12.6897 22.069 13.2046Z" fill="#1EFF00" />
            </svg>
          </span>
        );
      }
      const displayChar = b === 'broadcaster' ? '👑' : b === 'vip' ? '💎' : b === 'og' ? '⚡' : b === 'bot' ? '🤖' : null;
      if (displayChar) {
        return (
          <span key={b} className="hl-badge-icon" title={b} style={{ fontSize: Math.round(badgeSize * 0.84), lineHeight: 1 }}>
            {displayChar}
          </span>
        );
      }
      return null;
    });
  }
  return null;
};

function YtSuperchatStackCard({ item, config, onExpire }) {
  const { uid, data, startedAt, totalDurationMs } = item;
  const collapseAtMs = Math.max(1200, totalDurationMs * 0.25);
  const [isCollapsed, setIsCollapsed] = useState(() => Date.now() - startedAt >= collapseAtMs);
  const collapsedRef = useRef(isCollapsed);
  const expiredRef = useRef(false);
  const activeFillLayerRef = useRef(null);
  const fullHeaderRef = useRef(null);
  const pillMeasureRef = useRef(null);
  const [measuredPillWidth, setMeasuredPillWidth] = useState(240);
  const [measuredHeaderHeight, setMeasuredHeaderHeight] = useState(64);
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== 'undefined') setViewportWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    let rafId = null;
    const triggerExpire = () => {
      if (!expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current(uid);
      }
    };

    const step = () => {
      const elapsed = Date.now() - startedAt;

      if (!collapsedRef.current && elapsed >= collapseAtMs) {
        collapsedRef.current = true;
        setIsCollapsed(true);
      }

      if (collapsedRef.current && activeFillLayerRef.current) {
        const drainStartMs = Math.min(Math.max(collapseAtMs, totalDurationMs - 600), collapseAtMs + 850);
        const pillTotal = Math.max(1, totalDurationMs - drainStartMs);
        const pillElapsed = Math.max(0, elapsed - drainStartMs);
        const remaining = Math.max(0, Math.min(1, 1 - pillElapsed / pillTotal));
        const pct = remaining * 100;
        const clearPos = Math.max(0, Math.min(103.5, pct * 1.035));
        const solidPos = Math.max(0, clearPos - 3.5);
        const mask = `linear-gradient(to right, #000 0%, #000 ${solidPos.toFixed(4)}%, transparent ${clearPos.toFixed(4)}%)`;
        activeFillLayerRef.current.style.maskImage = mask;
        activeFillLayerRef.current.style.webkitMaskImage = mask;
      }

      if (elapsed >= totalDurationMs) {
        triggerExpire();
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    // Wall-clock timeout fallback so backgrounded/throttled OBS tabs never leave cards stuck
    const remainingMs = Math.max(0, startedAt + totalDurationMs - Date.now());
    const fallbackTimer = setTimeout(triggerExpire, remainingMs + 50);

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        if (Date.now() - startedAt >= totalDurationMs) {
          triggerExpire();
        } else {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(step);
        }
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(fallbackTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [uid, startedAt, totalDurationMs, collapseAtMs]);

  const {
    displayName = 'Streamer',
    avatarUrl,
    text,
    parts = [],
    platform = 'youtube',
    isShorts = false,
    donationAmount,
    isMembership = false,
    membershipDuration,
    isGift = false,
    giftDetails,
    stickerUrl,
    showPlatformLogo: highlightSpecificPlatformLogo
  } = data || {};

  const { effectiveAmount, headerBg, headerText, bodyBg, bodyText } = resolveYtSuperchatPalette(data, config);
  const shouldShowFirstNameOnly = config.showOnlyFirstName || data?.showOnlyFirstName;
  const authorName = shouldShowFirstNameOnly ? displayName.split(' ')[0] : displayName;
  const currency = detectCurrencySymbol(donationAmount);
  const displayAmount = donationAmount || (effectiveAmount ? `${currency}${effectiveAmount}` : null);
  const highResAvatar = getHighResAvatarUrl(avatarUrl);
  const shouldShowPlatformLogo = highlightSpecificPlatformLogo !== undefined ? highlightSpecificPlatformLogo : config.showPlatformLogo;
  const ytWidth = Number(config.ytSuperchatWidth || data?.ytSuperchatWidth || 440);
  const ytRadius = config.ytSuperchatRadius !== undefined
    ? Number(config.ytSuperchatRadius)
    : (data?.ytSuperchatRadius !== undefined ? Number(data.ytSuperchatRadius) : 12);

  const targetFullWidth = Math.round(Math.min(ytWidth, viewportWidth * 0.88));
  const maxAllowedPillWidth = Math.round(Math.min(370, viewportWidth * 0.86));
  const targetPillWidth = Math.max(150, Math.min(measuredPillWidth, maxAllowedPillWidth));

  useLayoutEffect(() => {
    if (pillMeasureRef.current) {
      // +2px accounts for the card's 1px left/right border with box-sizing: border-box
      const w = Math.ceil(pillMeasureRef.current.getBoundingClientRect().width) + 2;
      if (w > 40 && w !== measuredPillWidth) {
        setMeasuredPillWidth(w);
      }
    }
    if (fullHeaderRef.current) {
      const h = Math.ceil(fullHeaderRef.current.getBoundingClientRect().height);
      if (h > 30 && h !== measuredHeaderHeight) {
        setMeasuredHeaderHeight(h);
      }
    }
  }, [authorName, donationAmount, effectiveAmount, isMembership, membershipDuration, isGift, giftDetails, viewportWidth, measuredPillWidth, measuredHeaderHeight]);

  const renderEventLabelContent = (iconSize = 14) => {
    if (displayAmount) return <span>{displayAmount}</span>;
    if (isMembership) return <span>{membershipDuration || 'NEW MEMBER'}</span>;
    if (isGift && giftDetails) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <span>GIFT</span>
          {giftDetails.jewels ? (
            <>
              <JewelCrystalIcon size={iconSize} gradientId="jewelGradient-hl" />
              <span>{giftDetails.jewels} Jewels</span>
            </>
          ) : null}
        </span>
      );
    }
    return null;
  };
  const hasEventLabel = Boolean(displayAmount || isMembership || (isGift && giftDetails));
  const giftOrStickerImg = giftDetails?.imageUrl || stickerUrl || null;

  const renderAvatarCircle = (sizePx) => (
    <div style={{ width: `${sizePx}px`, height: `${sizePx}px`, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, backgroundColor: '#18181b' }}>
      {highResAvatar ? (
        <img
          src={highResAvatar}
          alt={authorName}
          referrerPolicy="no-referrer"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            const sibling = e.currentTarget.nextElementSibling;
            if (sibling) sibling.style.display = 'flex';
          }}
        />
      ) : null}
      <div style={{ width: '100%', height: '100%', display: highResAvatar ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: `${Math.round(sizePx * 0.42)}px`, color: '#ffffff' }}>
        {authorName[0]?.toUpperCase() || 'U'}
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: -48, y: 12, scale: 0.94, marginTop: 10 }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1, marginTop: 10 }}
      exit={{
        opacity: 0,
        x: -28,
        scale: 0.92,
        height: 0,
        marginTop: 0,
        overflow: 'hidden',
        transition: { duration: 0.44, ease: [0.22, 1, 0.36, 1] }
      }}
      transition={{
        opacity: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
        x: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        y: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        scale: { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
      }}
      style={{ pointerEvents: 'none', willChange: 'transform, opacity' }}
    >
      {/* Hidden intrinsic width probe for smooth numeric card-to-pill width transition */}
      <div
        ref={pillMeasureRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: -9999,
          left: -9999,
          visibility: 'hidden',
          pointerEvents: 'none',
          padding: '7px 14px 7px 8px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '9px',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{ width: '28px', height: '28px', flexShrink: 0 }} />
        <span style={{ fontSize: '13.5px', fontWeight: 700, maxWidth: '185px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {authorName}
        </span>
        {hasEventLabel && (
          <span style={{ fontSize: '13.5px', fontWeight: 800, flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}>
            {renderEventLabelContent(14)}
          </span>
        )}
      </div>

      {/* Visual Card Shell: 100% pure CSS liquid morph (no Framer FLIP or layout snap overlap) */}
      <div
        className="hl-yt-superchat-card"
        style={{
          width: `${isCollapsed ? targetPillWidth : targetFullWidth}px`,
          borderRadius: `${isCollapsed ? 28 : ytRadius}px`,
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxSizing: 'border-box',
          pointerEvents: 'none',
          backgroundColor: isCollapsed ? '#141418' : bodyBg,
          transition: [
            'width 0.85s cubic-bezier(0.22, 1, 0.36, 1)',
            'border-radius 0.72s cubic-bezier(0.22, 1, 0.36, 1)',
            'background-color 0.65s ease'
          ].join(', ')
        }}
      >
        {/* Smooth Header Height & Content Morph Wrapper */}
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            height: `${isCollapsed ? 42 : measuredHeaderHeight}px`,
            backgroundColor: headerBg,
            transition: 'height 0.85s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.45s ease'
          }}
        >
          {/* Full Card Header (smoothly fades out inside shrinking header height) */}
          <div
            ref={fullHeaderRef}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: `${targetFullWidth}px`,
              backgroundColor: headerBg,
              color: headerText,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              boxSizing: 'border-box',
              opacity: isCollapsed ? 0 : 1,
              transition: 'opacity 0.38s cubic-bezier(0.22, 1, 0.36, 1)',
              pointerEvents: 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              {renderAvatarCircle(40)}
              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {authorName}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {renderChatterBadgesForItem(data, 18)}
                    {shouldShowPlatformLogo && (
                      <PlatformLogo platform={platform} isShorts={isShorts} size={16} />
                    )}
                  </div>
                </div>
                {hasEventLabel && (
                  <div style={{ fontSize: displayAmount ? '16px' : '13px', fontWeight: displayAmount ? 800 : 700, lineHeight: 1.15, display: 'inline-flex', alignItems: 'center' }}>
                    {renderEventLabelContent(15)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Collapsed Pill Dual-Layer (crossfades smoothly into place as header compresses to 42px) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'hidden',
              opacity: isCollapsed ? 1 : 0,
              transition: isCollapsed
                ? 'opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.22s'
                : 'opacity 0.2s ease',
              pointerEvents: 'none',
            }}
          >
            {/* Base Depleted Dark Pill Layer */}
            <div
              style={{
                backgroundColor: '#141418',
                color: '#f4f4f5',
                padding: '7px 14px 7px 8px',
                height: '100%',
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                whiteSpace: 'nowrap',
              }}
            >
              {renderAvatarCircle(28)}
              <span style={{ fontSize: '13.5px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '185px' }}>
                {authorName}
              </span>
              {hasEventLabel && (
                <span style={{ fontSize: '13.5px', fontWeight: 800, flexShrink: 0, opacity: 0.95, display: 'inline-flex', alignItems: 'center' }}>
                  {renderEventLabelContent(14)}
                </span>
              )}
            </div>

            {/* Active Bright Tier Layer (smooth feathered wipe right-to-left after morph settles) */}
            <div
              ref={activeFillLayerRef}
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: headerBg,
                color: headerText,
                padding: '7px 14px 7px 8px',
                height: '100%',
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                whiteSpace: 'nowrap',
                willChange: 'mask-image, -webkit-mask-image',
                pointerEvents: 'none'
              }}
            >
              {renderAvatarCircle(28)}
              <span style={{ fontSize: '13.5px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '185px' }}>
                {authorName}
              </span>
              {hasEventLabel && (
                <span style={{ fontSize: '13.5px', fontWeight: 800, flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}>
                  {renderEventLabelContent(14)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Full YouTube Super Chat Body Band (pure CSS Grid 1fr -> 0fr keeps flex siblings perfectly synced with zero overlap) */}
        <div
          style={{
            display: 'grid',
            gridTemplateRows: isCollapsed ? '0fr' : '1fr',
            opacity: isCollapsed ? 0 : 1,
            backgroundColor: bodyBg,
            color: bodyText,
            transition: [
              'grid-template-rows 0.82s cubic-bezier(0.22, 1, 0.36, 1)',
              'opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
            ].join(', '),
          }}
        >
          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                width: targetFullWidth,
                boxSizing: 'border-box',
                padding: '12px 16px',
                fontSize: '16px',
                fontWeight: 500,
                lineHeight: 1.4,
                wordBreak: 'break-word',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '6px',
              }}
            >
              <span>
                {parts && parts.length > 0 ? (
                  parts.map((p, idx) => {
                    if (p.type === 'emote') {
                      return (
                        <img
                          key={idx}
                          src={p.url}
                          alt={p.name}
                          style={{ display: 'inline-block', width: '24px', height: '24px', objectFit: 'contain', verticalAlign: 'middle', margin: '0 2px' }}
                        />
                      );
                    }
                    return <span key={idx}>{p.content || p.text || ''}</span>;
                  })
                ) : (
                  <span>{text}</span>
                )}
              </span>
              {giftOrStickerImg && (
                <img
                  src={giftOrStickerImg}
                  alt={giftDetails?.name || 'Gift'}
                  style={{ width: '36px', height: '36px', objectFit: 'contain', verticalAlign: 'middle' }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Single unified diagonal gloss sweep across header and body */}
        <div className="hl-yt-superchat-shine" aria-hidden="true">
          <div className="hl-yt-superchat-shine-beam" />
        </div>
      </div>
    </motion.div>
  );
}

export default function HighlightOverlay({ previewData = null, embedded = false }) {
  const [activeHighlight, setActiveHighlight] = useState(previewData);
  const [animatingState, setAnimatingState] = useState('hidden'); // 'entering' | 'active' | 'exiting' | 'hidden'
  const [ytStack, setYtStack] = useState([]);
  const ytQueueRef = useRef([]);
  const ytStackRef = useRef([]);
  ytStackRef.current = ytStack;

  const autoHideTimerRef = useRef(null);
  const enterTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const seenEventIdsRef = useRef(new Set());
  const lastSeqRef = useRef(0);
  const lastConfigVersionRef = useRef(-1);

  const hasSeenEventId = useCallback((id) => {
    return Boolean(id && seenEventIdsRef.current.has(id));
  }, []);

  const markEventIdSeen = useCallback((id) => {
    if (!id) return;
    const set = seenEventIdsRef.current;
    set.add(id);
    if (set.size > 500) {
      const oldest = set.values().next().value;
      if (oldest) set.delete(oldest);
    }
  }, []);

  // Read config from URL parameters and localStorage
  const [config, setConfig] = useState(() => {
    let local = {};
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('prochat_settings');
        if (stored) local = JSON.parse(stored);
      } catch (e) {}
    }

    const query = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    return {
      scale: parseFloat(query.get('scale') || local.highlightScale || '1'),
      bottom: query.get('bottom') || local.highlightCommentBottom || '60px',
      left: query.get('left') || local.highlightCommentLeft || '80px',
      autoHideSeconds: query.has('autoHideSeconds') ? parseInt(query.get('autoHideSeconds'), 10) : (local.overlayFadeTime !== undefined ? local.overlayFadeTime : 8),
      transparentBg: query.get('transparent') !== 'false',
      fontFamily: query.get('fontFamily') || local.fontFamily || 'inherit',
      showOnlyFirstName: query.get('firstNameOnly') === 'true' || !!local.highlightFirstNameOnly,
      showPlatformLogo: query.get('showSocialLogo') === 'true' || query.get('showPlatformLogo') === 'true' || !!local.highlightShowPlatformLogo,
      commentBgColor: query.get('commentBg') || local.highlightCommentBgColor || '#222222',
      commentTextColor: query.get('commentColor') || local.highlightCommentTextColor || '#ffffff',
      authorBgColor: query.get('authorBg') || local.highlightAuthorBgColor || '#ffa500',
      authorTextColor: query.get('authorColor') || local.highlightAuthorTextColor || '#222222',
      authorAvatarBorderColor: query.get('avatarBorder') || local.highlightAuthorAvatarBorderColor || '#ffa500',
      overlayType: query.get('overlayType') || local.highlightOverlayType || 'classic',
      ytSuperchatUseTierColors: query.has('ytTierColors')
        ? query.get('ytTierColors') !== 'false'
        : (local.ytSuperchatUseTierColors !== undefined ? !!local.ytSuperchatUseTierColors : true),
      ytSuperchatAutoTrigger: local.ytSuperchatAutoTrigger !== undefined ? !!local.ytSuperchatAutoTrigger : true,
      ytSuperchatMaxVisible: parseInt(query.get('ytMaxVisible') || local.ytSuperchatMaxVisible || '3', 10) || 3,
      ytSuperchatWidth: parseInt(query.get('ytWidth') || local.ytSuperchatWidth || '440', 10) || 440,
      ytSuperchatRadius: query.has('ytRadius')
        ? parseInt(query.get('ytRadius'), 10)
        : (local.ytSuperchatRadius !== undefined ? local.ytSuperchatRadius : 12),
      ytSuperchatHeaderBg: query.get('ytHeaderBg') || local.ytSuperchatHeaderBg || '#1565C0',
      ytSuperchatHeaderColor: query.get('ytHeaderColor') || local.ytSuperchatHeaderColor || '#ffffff',
      ytSuperchatBodyBg: query.get('ytBodyBg') || local.ytSuperchatBodyBg || '#1E88E5',
      ytSuperchatBodyColor: query.get('ytBodyColor') || local.ytSuperchatBodyColor || '#ffffff'
    };
  });

  const configRef = useRef(config);
  configRef.current = config;

  const computeDurationMs = (data, remainingSecondsOverride = null) => {
    const liveCfg = configRef.current;
    let durationSeconds = null;
    const jewelsRupees = getJewelsRupeesEquivalent(data);
    if (remainingSecondsOverride && remainingSecondsOverride > 0) {
      durationSeconds = Number(remainingSecondsOverride);
    } else if (data?.isMembership) {
      durationSeconds = 7 * 60;
    } else if (jewelsRupees !== null) {
      // Scale Jewels Gift duration at 1 INR = 2 Jewels
      const mappedJewels = getDurationForAmount(jewelsRupees);
      if (mappedJewels) durationSeconds = mappedJewels;
    } else {
      const scRupees = parseSuperchatEffectiveRupees(data?.amountValue, data?.donationAmount);
      if (scRupees !== null) {
        const mapped = getDurationForAmount(scRupees);
        if (mapped) durationSeconds = mapped;
      }
    }
    if ((!durationSeconds || durationSeconds <= 0) && data?.autoHideSeconds && data.autoHideSeconds > 0) {
      durationSeconds = Number(data.autoHideSeconds);
    }
    if ((!durationSeconds || durationSeconds <= 0) && liveCfg.autoHideSeconds && liveCfg.autoHideSeconds > 0) {
      durationSeconds = Number(liveCfg.autoHideSeconds);
    }
    if (!durationSeconds || durationSeconds <= 0) {
      durationSeconds = 8;
    }
    return Math.max(4000, durationSeconds * 1000);
  };

  const applyOverlayConfig = (overlayCfg) => {
    if (!overlayCfg || typeof overlayCfg !== 'object') return;
    const prev = configRef.current;
    const next = {
      ...prev,
      overlayType: overlayCfg.overlayType || overlayCfg.highlightOverlayType || prev.overlayType,
      showPlatformLogo: overlayCfg.showPlatformLogo !== undefined
        ? !!overlayCfg.showPlatformLogo
        : (overlayCfg.highlightShowPlatformLogo !== undefined ? !!overlayCfg.highlightShowPlatformLogo : prev.showPlatformLogo),
      showOnlyFirstName: overlayCfg.showOnlyFirstName !== undefined
        ? !!overlayCfg.showOnlyFirstName
        : (overlayCfg.highlightFirstNameOnly !== undefined ? !!overlayCfg.highlightFirstNameOnly : prev.showOnlyFirstName),
      commentBgColor: overlayCfg.commentBgColor || overlayCfg.highlightCommentBgColor || prev.commentBgColor,
      commentTextColor: overlayCfg.commentTextColor || overlayCfg.highlightCommentTextColor || prev.commentTextColor,
      authorBgColor: overlayCfg.authorBgColor || overlayCfg.highlightAuthorBgColor || prev.authorBgColor,
      authorTextColor: overlayCfg.authorTextColor || overlayCfg.highlightAuthorTextColor || prev.authorTextColor,
      authorAvatarBorderColor: overlayCfg.authorAvatarBorderColor || overlayCfg.highlightAuthorBgColor || prev.authorAvatarBorderColor,
      autoHideSeconds: overlayCfg.autoHideSeconds !== undefined
        ? overlayCfg.autoHideSeconds
        : (overlayCfg.overlayFadeTime !== undefined ? overlayCfg.overlayFadeTime : prev.autoHideSeconds),
      fontFamily: overlayCfg.fontFamily || prev.fontFamily,
      ytSuperchatUseTierColors: overlayCfg.ytSuperchatUseTierColors !== undefined ? !!overlayCfg.ytSuperchatUseTierColors : prev.ytSuperchatUseTierColors,
      ytSuperchatAutoTrigger: overlayCfg.ytSuperchatAutoTrigger !== undefined ? !!overlayCfg.ytSuperchatAutoTrigger : prev.ytSuperchatAutoTrigger,
      ytSuperchatMaxVisible: overlayCfg.ytSuperchatMaxVisible || prev.ytSuperchatMaxVisible,
      ytSuperchatWidth: overlayCfg.ytSuperchatWidth || prev.ytSuperchatWidth,
      ytSuperchatRadius: overlayCfg.ytSuperchatRadius !== undefined ? overlayCfg.ytSuperchatRadius : prev.ytSuperchatRadius,
      ytSuperchatHeaderBg: overlayCfg.ytSuperchatHeaderBg || prev.ytSuperchatHeaderBg,
      ytSuperchatHeaderColor: overlayCfg.ytSuperchatHeaderColor || prev.ytSuperchatHeaderColor,
      ytSuperchatBodyBg: overlayCfg.ytSuperchatBodyBg || prev.ytSuperchatBodyBg,
      ytSuperchatBodyColor: overlayCfg.ytSuperchatBodyColor || prev.ytSuperchatBodyColor
    };
    configRef.current = next;
    setConfig(next);
  };

  // Promote waiting queued Superchats whenever capacity opens
  const promoteFromQueue = useCallback(() => {
    const maxVis = Math.max(1, Number(configRef.current.ytSuperchatMaxVisible) || 3);
    if (ytStackRef.current.length >= maxVis || ytQueueRef.current.length === 0) return;

    setYtStack((prev) => {
      if (prev.length >= maxVis || ytQueueRef.current.length === 0) return prev;
      const needed = maxVis - prev.length;
      const nextBatch = ytQueueRef.current.splice(0, needed).map((queued) => ({
        ...queued,
        startedAt: Date.now(),
      }));
      return [...prev, ...nextBatch];
    });
  }, []);

  useEffect(() => {
    promoteFromQueue();
  }, [config.ytSuperchatMaxVisible, ytStack.length, promoteFromQueue]);

  // Safety sweeper: guarantees expired cards are always evicted & queued cards promoted
  useEffect(() => {
    if (ytStack.length === 0 && ytQueueRef.current.length === 0) return;
    const sweeper = setInterval(() => {
      const now = Date.now();
      const maxVis = Math.max(1, Number(configRef.current.ytSuperchatMaxVisible) || 3);
      setYtStack((prev) => {
        const alive = prev.filter((it) => now - it.startedAt < it.totalDurationMs + 1200);
        if (alive.length === prev.length && !(alive.length < maxVis && ytQueueRef.current.length > 0)) {
          return prev;
        }
        if (alive.length < maxVis && ytQueueRef.current.length > 0) {
          const needed = maxVis - alive.length;
          const promoted = ytQueueRef.current.splice(0, needed).map((queued) => ({
            ...queued,
            startedAt: now,
          }));
          return [...alive, ...promoted];
        }
        return alive;
      });
    }, 1000);
    return () => clearInterval(sweeper);
  }, [ytStack.length]);

  const handleYtExpire = useCallback((uid) => {
    const maxVis = Math.max(1, Number(configRef.current.ytSuperchatMaxVisible) || 3);
    setYtStack((prev) => {
      const filtered = prev.filter((it) => it.uid !== uid);
      if (filtered.length < maxVis && ytQueueRef.current.length > 0) {
        const needed = maxVis - filtered.length;
        const promoted = ytQueueRef.current.splice(0, needed).map((queued) => ({
          ...queued,
          startedAt: Date.now(),
        }));
        return [...filtered, ...promoted];
      }
      return filtered;
    });
  }, []);

  const showHighlight = (data, eventId = null, remainingSecondsOverride = null, startedAtOverride = null) => {
    if (!data) return;
    const resolvedEventId = eventId || data.eventId || null;
    if (hasSeenEventId(resolvedEventId)) {
      return;
    }
    markEventIdSeen(resolvedEventId);

    const totalDurationMs = startedAtOverride
      ? computeDurationMs(data, null)
      : computeDurationMs(data, remainingSecondsOverride);
    const remainingDurationMs = startedAtOverride
      ? Math.max(1000, totalDurationMs - Math.max(0, Date.now() - startedAtOverride))
      : totalDurationMs;
    const liveOverlayType = configRef.current.overlayType || data.overlayType || 'classic';

    if (liveOverlayType === 'youtube-superchat') {
      const uid = resolvedEventId || `${data.chatId || 'yt'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const maxVis = Math.max(1, Number(configRef.current.ytSuperchatMaxVisible) || 3);
      const entry = {
        uid,
        data,
        totalDurationMs,
        startedAt: startedAtOverride || Date.now(),
      };

      setYtStack((prev) => {
        if (prev.some((p) => p.uid === uid) || ytQueueRef.current.some((q) => q.uid === uid)) {
          return prev;
        }
        if (prev.length < maxVis) {
          return [...prev, entry];
        }
        ytQueueRef.current.push(entry);
        return prev;
      });
      return;
    }

    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    setActiveHighlight(data);
    setAnimatingState('entering');

    enterTimerRef.current = setTimeout(() => {
      setAnimatingState('active');
    }, 450);

    autoHideTimerRef.current = setTimeout(() => {
      hideHighlight();
    }, remainingDurationMs);
  };

  const hideHighlight = (eventId = null) => {
    if (hasSeenEventId(eventId)) {
      return;
    }
    markEventIdSeen(eventId);
    // Clear both classic overlay and YouTube Superchat stack & waiting queue
    ytQueueRef.current = [];
    setYtStack([]);

    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    setAnimatingState('exiting');
    exitTimerRef.current = setTimeout(() => {
      setAnimatingState('hidden');
      setActiveHighlight(null);
    }, 320);
  };

  useEffect(() => {
    if (previewData) {
      showHighlight(previewData);
    }
  }, [previewData]);

  // Set up BroadcastChannel, Storage Listener, Supabase Realtime, and Server API Polling for isolated per-user OBS sync
  useEffect(() => {
    const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    let fallbackStoredUserId = '';
    try {
      fallbackStoredUserId = JSON.parse(localStorage.getItem('prochat_user') || '{}')?.id || '';
    } catch {}
    const overlayRoomKey = (searchParams.get('key') || searchParams.get('uid') || searchParams.get('room') || fallbackStoredUserId || 'default').trim() || 'default';
    const bcChannelName = `multichat_highlight_overlay:${overlayRoomKey}`;
    const storageEventKey = `multichat_active_highlight_event:${overlayRoomKey}`;
    const apiEndpoint = `/api/overlay/highlight?key=${encodeURIComponent(overlayRoomKey)}`;

    let isSubscribed = true;
    let bc = null;
    let supabaseChannel = null;
    let pollInterval = null;
    let isInitialApiSync = true;

    const handleIncomingEvent = (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.overlayConfig) {
        applyOverlayConfig(msg.overlayConfig);
      }
      if (msg.command === 'config') return;
      if (msg.command === 'show' && msg.data) {
        showHighlight(msg.data, msg.eventId);
      } else if (msg.command === 'hide') {
        hideHighlight(msg.eventId);
      }
    };

    try {
      bc = new BroadcastChannel(bcChannelName);
      bc.onmessage = (event) => {
        handleIncomingEvent(event.data);
      };
    } catch (e) {
      console.warn("BroadcastChannel not supported", e);
    }

    // Poll local server endpoint with sequence cursor & user room key so standalone OBS receives every stacked Superchat cleanly
    const pollServerOverlayState = async () => {
      try {
        const res = await fetch(`${apiEndpoint}&sinceSeq=${lastSeqRef.current}`, { cache: 'no-store' });
        if (!res.ok || !isSubscribed) return;
        const json = await res.json();
        if (!json?.success || !isSubscribed) return;

        if (json.overlayConfig && typeof json.configVersion === 'number' && json.configVersion !== lastConfigVersionRef.current) {
          lastConfigVersionRef.current = json.configVersion;
          applyOverlayConfig(json.overlayConfig);
        }

        const pending = Array.isArray(json.events) ? json.events : [];

        if (isInitialApiSync) {
          isInitialApiSync = false;
          if (typeof json.seq === 'number') lastSeqRef.current = json.seq;

          if (pending.length > 0) {
            let lastHideIdx = -1;
            for (let i = 0; i < pending.length; i++) {
              if (pending[i]?.command === 'hide') {
                lastHideIdx = i;
              }
            }
            for (let i = 0; i < pending.length; i++) {
              const ev = pending[i];
              if (i <= lastHideIdx) {
                markEventIdSeen(ev?.eventId);
                continue;
              }
              if (ev.command === 'show' && ev.data) {
                const totalMs = computeDurationMs(ev.data);
                const elapsedMs = ev.updatedAt ? Math.max(0, Date.now() - ev.updatedAt) : 0;
                const remainingSec = Math.ceil((totalMs - elapsedMs) / 1000);
                if (remainingSec > 1) {
                  showHighlight(ev.data, ev.eventId, remainingSec, ev.updatedAt || Date.now());
                } else {
                  markEventIdSeen(ev.eventId);
                }
              } else if (ev.command === 'hide') {
                markEventIdSeen(ev.eventId);
              }
            }
          } else if (json.eventId && json.eventId !== 'initial') {
            if (json.command === 'show' && json.data) {
              const totalMs = computeDurationMs(json.data);
              const elapsedMs = json.updatedAt ? Math.max(0, Date.now() - json.updatedAt) : 0;
              const remainingSec = Math.ceil((totalMs - elapsedMs) / 1000);
              if (remainingSec > 1) {
                showHighlight(json.data, json.eventId, remainingSec, json.updatedAt || Date.now());
              } else {
                markEventIdSeen(json.eventId);
              }
            } else {
              markEventIdSeen(json.eventId);
            }
          }
          return;
        }

        if (typeof json.seq === 'number') {
          if (json.seq < lastSeqRef.current) {
            // Server store reset (e.g. server restart); re-sync cursor from 0
            lastSeqRef.current = json.seq;
          } else {
            lastSeqRef.current = json.seq;
          }
        }

        if (pending.length > 0) {
          for (const ev of pending) {
            if (!hasSeenEventId(ev.eventId)) {
              if (ev.command === 'show' && ev.data && ev.updatedAt) {
                const totalMs = computeDurationMs(ev.data);
                if (Date.now() - ev.updatedAt >= totalMs - 1000) {
                  markEventIdSeen(ev.eventId);
                  continue;
                }
              }
              handleIncomingEvent({
                command: ev.command,
                eventId: ev.eventId,
                data: ev.data,
                overlayConfig: json.overlayConfig
              });
            }
          }
        } else if (json.eventId && json.eventId !== 'initial' && !hasSeenEventId(json.eventId)) {
          if (json.command === 'show' && json.data && json.updatedAt && Date.now() - json.updatedAt >= computeDurationMs(json.data) - 1000) {
            markEventIdSeen(json.eventId);
          } else {
            handleIncomingEvent({
              command: json.command,
              eventId: json.eventId,
              data: json.data,
              overlayConfig: json.overlayConfig
            });
          }
        }
      } catch (e) {}
    };

    let currentPollMs = 500;
    const scheduleOverlayPoll = (intervalMs) => {
      if (pollInterval && currentPollMs === intervalMs) return;
      if (pollInterval) clearInterval(pollInterval);
      currentPollMs = intervalMs;
      pollInterval = setInterval(pollServerOverlayState, intervalMs);
    };

    pollServerOverlayState();
    scheduleOverlayPoll(500);

    // Connect to MultiChat App Supabase Realtime WebSocket scoped per user room key
    try {
      import('@/utils/supabase/client').then(({ createClient }) => {
        if (!isSubscribed) return;
        const supabase = createClient();
        supabaseChannel = supabase.channel(bcChannelName, {
          config: { broadcast: { self: true } }
        });
        supabaseChannel
          .on('broadcast', { event: 'highlight' }, (payload) => {
            if (!isSubscribed) return;
            const msg = payload?.payload || payload || {};
            handleIncomingEvent(msg);
          })
          .subscribe((status) => {
            if (!isSubscribed) return;
            if (status === 'SUBSCRIBED') {
              scheduleOverlayPoll(2000);
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              scheduleOverlayPoll(500);
            }
          });
      }).catch(() => {});
    } catch (e) {}

    const handleStorage = (e) => {
      if (e.key === storageEventKey) {
        try {
          const payload = JSON.parse(e.newValue);
          handleIncomingEvent(payload);
        } catch (err) {}
      } else if (e.key === 'prochat_settings') {
        try {
          const local = JSON.parse(e.newValue);
          if (local) applyOverlayConfig(local);
        } catch (err) {}
      }
    };

    window.addEventListener('storage', handleStorage);

    // Check if there was a recent highlight dispatched in the last 8 seconds
    try {
      const stored = localStorage.getItem(storageEventKey);
      if (stored) {
        const payload = JSON.parse(stored);
        if (payload?.overlayConfig) applyOverlayConfig(payload.overlayConfig);
        if (payload && payload.command === 'show' && payload.data && payload.timestamp && (Date.now() - payload.timestamp < 8000)) {
          showHighlight(payload.data, payload.eventId);
        }
      }
    } catch (e) {}

    // ESC key clears active highlight + queue both locally and on server state
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        const localHideId = `hl_hide_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        hideHighlight(localHideId);
        try {
          if (bc) bc.postMessage({ command: 'hide', eventId: localHideId });
          localStorage.setItem(storageEventKey, JSON.stringify({ command: 'hide', eventId: localHideId, timestamp: Date.now() }));
        } catch (err) {}
        try {
          fetch(apiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: 'hide', eventId: localHideId, key: overlayRoomKey })
          }).catch(() => {});
        } catch (err) {}
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      isSubscribed = false;
      if (pollInterval) clearInterval(pollInterval);
      if (bc) bc.close();
      if (supabaseChannel) supabaseChannel.unsubscribe();
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('keydown', handleKeyDown);
      if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, []);

  const isYtMode = (config.overlayType || activeHighlight?.overlayType) === 'youtube-superchat';

  if (!isYtMode && (animatingState === 'hidden' || !activeHighlight)) {
    return (
      <div 
        className="highlight-overlay-container empty"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: embedded || config.transparentBg ? 'transparent' : '#000000',
          pointerEvents: 'none',
          overflow: 'hidden'
        }}
      />
    );
  }

  if (isYtMode) {
    return (
      <div 
        className="highlight-overlay-container highlight-overlay-root"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: config.transparentBg ? 'transparent' : '#000000',
          pointerEvents: 'none',
          overflow: 'hidden',
          fontFamily: config.fontFamily !== 'inherit' ? config.fontFamily : 'Avenir Next, Helvetica, Geneva, Verdana, Arial, sans-serif',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'flex-start',
          padding: `0 0 ${config.bottom || '60px'} ${config.left || '80px'}`,
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            transform: `scale(${config.scale || 1})`,
            transformOrigin: 'bottom left',
            display: 'flex',
            flexDirection: 'column-reverse',
            alignItems: 'flex-start',
            gap: '0px',
            pointerEvents: 'none'
          }}
        >
          <AnimatePresence initial={false}>
            {ytStack.map((item) => (
              <YtSuperchatStackCard
                key={item.uid}
                item={item}
                config={config}
                onExpire={handleYtExpire}
              />
            ))}
          </AnimatePresence>
        </div>

        <svg style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} aria-hidden="true">
          <defs>
            <clipPath id="KickModeratorBadgeClipPath-hl">
              <rect width="32" height="32" fill="white" />
            </clipPath>
            <linearGradient id="jewelGradient-hl" x1="2" y1="3" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FF4BB4" />
              <stop offset="1" stopColor="#9B00E8" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  }

  const {
    displayName = 'Streamer',
    username = 'streamer',
    avatarUrl,
    text,
    parts = [],
    platform = 'youtube',
    isShorts = false,
    donationAmount,
    amountValue,
    isSuperChat = false,
    isMembership = false,
    membershipTier,
    membershipDuration,
    isGift = false,
    giftDetails,
    backgroundColor: customBg,
    textColor: customText,
    authorBgColor: customAuthorBg,
    authorTextColor: customAuthorText,
    badges = [],
    badgeImages = {},
    badgeVersions = {},
    isOwner = false,
    isBroadcaster = false,
    isModerator = false,
    isMember = false,
    isVerified = false,
    youtubeRank = null,
    giftedSubsCount = null,
    channel = null,
    showPlatformLogo: highlightSpecificPlatformLogo
  } = activeHighlight;

  // 1. Resolve Effective Donation Amount & Event Type Flags
  const effectiveAmount = (amountValue !== null && amountValue !== undefined && !isNaN(amountValue)) 
    ? Number(amountValue) 
    : parseAmountString(donationAmount);
  const effectiveRupees = parseSuperchatEffectiveRupees(amountValue, donationAmount);
  const isJewelsGiftClassic = Boolean(!isMembership && (effectiveAmount === null || effectiveAmount === undefined) && ((isGift && giftDetails) || giftDetails?.jewels));

  // 2. Determine colors matching ChatFeed Super Chats, Memberships, or Pink for Jewels Gifts
  let dynamicBg = customBg || null;
  let dynamicText = customText || null;
  let dynamicAuthorBg = customAuthorBg || null;
  let dynamicAuthorText = customAuthorText || null;
  let tierName = '';

  if (isJewelsGiftClassic) {
    dynamicAuthorBg = '#F8BBD0';
    dynamicAuthorText = '#111111';
    dynamicBg = '#121216';
    dynamicText = '#ffffff';
    tierName = 'baby-pink';
  } else if (customBg && customAuthorBg) {
    // Preserve exact colors sent from live/simulated ChatFeed
    dynamicBg = customBg;
    dynamicText = customText || (isLightHexColor(customBg) ? '#111111' : '#ffffff');
    dynamicAuthorBg = customAuthorBg;
    dynamicAuthorText = customAuthorText || (isLightHexColor(customAuthorBg) ? '#111111' : '#ffffff');
  } else if (effectiveRupees !== null && effectiveRupees !== undefined && !isNaN(effectiveRupees)) {
    const tierColor = colorForManualAmount(effectiveRupees) || (isSuperChat ? { bg: '#1E88E5', text: '#ffffff', tier: 'blue' } : null);
    if (tierColor) {
      dynamicBg = tierColor.bg;
      dynamicText = tierColor.text;
      tierName = tierColor.tier;
    }
  }

  // Fallback to configured colors if not a colored superchat/tier/membership/gift
  const finalCommentBg = dynamicBg || config.commentBgColor || '#222222';
  const finalCommentText = dynamicText || config.commentTextColor || '#ffffff';
  const finalAuthorBg = dynamicAuthorBg || config.authorBgColor || '#ffa500';
  const finalAuthorText = dynamicAuthorText || config.authorTextColor || '#222222';
  const finalAvatarBorder = dynamicAuthorBg || config.authorAvatarBorderColor || '#ffa500';

  const shouldShowFirstNameOnly = config.showOnlyFirstName || activeHighlight.showOnlyFirstName;
  const authorName = shouldShowFirstNameOnly ? displayName.split(' ')[0] : displayName;
  const currency = detectCurrencySymbol(donationAmount);
  const displayAmount = donationAmount || (effectiveAmount ? `${currency}${effectiveAmount}` : null);
  const highResAvatar = getHighResAvatarUrl(avatarUrl);

  const shouldShowPlatformLogo = highlightSpecificPlatformLogo !== undefined 
    ? highlightSpecificPlatformLogo 
    : config.showPlatformLogo;

  const activeOverlayType = config.overlayType || activeHighlight?.overlayType || 'classic';
  const useYtTierColors = config.ytSuperchatUseTierColors !== undefined
    ? !!config.ytSuperchatUseTierColors
    : (activeHighlight?.ytSuperchatUseTierColors !== undefined ? !!activeHighlight.ytSuperchatUseTierColors : true);
  const ytWidth = config.ytSuperchatWidth || activeHighlight?.ytSuperchatWidth || 440;
  const ytRadius = config.ytSuperchatRadius !== undefined
    ? config.ytSuperchatRadius
    : (activeHighlight?.ytSuperchatRadius !== undefined ? activeHighlight.ytSuperchatRadius : 12);

  const getYoutubeSuperchatHeaderColor = () => {
    if (useYtTierColors) {
      switch (tierName) {
        case 'blue': return '#1565C0';
        case 'cyan': return '#00B8D4';
        case 'teal': return '#00BFA5';
        case 'yellow': return '#FFB300';
        case 'orange': return '#E65100';
        case 'pink': return '#C2185B';
        case 'red': return '#D00000';
        default: break;
      }
    }
    return config.ytSuperchatHeaderBg || activeHighlight?.ytSuperchatHeaderBg || customAuthorBg || '#1565C0';
  };

  const ytHeaderTextColor = (useYtTierColors && tierName)
    ? (tierName === 'cyan' || tierName === 'teal' || tierName === 'yellow' ? '#111111' : '#ffffff')
    : (config.ytSuperchatHeaderColor || activeHighlight?.ytSuperchatHeaderColor || '#ffffff');

  const ytBodyBgColor = (useYtTierColors && dynamicBg)
    ? dynamicBg
    : (config.ytSuperchatBodyBg || activeHighlight?.ytSuperchatBodyBg || '#1E88E5');

  const ytBodyTextColor = (useYtTierColors && dynamicText)
    ? dynamicText
    : (config.ytSuperchatBodyColor || activeHighlight?.ytSuperchatBodyColor || '#ffffff');

  const animClass = animatingState === 'exiting' ? 'animate-out' : 'animate-in';
  const animKey = `${activeHighlight?.chatId || activeHighlight?.id || 'hl'}-${activeOverlayType}`;

  // Render chatter badges (YouTube, Kick, Twitch) matching live chat feed
  const renderChatterBadges = () => {
    const normPlatform = (platform || 'youtube').toLowerCase();

    if (normPlatform === 'youtube') {
      const badgeElements = [];
      const handled = new Set();

      // 1. Broadcaster / Owner Crown
      if (isOwner || isBroadcaster || badges.includes('broadcaster') || badges.includes('owner')) {
        badgeElements.push(
          <span key="yt-broadcaster" className="hl-badge-icon" title="Channel Owner" style={{ fontSize: '20px', lineHeight: 1 }}>
            👑
          </span>
        );
        handled.add('broadcaster');
        handled.add('owner');
      }

      // 2. Moderator Badge (matching official YouTube chat)
      if (isModerator || badges.includes('moderator')) {
        badgeElements.push(
          <span key="yt-mod-svg" className="hl-badge-icon youtube-chatter-moderator-badge" title="Moderator" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="#3EA6FF">
              <path d="M12 1.5C12.4 1.5 19.3 4.3 20.1 4.8C20.5 5.05 20.7 5.5 20.7 6V15.4C20.7 18.6 16.2 21.1 12.6 22.35C12.2 22.5 11.8 22.5 11.4 22.35C7.8 21.1 3.3 18.6 3.3 15.4V6C3.3 5.5 3.5 5.05 3.9 4.8C4.7 4.3 11.6 1.5 12 1.5Z" />
            </svg>
          </span>
        );
        handled.add('moderator');
      }

      // 3. Verified Checkmark (matching official YouTube chat)
      if (isVerified || badges.includes('verified')) {
        badgeElements.push(
          <span key="yt-ver-svg" className="hl-badge-icon youtube-chatter-verified-badge" title="Verified" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
              <circle cx="12" cy="12" r="10.5" fill="#F1F1F1" />
              <path d="M7.3 12.6L10.3 15.6L16.8 8.9" stroke="#0F0F0F" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        );
        handled.add('verified');
      }

      // 4. Member / Loyalty Badges (exact custom image from live chat feed)
      const memberImg = badgeImages?.member || badgeImages?.subscriber || (badgeImages && Object.keys(badgeImages).find(k => k.includes('member') || k.includes('sub') || k.includes('custom') || k.includes('loyalty')) ? badgeImages[Object.keys(badgeImages).find(k => k.includes('member') || k.includes('sub') || k.includes('custom') || k.includes('loyalty'))] : null);

      if (isMember || badges.includes('member') || badges.includes('subscriber') || memberImg) {
        badgeElements.push(
          memberImg ? (
            <img 
              key="yt-member-img" 
              className="hl-badge-icon yt-live-chat-author-badge-renderer" 
              src={memberImg} 
              alt="Member" 
              title="Member" 
              style={{ width: 24, height: 24, verticalAlign: 'middle', objectFit: 'contain' }}
            />
          ) : (
            <span key="yt-member-def" className="hl-badge-icon" title="Member" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <DefaultSubscriberBadge size={24} />
            </span>
          )
        );
        handled.add('member');
        handled.add('subscriber');
      }

      // 5. Any remaining custom badges from badgeImages dictionary
      if (badgeImages && typeof badgeImages === 'object') {
        Object.entries(badgeImages).forEach(([key, url]) => {
          if (!handled.has(key) && url && typeof url === 'string') {
            badgeElements.push(
              <img 
                key={`yt-custom-badge-${key}`} 
                className="hl-badge-icon yt-live-chat-author-badge-renderer" 
                src={url} 
                alt={key} 
                title={key} 
                style={{ width: 24, height: 24, verticalAlign: 'middle', objectFit: 'contain' }}
              />
            );
            handled.add(key);
          }
        });
      }

      // 6. Top Contributor Rank Pill (#1, #2, #3)
      let rank = (typeof youtubeRank === 'number' && youtubeRank >= 1 && youtubeRank <= 3) ? youtubeRank : null;
      if (!rank && Array.isArray(badges)) {
        if (badges.includes('rank_1')) rank = 1;
        else if (badges.includes('rank_2')) rank = 2;
        else if (badges.includes('rank_3')) rank = 3;
      }
      if (rank && rank >= 1 && rank <= 3) {
        badgeElements.push(
          <span 
            key={`yt-rank-${rank}`}
            className={`youtube-rank-badge youtube-rank-${rank}`}
            title={`Top Contributor #${rank}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              width: 'auto',
              height: 'auto',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              backgroundColor: '#FF0033',
              color: '#FFFFFF',
              padding: '2.5px 8px',
              borderRadius: '9999px',
              border: '1px solid rgba(255, 255, 255, 0.28)',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
              fontSize: '12.5px',
              fontWeight: '700',
              lineHeight: '1.1',
              letterSpacing: '-0.1px',
              verticalAlign: 'middle'
            }}
          >
            <svg 
              viewBox="0 0 24 24" 
              fill="#FFFFFF" 
              style={{ width: '13px', height: '13px', display: 'block', flexShrink: 0 }}
            >
              <path d="M5 16.5L3 7.5L8.2 11.5L12 5L15.8 11.5L21 7.5L19 16.5H5Z" />
              <rect x="5" y="18.2" width="14" height="2.2" rx="1.1" />
            </svg>
            <span>#{rank}</span>
          </span>
        );
      }

      return badgeElements;
    }

    if (normPlatform === 'kick') {
      const sorted = sortKickBadges(badges);
      const iconStyle = { width: 24, height: 24, verticalAlign: 'middle', display: 'inline-block' };

      return sorted.map((b) => {
        if (typeof b === 'string' && b.startsWith('level_')) {
          const lvl = parseInt(b.split('_')[1], 10) || 1;
          const col = getKickLevelColor(lvl);
          return (
            <span key={b} className="hl-badge-icon kick-level-badge" title={`Level ${lvl}`} style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <svg width="24" height="24" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                {lvl < 10 ? (
                  <circle cx="9" cy="9" r="7.5" fill="#EAEAEA" stroke="#A4A4A4" strokeWidth="0.8" />
                ) : lvl < 20 ? (
                  <rect x="1.5" y="1.5" width="15" height="15" rx="3" fill="#FFEB3B" stroke="#C69A00" strokeWidth="0.8" />
                ) : lvl < 30 ? (
                  <path d="M 9 1 C 9 1, 2 6.5, 2 11.5 C 2 15.5, 5.5 17, 9 17 C 12.5 17, 16 15.5, 16 11.5 C 16 6.5, 9 1, 9 1 Z" fill={col} stroke="#D01B7C" strokeWidth="0.8" />
                ) : lvl < 40 ? (
                  <rect x="3.5" y="3.5" width="11" height="11" rx="2.2" transform="rotate(45 9 9)" fill="#00F1FF" stroke="#00B1BC" strokeWidth="0.8" />
                ) : (
                  <path d="M 1.5 9 L 5 2 L 13 2 L 16.5 9 L 13 16 L 5 16 Z" fill={col} />
                )}
                <text x="9" y="9.5" fontFamily="system-ui, -apple-system, sans-serif" fontSize="10" fontWeight="900" fill="#000" textAnchor="middle" dominantBaseline="central">
                  {lvl}
                </text>
              </svg>
            </span>
          );
        }

        if (b === 'subscriber') {
          const badgeImageUrl = badgeImages && badgeImages[b];
          if (badgeImageUrl) {
            return (
              <img key={b} className="hl-badge-icon" src={badgeImageUrl} alt="Subscriber" title="Subscriber" style={iconStyle} />
            );
          }
          return (
            <span key={b} className="hl-badge-icon" title="Subscriber" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <DefaultSubscriberBadge size={24} />
            </span>
          );
        }

        if (b === 'sub_gifter') {
          const gCount = giftedSubsCount || 1;
          return (
            <span key={b} className="hl-badge-icon" title={`Gifted ${gCount} subs`} style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <KickGiftedSubsBadge giftedCount={gCount} size={24} style={iconStyle} />
            </span>
          );
        }

        if (b === 'moderator') {
          return (
            <span key={b} className="hl-badge-icon" title="Moderator" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" style={iconStyle}>
                <g clipPath="url(#KickModeratorBadgeClipPath-hl)">
                  <path d="M30 0C31.1046 0 32 0.895431 32 2V30C32 31.1046 31.1046 32 30 32H2C0.895431 32 0 31.1046 0 30V2C0 0.895431 0.895431 0 2 0H30ZM16.2197 2.99316C15.8292 2.60266 15.1962 2.60265 14.8057 2.99316L8.36328 9.43555C7.97294 9.82608 7.97284 10.4591 8.36328 10.8496L10.0918 12.5781C10.4823 12.9686 11.1153 12.9685 11.5059 12.5781L11.585 12.499L13.9414 14.8564L3.57129 25.2275C2.70357 26.0954 2.7035 27.5023 3.57129 28.3701C4.43911 29.2376 5.84612 29.2377 6.71387 28.3701L17.084 17.999L19.4414 20.3564L19.3633 20.4346C18.9728 20.8251 18.9728 21.4581 19.3633 21.8486L21.0918 23.5771C21.4823 23.9676 22.1154 23.9676 22.5059 23.5771L28.9482 17.1348C29.3386 16.7443 29.3386 16.1112 28.9482 15.7207L27.2197 13.9922C26.8293 13.6017 26.1962 13.6018 25.8057 13.9922L25.7266 14.0703L23.3701 11.7139C24.2377 10.8461 24.2376 9.4391 23.3701 8.57129C22.5023 7.7035 21.0954 7.70357 20.2275 8.57129L17.8701 6.21387L17.9482 6.13574C18.3388 5.74522 18.3388 5.11221 17.9482 4.72168L16.2197 2.99316Z" fill="#0095FF" />
                </g>
              </svg>
            </span>
          );
        }

        if (b === 'verified') {
          return (
            <span key={b} className="hl-badge-icon" title="Verified" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style={iconStyle}>
                <path d="M30.8598 19.2368C30.1977 18.2069 29.5356 17.2138 28.8736 16.1839C28.7264 15.9632 28.7264 15.8161 28.8736 15.5954C29.5356 14.6023 30.1609 13.6092 30.823 12.6161C31.5954 11.4391 31.1908 10.2989 29.8667 9.82069C28.7632 9.41609 27.6598 8.97471 26.5563 8.57012C26.3356 8.49656 26.2253 8.34943 26.2253 8.09196C26.1885 6.87816 26.1149 5.66437 26.0414 4.48736C25.9678 3.2 24.9747 2.46437 23.7241 2.7954C22.5471 3.08966 21.3701 3.42069 20.2299 3.75173C19.9724 3.82529 19.8253 3.75173 19.6414 3.56782C18.9057 2.61149 18.1333 1.69195 17.3977 0.772414C16.5885 -0.257472 15.3379 -0.257472 14.492 0.772414C13.7563 1.69195 12.9839 2.61149 12.2851 3.53103C12.1012 3.7885 11.9172 3.82529 11.623 3.75173C10.4828 3.42069 9.34253 3.12644 8.53334 2.90575C6.95173 2.53793 5.99541 3.16322 5.92184 4.48736C5.84828 5.70115 5.77472 6.91495 5.73794 8.16552C5.73794 8.42299 5.62759 8.53333 5.4069 8.64368C4.26667 9.08506 3.12644 9.52644 1.98621 9.96782C0.809203 10.446 0.441387 11.5862 1.14023 12.6529C1.8023 13.6828 2.46437 14.6759 3.12644 15.7057C3.27356 15.9264 3.27356 16.0736 3.12644 16.331C2.42759 17.3609 1.76552 18.3908 1.10345 19.4575C0.478165 20.4506 0.882759 21.6276 1.98621 22.069C3.12644 22.5104 4.30345 22.9517 5.44368 23.3931C5.70115 23.4667 5.77471 23.6138 5.77471 23.8713C5.81149 25.0483 5.95862 26.1885 5.95862 27.3655C5.95862 28.5425 6.9885 29.6092 8.42298 29.1678C9.56321 28.8 10.7034 28.5425 11.8437 28.2115C12.0644 28.1379 12.2115 28.1747 12.3586 28.3954C13.131 29.3517 13.8667 30.2713 14.6391 31.2276C15.485 32.2575 16.6988 32.2575 17.508 31.2276C18.2805 30.2713 19.0161 29.3517 19.7885 28.3954C19.9356 28.2115 20.046 28.1379 20.3034 28.2115C21.4804 28.5425 22.6575 28.8368 23.8345 29.1678C25.0483 29.4988 26.0781 28.7632 26.1149 27.5126C26.1885 26.2989 26.2621 25.0851 26.2988 23.8345C26.2988 23.5402 26.446 23.4299 26.6667 23.3563C27.7701 22.9517 28.9103 22.5104 30.0138 22.069C31.1908 21.4805 31.5586 20.3034 30.8598 19.2368ZM22.069 13.2046L14.7127 20.5609C14.5287 20.7448 14.2713 20.892 14.0138 20.9287C13.9402 20.9287 13.8299 20.9655 13.7563 20.9655C13.4253 20.9655 13.0575 20.8184 12.8 20.5609L9.78392 17.5448C9.26898 17.0299 9.26898 16.1839 9.78392 15.669C10.2989 15.154 11.1448 15.154 11.6598 15.669L13.7196 17.7287L20.1196 11.3287C20.6345 10.8138 21.4805 10.8138 21.9954 11.3287C22.5839 11.8437 22.5839 12.6897 22.069 13.2046Z" fill="#1EFF00" />
              </svg>
            </span>
          );
        }

        const displayChar = 
          b === 'broadcaster' ? '👑' : 
          b === 'vip' ? '💎' : 
          b === 'og' ? '⚡' : 
          b === 'bot' ? '🤖' : null;

        if (displayChar) {
          return (
            <span key={b} className="hl-badge-icon" title={b} style={{ fontSize: '20px', lineHeight: 1 }}>
              {displayChar}
            </span>
          );
        }
        return null;
      });
    }

    if (normPlatform === 'twitch') {
      const channelName =
        typeof channel === 'string'
          ? channel
          : (channel?.name || channel?.username || '');
      return (badges || []).map((b) => {
        const badgeImageUrl = (badgeImages && badgeImages[b]) ||
                              (badgeVersions && getLiveTwitchBadgeUrl(channelName, b, badgeVersions[b]));
        if (badgeImageUrl) {
          return (
            <img key={b} className="hl-badge-icon" src={badgeImageUrl} alt={b} title={b} style={{ width: 24, height: 24, verticalAlign: 'middle', objectFit: 'contain' }} />
          );
        }
        if (b === 'subscriber' || b === 'member') {
          return (
            <span key={b} className="hl-badge-icon" title="Subscriber" style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
              <TwitchDefaultSubscriberBadge size={24} />
            </span>
          );
        }
        const displayChar = 
          b === 'broadcaster' ? '👑' : 
          b === 'moderator' ? '🔧' :
          b === 'vip' ? '💎' : null;

        if (displayChar) {
          return (
            <span key={b} className="hl-badge-icon" title={b} style={{ fontSize: '20px', lineHeight: 1 }}>
              {displayChar}
            </span>
          );
        }
        return null;
      });
    }

    return null;
  };

  return (
    <div 
      className="highlight-overlay-container highlight-overlay-root"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: config.transparentBg ? 'transparent' : '#000000',
        pointerEvents: 'none',
        overflow: 'hidden',
        fontFamily: config.fontFamily !== 'inherit' ? config.fontFamily : 'Avenir Next, Helvetica, Geneva, Verdana, Arial, sans-serif',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'flex-start',
        padding: `0 0 ${config.bottom || '60px'} ${config.left || '80px'}`,
        boxSizing: 'border-box'
      }}
    >
      <div style={{ transform: `scale(${config.scale || 1})`, transformOrigin: 'bottom left' }}>
      <div 
        key={animKey}
        className={`hl-c-cont ${animClass}`}
        style={{
          position: 'relative'
        }}
      >
        {/* Author Name Tag (matching extension .hl-name) */}
        <div 
          className="hl-name"
          style={{
            backgroundColor: finalAuthorBg,
            color: finalAuthorText
          }}
        >
          {authorName}
          <div className="hl-badges">
            {/* Chatter Badges (Members, Mods, Verified, etc.) */}
            {renderChatterBadges()}

            {/* Optional Social Media / Platform Logo (toggled by user setting) */}
            {shouldShowPlatformLogo && (
              <PlatformLogo platform={platform} isShorts={isShorts} size={22} />
            )}
          </div>
        </div>

        {/* Message Box (matching extension .hl-message with dynamic tier color) */}
        <div 
          className="hl-message"
          style={{
            backgroundColor: finalCommentBg,
            color: finalCommentText
          }}
        >
          {parts && parts.length > 0 ? (
            parts.map((p, idx) => {
              if (p.type === 'emote') {
                return (
                  <img 
                    key={idx} 
                    src={p.url} 
                    alt={p.name} 
                    style={{ display: 'inline-block', width: '48px', height: '48px', objectFit: 'contain', verticalAlign: 'middle', margin: '0 4px' }}
                  />
                );
              }
              return <span key={idx}>{p.content || p.text || ''}</span>;
            })
          ) : (
            <span>{text}</span>
          )}
        </div>

        {/* Avatar with High Resolution 1280px Support */}
        <div 
          className="hl-img"
          style={{
            backgroundColor: finalAvatarBorder
          }}
        >
          {highResAvatar ? (
            <img 
              src={highResAvatar} 
              alt={authorName}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const sibling = e.currentTarget.nextElementSibling;
                if (sibling) sibling.style.display = 'flex';
              }}
            />
          ) : null}
          <div 
            style={{ 
              width: '100%', 
              height: '100%', 
              borderRadius: '50%', 
              background: '#18181b', 
              color: '#fff', 
              display: highResAvatar ? 'none' : 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              fontWeight: 800, 
              fontSize: '38px' 
            }}
          >
            {authorName[0]?.toUpperCase() || 'U'}
          </div>
        </div>

        {/* Donation / Super Chat Ribbon with Dynamic Tier Class */}
        {displayAmount && (
          <div className={`donation ${tierName ? `tier-${tierName}` : 'gold'}`}>
            {displayAmount}
          </div>
        )}

        {/* Membership Ribbon */}
        {isMembership && !displayAmount && (
          <div className={`donation membership ${membershipTier ? membershipTier.toLowerCase() : 'gold'}`}>
            {membershipDuration || 'NEW MEMBER!'}
          </div>
        )}

        {/* Gift Ribbon */}
        {isGift && giftDetails && !displayAmount && (
          <div className={`donation ${giftDetails.jewels ? 'tier-baby-pink' : 'membership gold'}`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
            <span>GIFT</span>
            {giftDetails.jewels ? (
              <>
                <JewelCrystalIcon size={16} gradientId="jewelGradient-hl" />
                <span>{giftDetails.jewels} Jewels</span>
              </>
            ) : null}
          </div>
        )}
      </div>
      </div>

      {/* SVG clip-paths and definitions for badges */}
      <svg style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} aria-hidden="true">
        <defs>
          <clipPath id="KickModeratorBadgeClipPath-hl">
            <rect width="32" height="32" fill="white" />
          </clipPath>
          <linearGradient id="jewelGradient-hl" x1="2" y1="3" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF4BB4" />
            <stop offset="1" stopColor="#9B00E8" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
