export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { createAuthClient, createClient as createAppServerClient } from '@/utils/supabase/server';

export async function GET() {
  try {
    const authClient = await createAuthClient();
    const {
      data: { user },
      error: authErr,
    } = await authClient.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ success: true, channels: [] });
    }

    const appClient = await createAppServerClient();
    const { data: rows, error } = await appClient
      .from('Youtube')
      .select('id, channel_id, custom_handle, channel_name, avatar_url')
      .eq('id', user.id);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const channels = (rows || []).map((r: {
      id: string;
      channel_id?: string | null;
      custom_handle?: string | null;
      channel_name?: string | null;
      avatar_url?: string | null;
    }) => ({
      id: r.id,
      channelId: r.channel_id || null,
      handle: r.custom_handle || r.channel_name || null,
      name: r.channel_name || r.custom_handle || null,
      avatarUrl: r.avatar_url || null,
    }));

    return NextResponse.json({ success: true, channels });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : 'Internal server error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
