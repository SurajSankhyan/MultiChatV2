-- Multi Chat App DB (ashezgjtjmtdchkrcuyx):
-- 1) public.users: stores ONLY users who actually log in / sign up on Multi Chat
-- 2) public."Upi Mapping": stores persistent Tip Donor -> Bot Names mappings per creator

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES public.users_data(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  country TEXT,
  avatar_url TEXT,
  channel_id TEXT,
  channel_name TEXT,
  custom_handle TEXT,
  kick_username TEXT,
  kick_channel_id TEXT,
  kick_chatroom_id TEXT,
  kick_connected BOOLEAN DEFAULT false,
  is_banned BOOLEAN DEFAULT false,
  first_login_at TIMESTAMPTZ DEFAULT NOW(),
  last_login_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_multichat_users_email ON public.users(email);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own multichat user row" ON public.users;
CREATE POLICY "Users can view own multichat user row" ON public.users
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can insert own multichat user row" ON public.users;
CREATE POLICY "Users can insert own multichat user row" ON public.users
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own multichat user row" ON public.users;
CREATE POLICY "Users can update own multichat user row" ON public.users
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

GRANT SELECT, INSERT, UPDATE ON TABLE public.users TO authenticated;
GRANT ALL ON TABLE public.users TO service_role;

CREATE TABLE IF NOT EXISTS public."Upi Mapping" (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.users_data(id) ON DELETE CASCADE,
  profile_key TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'youtube',
  "channel url" TEXT,
  channel_id TEXT,
  username TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  "Bot Names" TEXT[] NOT NULL DEFAULT '{}'::text[],
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_upi_mapping_user_profile UNIQUE (user_id, profile_key)
);

CREATE INDEX IF NOT EXISTS idx_upi_mapping_user_id ON public."Upi Mapping"(user_id);

ALTER TABLE public."Upi Mapping" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own Upi Mapping rows" ON public."Upi Mapping";
CREATE POLICY "Users can view own Upi Mapping rows" ON public."Upi Mapping"
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own Upi Mapping rows" ON public."Upi Mapping";
CREATE POLICY "Users can insert own Upi Mapping rows" ON public."Upi Mapping"
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own Upi Mapping rows" ON public."Upi Mapping";
CREATE POLICY "Users can update own Upi Mapping rows" ON public."Upi Mapping"
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own Upi Mapping rows" ON public."Upi Mapping";
CREATE POLICY "Users can delete own Upi Mapping rows" ON public."Upi Mapping"
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."Upi Mapping" TO authenticated;
GRANT ALL ON TABLE public."Upi Mapping" TO service_role;
