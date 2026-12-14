import { NextResponse } from 'next/server';
import { createAuthClient } from '@/utils/supabase/server';
import { MULTICHAT_TOKEN_COOKIE } from '@/utils/supabase/swapToken';

export async function POST() {
  try {
    const authSupabase = await createAuthClient();
    const {
      data: { user },
      error: userError,
    } = await authSupabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ ok: true, deleted: false });
    }

    const { data: existingUser } = await authSupabase
      .from('users')
      .select('username, country')
      .eq('id', user.id)
      .maybeSingle();

    const hasMetadataUsername = Boolean(
      user.user_metadata?.username && String(user.user_metadata.username).trim()
    );
    const hasCompletedDbProfile = Boolean(
      existingUser?.username &&
        String(existingUser.username).trim() &&
        existingUser?.country &&
        String(existingUser.country).trim()
    );

    // Safety guard: only delete accounts that have NOT completed signup
    if (hasMetadataUsername || hasCompletedDbProfile) {
      return NextResponse.json({ ok: true, deleted: false });
    }

    const { error: rpcError } = await authSupabase.rpc('delete_current_user');
    if (rpcError) {
      console.error('[cancel-incomplete] delete_current_user RPC error:', rpcError.message);
      await authSupabase.from('users').delete().eq('id', user.id);
    }

    await authSupabase.auth.signOut();

    const response = NextResponse.json({ ok: true, deleted: !rpcError });
    response.cookies.set(MULTICHAT_TOKEN_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[cancel-incomplete] Error:', message);
    return NextResponse.json({ ok: false, error: 'Failed to cancel signup' }, { status: 500 });
  }
}
