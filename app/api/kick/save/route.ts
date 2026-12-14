import { NextResponse } from 'next/server';
import { createClient as createAppServerClient, createAuthClient } from '@/utils/supabase/server';
import { asSupabase as serviceFallbackSupabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user: authUser },
    } = await authClient.auth.getUser().catch(() => ({ data: { user: null } }));

    if (!authUser?.id) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const supabase = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? serviceFallbackSupabase
      : await createAppServerClient();

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const { username, accessToken, refreshToken, avatarUrl, channelId, chatroomId } = body;

    const matchedUserId = authUser.id;
    const targetEmailClean = (authUser.email || body.email || '').trim().toLowerCase();

    if (!targetEmailClean) {
      return NextResponse.json({ error: 'Missing email' }, { status: 400 });
    }

    const cleanName = (username || 'kick_user').toLowerCase().replace(/^@+/, '').trim();
    let finalAvatar = avatarUrl || '';

    // Fetch real profile_pic from Kick channels v2 API if missing or placeholder
    if (!finalAvatar || finalAvatar.includes('default-avatar-1.webp')) {
      try {
        const res = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(cleanName)}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/122.0.0.0',
            'Accept': 'application/json'
          }
        });
        if (res.ok) {
          const chData = await res.json();
          if (chData?.user?.profile_pic) {
            finalAvatar = chData.user.profile_pic;
          }
        }
      } catch {}
    }

    const kickPayload: Record<string, unknown> = {
      id: matchedUserId,
      email: targetEmailClean,
      username: username || cleanName,
      channel_id: channelId || cleanName,
      chatroom_id: chatroomId || cleanName,
      avatar_url: finalAvatar,
      kick_access_token: accessToken || '',
      is_connected: true,
      updated_at: new Date().toISOString()
    };

    if (refreshToken) {
      kickPayload.kick_refresh_token = refreshToken;
    }

    const { error: upsertErr } = await supabase.from('Kick').upsert(kickPayload, { onConflict: 'id' });
    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, avatarUrl: finalAvatar });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[Kick Save API] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
