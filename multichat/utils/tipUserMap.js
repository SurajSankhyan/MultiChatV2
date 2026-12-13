export const TIP_MAP_STORAGE_KEY = 'multichat_tip_user_mappings';
export const TIP_MAP_UPDATED_EVENT = 'multichat_tip_map_updated';

export const normalizeTipAlias = (name) => {
  if (!name || typeof name !== 'string') return '';
  return name.trim().replace(/^@+/, '').replace(/\s+/g, ' ').toLowerCase();
};

export const cleanDisplayAlias = (name) => {
  if (!name || typeof name !== 'string') return '';
  return name.trim().replace(/^@+/, '').replace(/\s+/g, ' ');
};

/**
 * Parse external payment/tip bot messages such as:
 * "@StreamElements Jethiya UPI ₹1.00! Msg : uske dc pe 130 cr carrots hai..."
 * Splits strictly before `Msg:` / `Message:` so numbers inside the viewer note
 * never contaminate the parsed tip amount or donor name.
 */
export const parseExternalTipBotMessage = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  let working = rawText.replace(/\u00A0/g, ' ').trim();

  // Strip leading @BotName or BotName: prefix if present
  working = working.replace(
    /^@?(?:streamelements|streamlabs|nightbot|fossabot|wizebot|moobot|botrix|soundalerts|kbot|kickbot)\s*[:,-]?\s*/i,
    ''
  );
  if (!working) return null;

  // Split header vs message body BEFORE parsing amount so digits in Msg never mix
  let headerPart = working;
  let messageText = '';
  const msgSplit = working.match(/(?:!+\s*|\s+-\s+|\s+)(?:Msg|Message)\s*:\s*([\s\S]*)$/i) ||
    working.match(/\b(?:Msg|Message)\s*:\s*([\s\S]*)$/i);

  if (msgSplit && typeof msgSplit.index === 'number') {
    headerPart = working.slice(0, msgSplit.index).trim();
    messageText = (msgSplit[1] || '').trim();
  }

  // Must look like a real payment / tip notice in the header
  const hasTipKeyword = /\b(upi|tipped|just\s+tipped|tip|donated|sent|gave|superchat)\b/i.test(headerPart);
  const currencyMatch = headerPart.match(/(₹|Rs\.?|\$|€|£|¥)\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]+)?)/i) ||
    headerPart.match(/([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]+)?)\s*(INR|USD|EUR|GBP|₹|Rs\.?|\$|€|£)/i);

  if (!hasTipKeyword && !currencyMatch) {
    return null;
  }

  // Extract amount strictly from headerPart
  let amountValue = null;
  let currencySymbol = '₹';
  if (currencyMatch) {
    const first = currencyMatch[1];
    const second = currencyMatch[2];
    const numStr = /^[0-9]/.test(first) ? first : second;
    const rawSym = /^[0-9]/.test(first) ? second : first;
    amountValue = parseFloat(String(numStr).replace(/,/g, ''));
    if (/^rs\.?$|^inr$/i.test(rawSym)) currencySymbol = '₹';
    else if (/^usd$/i.test(rawSym)) currencySymbol = '$';
    else if (/^eur$/i.test(rawSym)) currencySymbol = '€';
    else if (/^gbp$/i.test(rawSym)) currencySymbol = '£';
    else currencySymbol = rawSym;
  } else {
    const numFallback = headerPart.match(/([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]+)?)/);
    if (numFallback) {
      amountValue = parseFloat(numFallback[1].replace(/,/g, ''));
    }
  }

  if (amountValue === null || isNaN(amountValue) || amountValue <= 0) {
    return null;
  }

  const formattedNum = Number.isInteger(amountValue)
    ? String(amountValue)
    : Number(amountValue.toFixed(2)).toString();
  const donationAmount = `${currencySymbol}${formattedNum}`;

  // Extract donor name cleanly from headerPart before UPI / tipped / currency
  let donorName = '';
  const keywordMatch = headerPart.match(/^(.+?)\s+(?:UPI|just\s+tipped|tipped|donated|sent|gave)\b/i);
  if (keywordMatch && keywordMatch[1]) {
    donorName = keywordMatch[1].trim();
  } else if (currencyMatch && typeof currencyMatch.index === 'number' && currencyMatch.index > 0) {
    donorName = headerPart.slice(0, currencyMatch.index).trim();
  }
  donorName = donorName.replace(/^@+/, '').replace(/[-:]+$/, '').trim();

  return {
    donorName: donorName || '',
    amountValue,
    currencySymbol,
    donationAmount,
    messageText: messageText || (!msgSplit ? '' : ''),
    headerPart,
  };
};

export const buildViewerProfileKey = (viewerMsg) => {
  if (!viewerMsg) return '';
  const platform = (viewerMsg.platform || 'youtube').toLowerCase();
  const stableId = viewerMsg.authorExternalChannelId || viewerMsg.channelId || viewerMsg.userId;
  if (stableId) {
    return `${platform}:id:${String(stableId).trim()}`;
  }
  const cleanUser = normalizeTipAlias(viewerMsg.username || viewerMsg.displayName || '');
  return cleanUser ? `${platform}:user:${cleanUser}` : '';
};

export const getTipUserMappings = () => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TIP_MAP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveTipUserMappings = (list) => {
  if (typeof window === 'undefined') return;
  try {
    const safeList = Array.isArray(list) ? list : [];
    localStorage.setItem(TIP_MAP_STORAGE_KEY, JSON.stringify(safeList));
    window.dispatchEvent(new CustomEvent(TIP_MAP_UPDATED_EVENT, { detail: safeList }));
  } catch (e) {
    console.warn('[TipUserMap] Failed saving mappings:', e);
  }
};

export const findMappedViewerByAlias = (alias) => {
  const norm = normalizeTipAlias(alias);
  if (!norm) return null;
  const list = getTipUserMappings();
  for (const profile of list) {
    if (Array.isArray(profile?.aliases) && profile.aliases.includes(norm)) {
      return profile;
    }
  }
  return null;
};

const extractViewerProfileFields = (viewerMsg) => ({
  platform: (viewerMsg.platform || 'youtube').toLowerCase(),
  userId: viewerMsg.authorExternalChannelId || viewerMsg.channelId || viewerMsg.userId || null,
  username: (viewerMsg.username || viewerMsg.displayName || 'viewer').replace(/^@+/, '').trim(),
  displayName: viewerMsg.displayName || viewerMsg.username || 'Viewer',
  avatarUrl: viewerMsg.avatarUrl || viewerMsg._resolvedAvatar || viewerMsg.avatar || viewerMsg.authorPhoto || null,
  badges: Array.isArray(viewerMsg.badges) ? viewerMsg.badges : [],
  badgeImages: viewerMsg.badgeImages || {},
  badgeVersions: viewerMsg.badgeVersions || {},
  isOwner: !!viewerMsg.isOwner,
  isBroadcaster: !!viewerMsg.isBroadcaster,
  isModerator: !!viewerMsg.isModerator,
  isMember: !!viewerMsg.isMember || (Array.isArray(viewerMsg.badges) && (viewerMsg.badges.includes('member') || viewerMsg.badges.includes('subscriber'))),
  isVerified: !!viewerMsg.isVerified || (Array.isArray(viewerMsg.badges) && viewerMsg.badges.includes('verified')),
  youtubeRank: viewerMsg.youtubeRank || null,
  giftedSubsCount: viewerMsg.giftedSubsCount || null,
  monthsSubscribed: viewerMsg.monthsSubscribed || null,
  channel: viewerMsg.channel || null,
});

/**
 * Link a bot donor alias to a real viewer profile (Many-to-One).
 * Returns { profile, previousSnapshot } so mistakes can be cleanly rolled back within 60s.
 */
export const upsertTipUserMapping = (alias, viewerMsg) => {
  const normAlias = normalizeTipAlias(alias);
  const labelAlias = cleanDisplayAlias(alias);
  const profileKey = buildViewerProfileKey(viewerMsg);
  if (!normAlias || !profileKey) return null;

  const list = getTipUserMappings();
  const previousSnapshot = JSON.parse(JSON.stringify(list));
  const fields = extractViewerProfileFields(viewerMsg);
  const now = Date.now();

  // Remove this alias from any other viewer first so alias -> profile remains unambiguous
  const cleaned = list
    .map((p) => {
      if (p.profileKey === profileKey || !Array.isArray(p.aliases)) return p;
      const idx = p.aliases.indexOf(normAlias);
      if (idx === -1) return p;
      const nextAliases = p.aliases.filter((_, i) => i !== idx);
      const nextLabels = Array.isArray(p.aliasLabels) ? p.aliasLabels.filter((_, i) => i !== idx) : nextAliases;
      return { ...p, aliases: nextAliases, aliasLabels: nextLabels };
    })
    .filter((p) => Array.isArray(p.aliases) && (p.aliases.length > 0 || p.profileKey === profileKey));

  const existingIdx = cleaned.findIndex((p) => p.profileKey === profileKey);
  let savedProfile;

  if (existingIdx !== -1) {
    const prev = cleaned[existingIdx];
    const hasAlias = prev.aliases.includes(normAlias);
    const nextAliases = hasAlias ? prev.aliases : [...prev.aliases, normAlias];
    const nextLabels = hasAlias
      ? (Array.isArray(prev.aliasLabels) ? prev.aliasLabels : nextAliases)
      : [...(Array.isArray(prev.aliasLabels) ? prev.aliasLabels : prev.aliases), labelAlias || normAlias];

    savedProfile = {
      ...prev,
      ...fields,
      avatarUrl: fields.avatarUrl || prev.avatarUrl || null,
      profileKey,
      aliases: nextAliases,
      aliasLabels: nextLabels,
      updatedAt: now,
    };
    cleaned[existingIdx] = savedProfile;
  } else {
    savedProfile = {
      profileKey,
      ...fields,
      aliases: [normAlias],
      aliasLabels: [labelAlias || normAlias],
      createdAt: now,
      updatedAt: now,
    };
    cleaned.unshift(savedProfile);
  }

  saveTipUserMappings(cleaned);
  return { profile: savedProfile, previousSnapshot };
};

export const rollbackTipUserMapping = (previousSnapshot) => {
  if (!Array.isArray(previousSnapshot)) return;
  saveTipUserMappings(previousSnapshot);
};

export const addAliasToProfile = (profileKey, alias) => {
  const norm = normalizeTipAlias(alias);
  const label = cleanDisplayAlias(alias);
  if (!norm || !profileKey) return;
  const list = getTipUserMappings();
  const next = list
    .map((p) => {
      if (p.profileKey === profileKey) {
        if (p.aliases.includes(norm)) return p;
        return {
          ...p,
          aliases: [...p.aliases, norm],
          aliasLabels: [...(p.aliasLabels || p.aliases), label || norm],
          updatedAt: Date.now(),
        };
      }
      if (!Array.isArray(p.aliases)) return p;
      const idx = p.aliases.indexOf(norm);
      if (idx === -1) return p;
      return {
        ...p,
        aliases: p.aliases.filter((_, i) => i !== idx),
        aliasLabels: (p.aliasLabels || p.aliases).filter((_, i) => i !== idx),
      };
    })
    .filter((p) => Array.isArray(p.aliases) && p.aliases.length > 0);
  saveTipUserMappings(next);
};

export const removeAliasFromProfile = (profileKey, alias) => {
  const norm = normalizeTipAlias(alias);
  if (!norm || !profileKey) return;
  const list = getTipUserMappings();
  const next = list
    .map((p) => {
      if (p.profileKey !== profileKey || !Array.isArray(p.aliases)) return p;
      const idx = p.aliases.indexOf(norm);
      if (idx === -1) return p;
      return {
        ...p,
        aliases: p.aliases.filter((_, i) => i !== idx),
        aliasLabels: (p.aliasLabels || p.aliases).filter((_, i) => i !== idx),
        updatedAt: Date.now(),
      };
    })
    .filter((p) => Array.isArray(p.aliases) && p.aliases.length > 0);
  saveTipUserMappings(next);
};

export const deleteTipUserMapping = (profileKey) => {
  if (!profileKey) return;
  const list = getTipUserMappings().filter((p) => p.profileKey !== profileKey);
  saveTipUserMappings(list);
};

export const clearAllTipUserMappings = () => {
  saveTipUserMappings([]);
};

/**
 * Quickly checks live chat messages & avatar cache to refresh the mapped user's
 * username, display name, DP, and badges before launching an automatic alert.
 */
export const refreshMappedProfileFromLiveChat = (profile, recentMessages = [], avatarCache = null) => {
  if (!profile) return null;

  const targetUser = normalizeTipAlias(profile.username);
  const targetDisplay = normalizeTipAlias(profile.displayName);
  const targetId = profile.userId ? String(profile.userId).trim() : null;
  const targetPlatform = (profile.platform || 'youtube').toLowerCase();

  let matchedMsg = null;
  for (let i = recentMessages.length - 1; i >= 0; i--) {
    const m = recentMessages[i];
    if (!m || m.isSystemEvent) continue;
    if ((m.platform || 'youtube').toLowerCase() !== targetPlatform) continue;
    const mId = m.authorExternalChannelId || m.channelId || m.userId;
    if (targetId && mId && String(mId).trim() === targetId) {
      matchedMsg = m;
      break;
    }
    const mUser = normalizeTipAlias(m.username);
    if (targetUser && mUser && mUser === targetUser) {
      matchedMsg = m;
      break;
    }
    const mDisplay = normalizeTipAlias(m.displayName);
    if (targetDisplay && mDisplay && mDisplay === targetDisplay) {
      matchedMsg = m;
      break;
    }
  }

  let updatedProfile = { ...profile };
  if (matchedMsg) {
    const latest = extractViewerProfileFields(matchedMsg);
    updatedProfile = {
      ...updatedProfile,
      ...latest,
      avatarUrl: latest.avatarUrl || updatedProfile.avatarUrl || null,
      badges: latest.badges.length > 0 ? latest.badges : updatedProfile.badges,
      badgeImages: Object.keys(latest.badgeImages || {}).length > 0 ? latest.badgeImages : updatedProfile.badgeImages,
      updatedAt: Date.now(),
    };
  } else if (avatarCache) {
    const cachedAvatar =
      (targetUser ? avatarCache.get(targetUser) : null) ||
      (targetDisplay ? avatarCache.get(targetDisplay) : null);
    if (cachedAvatar && cachedAvatar !== updatedProfile.avatarUrl) {
      updatedProfile = {
        ...updatedProfile,
        avatarUrl: cachedAvatar,
        updatedAt: Date.now(),
      };
    }
  }

  // Persist refreshed metadata back to saved mapping if changed
  if (
    updatedProfile.avatarUrl !== profile.avatarUrl ||
    updatedProfile.displayName !== profile.displayName ||
    updatedProfile.username !== profile.username ||
    updatedProfile.youtubeRank !== profile.youtubeRank
  ) {
    const list = getTipUserMappings();
    const idx = list.findIndex((p) => p.profileKey === profile.profileKey);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updatedProfile };
      saveTipUserMappings(list);
    }
  }

  // Build synthetic chatter payload ready for handleHighlightMessage
  const syntheticViewerMsg = {
    id: `mapped_${profile.profileKey}_${Date.now()}`,
    platform: updatedProfile.platform || 'youtube',
    userId: updatedProfile.userId || null,
    username: updatedProfile.username || 'viewer',
    displayName: updatedProfile.displayName || updatedProfile.username || 'Viewer',
    avatarUrl: updatedProfile.avatarUrl || null,
    badges: updatedProfile.badges || [],
    badgeImages: updatedProfile.badgeImages || {},
    badgeVersions: updatedProfile.badgeVersions || {},
    isOwner: !!updatedProfile.isOwner,
    isBroadcaster: !!updatedProfile.isBroadcaster,
    isModerator: !!updatedProfile.isModerator,
    isMember: !!updatedProfile.isMember,
    isVerified: !!updatedProfile.isVerified,
    youtubeRank: updatedProfile.youtubeRank || null,
    giftedSubsCount: updatedProfile.giftedSubsCount || null,
    monthsSubscribed: updatedProfile.monthsSubscribed || null,
    channel: updatedProfile.channel || null,
  };

  return { updatedProfile, syntheticViewerMsg };
};
