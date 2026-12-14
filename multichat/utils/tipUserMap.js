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

export const buildViewerChannelUrl = (viewer) => {
  if (!viewer) return '';
  if (viewer.channelUrl) return viewer.channelUrl;
  const platform = (viewer.platform || 'youtube').toLowerCase();
  const rawId = viewer.authorExternalChannelId || viewer.channelId || viewer.userId || '';
  const cleanUser = (viewer.username || viewer.displayName || '').replace(/^@+/, '').trim();

  if (platform === 'youtube') {
    if (rawId && String(rawId).startsWith('UC')) {
      return `https://www.youtube.com/channel/${String(rawId).trim()}`;
    }
    return cleanUser ? `https://www.youtube.com/@${encodeURIComponent(cleanUser)}` : '';
  }
  if (platform === 'kick') {
    const slug = cleanUser.toLowerCase();
    return slug ? `https://kick.com/${encodeURIComponent(slug)}` : '';
  }
  if (platform === 'twitch') {
    const slug = cleanUser.toLowerCase();
    return slug ? `https://www.twitch.tv/${encodeURIComponent(slug)}` : '';
  }
  return '';
};

const toCloudUpiMappingRow = (profile, authUserId) => {
  const botNames =
    Array.isArray(profile.aliasLabels) && profile.aliasLabels.length > 0
      ? profile.aliasLabels
      : Array.isArray(profile.aliases)
        ? profile.aliases
        : [];
  const channelUrl = buildViewerChannelUrl(profile);

  return {
    user_id: authUserId,
    profile_key: profile.profileKey,
    platform: (profile.platform || 'youtube').toLowerCase(),
    'channel url': channelUrl || null,
    channel_id: profile.userId || null,
    username: profile.username || 'viewer',
    display_name: profile.displayName || profile.username || 'Viewer',
    avatar_url: profile.avatarUrl || null,
    'Bot Names': botNames,
    metadata: {
      badges: Array.isArray(profile.badges) ? profile.badges : [],
      badgeImages: profile.badgeImages || {},
      badgeVersions: profile.badgeVersions || {},
      isOwner: !!profile.isOwner,
      isBroadcaster: !!profile.isBroadcaster,
      isModerator: !!profile.isModerator,
      isMember: !!profile.isMember,
      isVerified: !!profile.isVerified,
      youtubeRank: profile.youtubeRank || null,
      giftedSubsCount: profile.giftedSubsCount || null,
      monthsSubscribed: profile.monthsSubscribed || null,
      channel: profile.channel || null,
    },
    updated_at: new Date().toISOString(),
  };
};

const fromCloudUpiMappingRow = (row) => {
  if (!row || !row.profile_key) return null;
  const rawLabels = Array.isArray(row['Bot Names']) ? row['Bot Names'] : [];
  const cleanLabels = rawLabels.map((l) => cleanDisplayAlias(String(l))).filter(Boolean);
  const normAliases = Array.from(new Set(cleanLabels.map((l) => normalizeTipAlias(l)).filter(Boolean)));
  const meta = row.metadata && typeof row.metadata === 'object' ? row.metadata : {};

  return {
    profileKey: row.profile_key,
    platform: (row.platform || 'youtube').toLowerCase(),
    channelUrl: row['channel url'] || buildViewerChannelUrl({ platform: row.platform, userId: row.channel_id, username: row.username }),
    userId: row.channel_id || null,
    username: row.username || 'viewer',
    displayName: row.display_name || row.username || 'Viewer',
    avatarUrl: row.avatar_url || null,
    badges: Array.isArray(meta.badges) ? meta.badges : [],
    badgeImages: meta.badgeImages || {},
    badgeVersions: meta.badgeVersions || {},
    isOwner: !!meta.isOwner,
    isBroadcaster: !!meta.isBroadcaster,
    isModerator: !!meta.isModerator,
    isMember: !!meta.isMember,
    isVerified: !!meta.isVerified,
    youtubeRank: meta.youtubeRank || null,
    giftedSubsCount: meta.giftedSubsCount || null,
    monthsSubscribed: meta.monthsSubscribed || null,
    channel: meta.channel || null,
    aliases: normAliases,
    aliasLabels: cleanLabels.length === normAliases.length ? cleanLabels : normAliases,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  };
};

const getAuthenticatedCloudContext = async () => {
  if (typeof window === 'undefined') return null;
  try {
    const { createAuthClient, createClient, getMultiChatAccessToken } = await import('@/utils/supabase/client');
    const { parseJwtPayload } = await import('@/utils/supabase/swapToken');
    const token = await getMultiChatAccessToken();
    if (!token) return null;

    let userId = parseJwtPayload(token)?.sub || null;
    if (!userId) {
      const authClient = createAuthClient();
      const { data: { session } } = await authClient.auth.getSession();
      userId = session?.user?.id || null;
    }
    if (!userId) return null;
    return { appClient: createClient(), userId };
  } catch {
    return null;
  }
};

const apiSyncUpiMapping = async (method, body = null, query = '') => {
  if (typeof window === 'undefined') return { ok: false, error: 'SSR unavailable' };
  try {
    const res = await fetch(`/api/upi-mapping${query}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = json?.error || `HTTP ${res.status}`;
      return { ok: false, status: res.status, error: errMsg, data: json };
    }
    return { ok: true, status: res.status, data: json };
  } catch (e) {
    return { ok: false, error: e?.message || 'Network error' };
  }
};

const syncUpsertCloudProfiles = async (profiles) => {
  const safeProfiles = (Array.isArray(profiles) ? profiles : [profiles]).filter((p) => p?.profileKey);
  if (safeProfiles.length === 0) return { ok: true, error: null };

  const ctx = await getAuthenticatedCloudContext();
  if (ctx) {
    try {
      const payload = safeProfiles.map((p) => toCloudUpiMappingRow(p, ctx.userId));
      const { error } = await ctx.appClient
        .from('Upi Mapping')
        .upsert(payload, { onConflict: 'user_id,profile_key' });

      if (!error) {
        return { ok: true, error: null };
      }
      console.warn('[TipUserMap] Direct cloud upsert failed, retrying via API:', error.message);
    } catch (e) {
      console.warn('[TipUserMap] Direct cloud upsert threw, retrying via API:', e?.message || e);
    }
  }

  const fallbackRes = await apiSyncUpiMapping('POST', { action: 'upsert', profiles: safeProfiles });
  if (!fallbackRes.ok && fallbackRes.status !== 401) {
    console.warn('[TipUserMap] Cloud upsert error:', fallbackRes.error);
  }
  return { ok: fallbackRes.ok, error: fallbackRes.status === 401 ? 'Not signed in' : fallbackRes.error || null };
};

const syncUpsertCloudProfile = async (profile) => syncUpsertCloudProfiles(profile ? [profile] : []);

const syncDeleteCloudProfile = async (profileKey) => {
  if (!profileKey) return { ok: true, error: null };
  const ctx = await getAuthenticatedCloudContext();
  if (ctx) {
    try {
      const { error } = await ctx.appClient
        .from('Upi Mapping')
        .delete()
        .eq('user_id', ctx.userId)
        .eq('profile_key', profileKey);

      if (!error) {
        return { ok: true, error: null };
      }
      console.warn('[TipUserMap] Direct cloud delete failed, retrying via API:', error.message);
    } catch (e) {
      console.warn('[TipUserMap] Direct cloud delete threw, retrying via API:', e?.message || e);
    }
  }

  const fallbackRes = await apiSyncUpiMapping('DELETE', null, `?profileKey=${encodeURIComponent(profileKey)}`);
  if (!fallbackRes.ok && fallbackRes.status !== 401) {
    console.warn('[TipUserMap] Cloud delete error:', fallbackRes.error);
  }
  return { ok: fallbackRes.ok, error: fallbackRes.status === 401 ? 'Not signed in' : fallbackRes.error || null };
};

const syncReplaceAllCloudMappings = async (list) => {
  const safeList = Array.isArray(list) ? list.filter((p) => p?.profileKey) : [];
  const ctx = await getAuthenticatedCloudContext();
  if (ctx) {
    try {
      const keepKeys = new Set(safeList.map((p) => p.profileKey));
      const { data: existingRows, error: selectErr } = await ctx.appClient
        .from('Upi Mapping')
        .select('profile_key')
        .eq('user_id', ctx.userId);

      if (selectErr) throw selectErr;

      const toDelete = (existingRows || [])
        .map((r) => r.profile_key)
        .filter((k) => k && !keepKeys.has(k));

      if (toDelete.length > 0) {
        const { error: deleteErr } = await ctx.appClient
          .from('Upi Mapping')
          .delete()
          .eq('user_id', ctx.userId)
          .in('profile_key', toDelete);
        if (deleteErr) throw deleteErr;
      }

      if (safeList.length > 0) {
        const payload = safeList.map((p) => toCloudUpiMappingRow(p, ctx.userId));
        const { error: upsertErr } = await ctx.appClient
          .from('Upi Mapping')
          .upsert(payload, { onConflict: 'user_id,profile_key' });
        if (upsertErr) throw upsertErr;
      }

      return { ok: true, error: null };
    } catch (e) {
      console.warn('[TipUserMap] Direct cloud full sync failed, retrying via API:', e?.message || e);
    }
  }

  const fallbackRes = await apiSyncUpiMapping('POST', { action: 'replaceAll', profiles: safeList });
  if (!fallbackRes.ok && fallbackRes.status !== 401) {
    console.warn('[TipUserMap] Cloud full sync error:', fallbackRes.error);
  }
  return { ok: fallbackRes.ok, error: fallbackRes.status === 401 ? 'Not signed in' : fallbackRes.error || null };
};

export const loadTipUserMappingsFromCloud = async (explicitUserId = null) => {
  if (typeof window === 'undefined') return getTipUserMappings();
  try {
    const { createAuthClient, createClient, getMultiChatAccessToken } = await import('@/utils/supabase/client');
    const { parseJwtPayload } = await import('@/utils/supabase/swapToken');

    let rows = null;
    const token = await getMultiChatAccessToken();
    let userId = explicitUserId || (token ? parseJwtPayload(token)?.sub : null) || null;
    if (!userId) {
      const { data: { session } } = await createAuthClient().auth.getSession();
      userId = session?.user?.id || null;
    }

    if (token && userId) {
      const appClient = createClient();
      const { data, error } = await appClient
        .from('Upi Mapping')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        rows = data;
      } else if (error) {
        console.warn('[TipUserMap] Direct cloud load failed, retrying via API:', error.message);
      }
    }

    if (!rows) {
      const fallbackRes = await apiSyncUpiMapping('GET');
      if (!fallbackRes.ok) {
        if (fallbackRes.status !== 401) {
          console.warn('[TipUserMap] Cloud load note:', fallbackRes.error);
        }
        return getTipUserMappings();
      }
      rows = Array.isArray(fallbackRes.data?.rows) ? fallbackRes.data.rows : [];
    }

    const cloudList = rows.map(fromCloudUpiMappingRow).filter(Boolean);
    const localList = getTipUserMappings();

    // Merge local and cloud by profileKey without losing unsynced local additions
    const mergedMap = new Map();
    for (const item of cloudList) {
      mergedMap.set(item.profileKey, item);
    }
    const localAdditions = [];
    for (const localItem of localList) {
      if (!localItem?.profileKey) continue;
      if (!mergedMap.has(localItem.profileKey)) {
        const normalizedLocal = {
          ...localItem,
          channelUrl: localItem.channelUrl || buildViewerChannelUrl(localItem),
        };
        mergedMap.set(localItem.profileKey, normalizedLocal);
        localAdditions.push(normalizedLocal);
      }
    }

    const merged = Array.from(mergedMap.values());
    saveTipUserMappings(merged);

    if (localAdditions.length > 0) {
      await syncUpsertCloudProfiles(localAdditions);
    }
    return merged;
  } catch (e) {
    console.warn('[TipUserMap] Failed loading cloud mappings:', e?.message || e);
    return getTipUserMappings();
  }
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

const extractViewerProfileFields = (viewerMsg) => {
  const fields = {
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
  };
  return { ...fields, channelUrl: viewerMsg.channelUrl || buildViewerChannelUrl(fields) };
};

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
  const removedKeys = [];
  const modifiedOtherProfiles = [];
  const cleaned = list
    .map((p) => {
      if (p.profileKey === profileKey || !Array.isArray(p.aliases)) return p;
      const idx = p.aliases.indexOf(normAlias);
      if (idx === -1) return p;
      const nextAliases = p.aliases.filter((_, i) => i !== idx);
      const nextLabels = Array.isArray(p.aliasLabels) ? p.aliasLabels.filter((_, i) => i !== idx) : nextAliases;
      const updatedOther = { ...p, aliases: nextAliases, aliasLabels: nextLabels, updatedAt: now };
      if (nextAliases.length > 0) {
        modifiedOtherProfiles.push(updatedOther);
      } else {
        removedKeys.push(p.profileKey);
      }
      return updatedOther;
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
  const syncPromise = (async () => {
    const upsertRes = await syncUpsertCloudProfiles([savedProfile, ...modifiedOtherProfiles]);
    for (const rk of removedKeys) {
      await syncDeleteCloudProfile(rk);
    }
    return upsertRes;
  })();
  return { profile: savedProfile, previousSnapshot, syncPromise };
};

export const rollbackTipUserMapping = (previousSnapshot) => {
  if (!Array.isArray(previousSnapshot)) return;
  saveTipUserMappings(previousSnapshot);
  return syncReplaceAllCloudMappings(previousSnapshot);
};

export const addAliasToProfile = (profileKey, alias) => {
  const norm = normalizeTipAlias(alias);
  const label = cleanDisplayAlias(alias);
  if (!norm || !profileKey) return;
  const list = getTipUserMappings();
  const changedProfiles = [];
  const removedKeys = [];
  const next = list
    .map((p) => {
      if (p.profileKey === profileKey) {
        if (p.aliases.includes(norm)) return p;
        const updated = {
          ...p,
          aliases: [...p.aliases, norm],
          aliasLabels: [...(p.aliasLabels || p.aliases), label || norm],
          updatedAt: Date.now(),
        };
        changedProfiles.push(updated);
        return updated;
      }
      if (!Array.isArray(p.aliases)) return p;
      const idx = p.aliases.indexOf(norm);
      if (idx === -1) return p;
      const nextAliases = p.aliases.filter((_, i) => i !== idx);
      const updatedOther = {
        ...p,
        aliases: nextAliases,
        aliasLabels: (p.aliasLabels || p.aliases).filter((_, i) => i !== idx),
        updatedAt: Date.now(),
      };
      if (nextAliases.length > 0) {
        changedProfiles.push(updatedOther);
      } else {
        removedKeys.push(p.profileKey);
      }
      return updatedOther;
    })
    .filter((p) => Array.isArray(p.aliases) && p.aliases.length > 0);
  saveTipUserMappings(next);
  return (async () => {
    const upsertRes = await syncUpsertCloudProfiles(changedProfiles);
    for (const rk of removedKeys) {
      await syncDeleteCloudProfile(rk);
    }
    return upsertRes;
  })();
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
  const remaining = next.find((p) => p.profileKey === profileKey);
  if (remaining) {
    syncUpsertCloudProfile(remaining);
  } else {
    syncDeleteCloudProfile(profileKey);
  }
};

export const deleteTipUserMapping = (profileKey) => {
  if (!profileKey) return;
  const list = getTipUserMappings().filter((p) => p.profileKey !== profileKey);
  saveTipUserMappings(list);
  syncDeleteCloudProfile(profileKey);
};

export const clearAllTipUserMappings = () => {
  saveTipUserMappings([]);
  syncReplaceAllCloudMappings([]);
};

export const parseViewerChannelUrlInput = (rawUrl) => {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  if (host === 'youtube.com' || host === 'youtu.be') {
    const first = decodeURIComponent(segments[0]);
    if (first === 'channel' && segments[1]) {
      const ucId = decodeURIComponent(segments[1]);
      return {
        platform: 'youtube',
        channelId: ucId,
        username: ucId,
        displayName: ucId,
        channelUrl: `https://www.youtube.com/channel/${ucId}`,
      };
    }
    if ((first === 'c' || first === 'user') && segments[1]) {
      const slug = decodeURIComponent(segments[1]).replace(/^@+/, '');
      return {
        platform: 'youtube',
        channelId: null,
        username: slug,
        displayName: slug,
        channelUrl: `https://www.youtube.com/${first}/${encodeURIComponent(slug)}`,
      };
    }
    const clean = first.replace(/^@+/, '');
    if (!clean) return null;
    return {
      platform: 'youtube',
      channelId: null,
      username: clean,
      displayName: clean,
      channelUrl: `https://www.youtube.com/@${encodeURIComponent(clean)}`,
    };
  }

  if (host === 'kick.com') {
    const slug = decodeURIComponent(segments[0]).replace(/^@+/, '').toLowerCase();
    if (!slug) return null;
    return {
      platform: 'kick',
      channelId: null,
      username: slug,
      displayName: slug,
      channelUrl: `https://kick.com/${encodeURIComponent(slug)}`,
    };
  }

  if (host === 'twitch.tv' || host === 'clips.twitch.tv') {
    const slug = decodeURIComponent(segments[0]).replace(/^@+/, '').toLowerCase();
    if (!slug) return null;
    return {
      platform: 'twitch',
      channelId: null,
      username: slug,
      displayName: slug,
      channelUrl: `https://www.twitch.tv/${encodeURIComponent(slug)}`,
    };
  }

  return null;
};

export const createManualTipMapping = (alias, resolvedOrUrl) => {
  const parsed =
    typeof resolvedOrUrl === 'string'
      ? parseViewerChannelUrlInput(resolvedOrUrl)
      : resolvedOrUrl;
  if (!parsed || !alias?.trim()) return null;

  const syntheticViewer = {
    platform: parsed.platform || 'youtube',
    authorExternalChannelId: parsed.channelId || null,
    userId: parsed.channelId || null,
    username: parsed.username || parsed.displayName || 'viewer',
    displayName: parsed.displayName || parsed.username || 'Viewer',
    avatarUrl: parsed.avatarUrl || null,
    channelUrl: parsed.channelUrl || buildViewerChannelUrl(parsed),
  };

  return upsertTipUserMapping(alias, syntheticViewer);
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
      badges: Array.isArray(latest.badges) ? latest.badges : [],
      badgeImages: latest.badgeImages || {},
      badgeVersions: latest.badgeVersions || {},
      updatedAt: Date.now(),
    };
  } else if (avatarCache) {
    const cachedAvatar =
      (targetUser ? avatarCache.get(`${targetPlatform}:${targetUser}`) || avatarCache.get(targetUser) : null) ||
      (targetDisplay ? avatarCache.get(`${targetPlatform}:${targetDisplay}`) || avatarCache.get(targetDisplay) : null);
    if (cachedAvatar && cachedAvatar !== updatedProfile.avatarUrl) {
      updatedProfile = {
        ...updatedProfile,
        avatarUrl: cachedAvatar,
        updatedAt: Date.now(),
      };
    }
  }

  // Persist refreshed metadata back to saved mapping if changed
  const badgesChanged =
    JSON.stringify(updatedProfile.badges || []) !== JSON.stringify(profile.badges || []);
  if (
    updatedProfile.avatarUrl !== profile.avatarUrl ||
    updatedProfile.displayName !== profile.displayName ||
    updatedProfile.username !== profile.username ||
    updatedProfile.userId !== profile.userId ||
    updatedProfile.youtubeRank !== profile.youtubeRank ||
    updatedProfile.isMember !== profile.isMember ||
    updatedProfile.isModerator !== profile.isModerator ||
    updatedProfile.isVerified !== profile.isVerified ||
    badgesChanged
  ) {
    updatedProfile.channelUrl = updatedProfile.channelUrl || buildViewerChannelUrl(updatedProfile);
    const list = getTipUserMappings();
    const idx = list.findIndex((p) => p.profileKey === profile.profileKey);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updatedProfile };
      saveTipUserMappings(list);
      syncUpsertCloudProfile(list[idx]);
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
