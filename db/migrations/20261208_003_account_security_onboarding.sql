-- Account security inventory, private recovery hashes, and guide progress.
-- RLS is enabled on every table and all owner access is tied to auth.uid().

CREATE TABLE IF NOT EXISTS public.security_device_sessions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL CHECK (session_id ~ '^[A-Za-z0-9_-]{12,96}$'),
  device_name text NOT NULL,
  os text NOT NULL,
  browser text NOT NULL,
  user_agent text NOT NULL DEFAULT '',
  ip text NOT NULL DEFAULT 'Unavailable',
  location jsonb NOT NULL DEFAULT '{}'::jsonb,
  precise_location jsonb,
  location_source text NOT NULL DEFAULT 'unknown',
  timezone text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT '',
  is_current boolean NOT NULL DEFAULT true,
  is_trusted_device boolean NOT NULL DEFAULT false,
  is_trusted_location boolean NOT NULL DEFAULT false,
  trusted_location_label text,
  last_active timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, session_id)
);
ALTER TABLE public.security_device_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_device_sessions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.security_device_sessions TO authenticated;
DROP POLICY IF EXISTS "Users manage own device inventory" ON public.security_device_sessions;
CREATE POLICY "Users manage own device inventory" ON public.security_device_sessions
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS security_device_sessions_recent_idx
  ON public.security_device_sessions (user_id, last_active DESC);

CREATE TABLE IF NOT EXISTS public.security_question_sets (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  entries jsonb NOT NULL CHECK (jsonb_typeof(entries) = 'array' AND jsonb_array_length(entries) = 3),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.security_question_sets ENABLE ROW LEVEL SECURITY;
-- Answer hashes are never available through PostgREST; trusted API routes verify
-- the Supabase JWT, then use the server-only secret client with an explicit owner filter.
REVOKE ALL ON public.security_question_sets FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.security_question_sets TO service_role;

CREATE TABLE IF NOT EXISTS public.security_recovery_attempts (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz NOT NULL,
  attempt_count integer NOT NULL CHECK (attempt_count > 0),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.security_recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_recovery_attempts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.security_recovery_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.consume_security_recovery_attempts(p_key_hashes text[])
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  item text;
  current_row public.security_recovery_attempts%ROWTYPE;
  now_at timestamptz := now();
  next_count integer;
  next_start timestamptz;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' OR coalesce(array_length(p_key_hashes, 1), 0) NOT BETWEEN 1 AND 5
     OR EXISTS (SELECT 1 FROM unnest(p_key_hashes) AS keys(key_hash) WHERE key_hash !~ '^[a-f0-9]{64}$') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  FOR item IN SELECT DISTINCT key_hash FROM unnest(p_key_hashes) AS keys(key_hash) ORDER BY key_hash LOOP
    PERFORM pg_advisory_xact_lock(hashtext(item));
    SELECT * INTO current_row FROM public.security_recovery_attempts WHERE key_hash = item FOR UPDATE;
    IF FOUND AND current_row.blocked_until > now_at THEN RETURN false; END IF;
  END LOOP;
  FOR item IN SELECT DISTINCT key_hash FROM unnest(p_key_hashes) AS keys(key_hash) ORDER BY key_hash LOOP
    SELECT * INTO current_row FROM public.security_recovery_attempts WHERE key_hash = item FOR UPDATE;
    IF FOUND AND current_row.window_started_at > now_at - interval '15 minutes' THEN
      next_start := current_row.window_started_at;
      next_count := current_row.attempt_count + 1;
    ELSE
      next_start := now_at;
      next_count := 1;
    END IF;
    INSERT INTO public.security_recovery_attempts(key_hash, window_started_at, attempt_count, blocked_until, updated_at)
      VALUES (item, next_start, next_count, CASE WHEN next_count >= 5 THEN now_at + interval '15 minutes' END, now_at)
    ON CONFLICT (key_hash) DO UPDATE SET window_started_at = EXCLUDED.window_started_at,
      attempt_count = EXCLUDED.attempt_count, blocked_until = EXCLUDED.blocked_until, updated_at = EXCLUDED.updated_at;
    IF next_count > 5 THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_security_recovery_attempts(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_security_recovery_attempts(text[]) TO service_role;

CREATE TABLE IF NOT EXISTS public.onboarding_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guide_id text NOT NULL CHECK (length(guide_id) BETWEEN 1 AND 120),
  current_step integer NOT NULL DEFAULT 0 CHECK (current_step >= 0),
  total_steps integer NOT NULL CHECK (total_steps > 0),
  completed_steps integer[] NOT NULL DEFAULT '{}',
  completed boolean NOT NULL DEFAULT false,
  dismissed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, guide_id),
  CHECK (current_step < total_steps)
);
ALTER TABLE public.onboarding_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.onboarding_progress FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_progress TO authenticated;
DROP POLICY IF EXISTS "Users manage own onboarding progress" ON public.onboarding_progress;
CREATE POLICY "Users manage own onboarding progress" ON public.onboarding_progress
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Existing signed-in users receive no blanket access to other users' rows.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS phone_verification_disabled_at timestamptz;

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.role IS DISTINCT FROM OLD.role OR NEW.balance IS DISTINCT FROM OLD.balance
       OR NEW.equity IS DISTINCT FROM OLD.equity OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.phone_verified IS DISTINCT FROM OLD.phone_verified
       OR NEW.phone_verified_at IS DISTINCT FROM OLD.phone_verified_at
       OR NEW.phone_verification_disabled_at IS DISTINCT FROM OLD.phone_verification_disabled_at THEN
      RAISE EXCEPTION 'Sensitive profile fields may only be changed by a trusted server operation';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.security_device_preferences (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id text NOT NULL CHECK (device_id ~ '^[A-Za-z0-9_-]{12,96}$'),
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  browser_permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id)
);
ALTER TABLE public.security_device_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_device_preferences FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.security_device_preferences TO authenticated;
DROP POLICY IF EXISTS "Users manage own security preferences" ON public.security_device_preferences;
CREATE POLICY "Users manage own security preferences" ON public.security_device_preferences
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.account_phone_otp (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  code_hash text NOT NULL CHECK (code_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
ALTER TABLE public.account_phone_otp ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_phone_otp FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_phone_otp TO service_role;
