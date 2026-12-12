import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ ok: true, deleted: false });
    }

    const { data: existingUser } = await supabase
      .from('users')
      .select('username')
      .eq('id', user.id)
      .maybeSingle();

    const hasMetadataUsername = Boolean(
      user.user_metadata?.username && String(user.user_metadata.username).trim()
    );
    const hasCompletedDbProfile = Boolean(
      existingUser?.username && String(existingUser.username).trim()
    );

    if (hasMetadataUsername || hasCompletedDbProfile) {
      return NextResponse.json({ ok: true, deleted: false });
    }

    const { error: rpcError } = await supabase.rpc('delete_current_user');
    if (rpcError) {
      console.error('[cancel-incomplete] delete_current_user RPC error:', rpcError.message);
      await supabase.from('users').delete().eq('id', user.id);
    }

    await supabase.auth.signOut();

    return NextResponse.json({ ok: true, deleted: !rpcError });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[cancel-incomplete] Error:', message);
    return NextResponse.json({ ok: false, error: 'Failed to cancel signup' }, { status: 500 });
  }
}
