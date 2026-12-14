-- SQL Migration Script: public."Kick" table in Multi Chat App DB (ashezgjtjmtdchkrcuyx)
-- Linked directly to synced public.users_data(id) with strict auth.uid() RLS

CREATE TABLE IF NOT EXISTS public."Kick" (
    id UUID PRIMARY KEY REFERENCES public.users_data(id) ON DELETE CASCADE,
    email TEXT,
    username TEXT UNIQUE,
    channel_id TEXT,
    chatroom_id TEXT,
    avatar_url TEXT,
    kick_access_token TEXT,
    kick_refresh_token TEXT,
    kick_cookie TEXT,
    is_connected BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kick_email ON public."Kick"(email);
CREATE INDEX IF NOT EXISTS idx_kick_username ON public."Kick"(username);

ALTER TABLE public."Kick" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read/write on Kick" ON public."Kick";
DROP POLICY IF EXISTS "Users can view own Kick row" ON public."Kick";
CREATE POLICY "Users can view own Kick row" ON public."Kick"
    FOR SELECT TO authenticated
    USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can insert own Kick row" ON public."Kick";
CREATE POLICY "Users can insert own Kick row" ON public."Kick"
    FOR INSERT TO authenticated
    WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own Kick row" ON public."Kick";
CREATE POLICY "Users can update own Kick row" ON public."Kick"
    FOR UPDATE TO authenticated
    USING ((select auth.uid()) = id)
    WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can delete own Kick row" ON public."Kick";
CREATE POLICY "Users can delete own Kick row" ON public."Kick"
    FOR DELETE TO authenticated
    USING ((select auth.uid()) = id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."Kick" TO authenticated;
GRANT ALL ON TABLE public."Kick" TO service_role;
