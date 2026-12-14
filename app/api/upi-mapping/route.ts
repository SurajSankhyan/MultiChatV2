import { NextResponse } from 'next/server';
import { createAuthClient, createClient } from '@/utils/supabase/server';

interface IncomingProfilePayload {
  profileKey: string;
  platform?: string;
  channelUrl?: string | null;
  userId?: string | null;
  username?: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  aliases?: string[];
  aliasLabels?: string[];
  badges?: string[];
  badgeImages?: Record<string, string>;
  badgeVersions?: Record<string, string>;
  isOwner?: boolean;
  isBroadcaster?: boolean;
  isModerator?: boolean;
  isMember?: boolean;
  isVerified?: boolean;
  youtubeRank?: unknown;
  giftedSubsCount?: number | null;
  monthsSubscribed?: number | null;
  channel?: string | null;
}

function toDbRow(profile: IncomingProfilePayload, authUserId: string) {
  const botNames =
    Array.isArray(profile.aliasLabels) && profile.aliasLabels.length > 0
      ? profile.aliasLabels.map((s) => String(s).trim()).filter(Boolean)
      : Array.isArray(profile.aliases)
        ? profile.aliases.map((s) => String(s).trim()).filter(Boolean)
        : [];

  return {
    user_id: authUserId,
    profile_key: String(profile.profileKey).trim(),
    platform: String(profile.platform || 'youtube').toLowerCase(),
    'channel url': profile.channelUrl || null,
    channel_id: profile.userId || null,
    username: String(profile.username || 'viewer').trim() || 'viewer',
    display_name: profile.displayName || profile.username || 'Viewer',
    avatar_url: profile.avatarUrl || null,
    'Bot Names': botNames,
    metadata: {
      badges: Array.isArray(profile.badges) ? profile.badges : [],
      badgeImages: profile.badgeImages || {},
      badgeVersions: profile.badgeVersions || {},
      isOwner: Boolean(profile.isOwner),
      isBroadcaster: Boolean(profile.isBroadcaster),
      isModerator: Boolean(profile.isModerator),
      isMember: Boolean(profile.isMember),
      isVerified: Boolean(profile.isVerified),
      youtubeRank: profile.youtubeRank ?? null,
      giftedSubsCount: profile.giftedSubsCount ?? null,
      monthsSubscribed: profile.monthsSubscribed ?? null,
      channel: profile.channel ?? null,
    },
    updated_at: new Date().toISOString(),
  };
}

export async function GET() {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user },
      error: authErr,
    } = await authClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const appClient = await createClient();
    const { data: rows, error } = await appClient
      .from('Upi Mapping')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ rows: rows || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user },
      error: authErr,
    } = await authClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      profile?: IncomingProfilePayload;
      profiles?: IncomingProfilePayload[];
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const appClient = await createClient();

    if (body.action === 'replaceAll') {
      const safeList = Array.isArray(body.profiles)
        ? body.profiles.filter((p) => p?.profileKey)
        : [];
      const keepKeys = new Set(safeList.map((p) => p.profileKey));

      const { data: existingRows, error: fetchErr } = await appClient
        .from('Upi Mapping')
        .select('profile_key')
        .eq('user_id', user.id);

      if (fetchErr) {
        return NextResponse.json({ error: fetchErr.message }, { status: 500 });
      }

      const toDelete = (existingRows || [])
        .map((r: { profile_key?: string }) => r.profile_key)
        .filter((k): k is string => Boolean(k && !keepKeys.has(k)));

      if (toDelete.length > 0) {
        const { error: delErr } = await appClient
          .from('Upi Mapping')
          .delete()
          .eq('user_id', user.id)
          .in('profile_key', toDelete);

        if (delErr) {
          return NextResponse.json({ error: delErr.message }, { status: 500 });
        }
      }

      if (safeList.length > 0) {
        const payload = safeList.map((p) => toDbRow(p, user.id));
        const { error: upsertErr } = await appClient
          .from('Upi Mapping')
          .upsert(payload, { onConflict: 'user_id,profile_key' });

        if (upsertErr) {
          return NextResponse.json({ error: upsertErr.message }, { status: 500 });
        }
      }

      return NextResponse.json({ ok: true, count: safeList.length });
    }

    const listToUpsert = Array.isArray(body.profiles)
      ? body.profiles.filter((p) => p?.profileKey)
      : body.profile?.profileKey
        ? [body.profile]
        : [];

    if (listToUpsert.length === 0) {
      return NextResponse.json({ error: 'Missing profileKey' }, { status: 400 });
    }

    const payload = listToUpsert.map((p) => toDbRow(p, user.id));
    const { data, error } = await appClient
      .from('Upi Mapping')
      .upsert(payload, { onConflict: 'user_id,profile_key' })
      .select('id, profile_key');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, rows: data || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user },
      error: authErr,
    } = await authClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const url = new URL(request.url);
    const profileKeyParam = url.searchParams.get('profileKey');
    const clearAllParam = url.searchParams.get('all') === 'true';

    const appClient = await createClient();

    if (clearAllParam) {
      const { error } = await appClient
        .from('Upi Mapping')
        .delete()
        .eq('user_id', user.id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (!profileKeyParam) {
      return NextResponse.json({ error: 'Missing profileKey' }, { status: 400 });
    }

    const { error } = await appClient
      .from('Upi Mapping')
      .delete()
      .eq('user_id', user.id)
      .eq('profile_key', profileKeyParam);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
