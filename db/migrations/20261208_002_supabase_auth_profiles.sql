-- Profile synchronization and RLS for Supabase Auth registrations.
-- Additive migration; existing rows and financial values are preserved.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'personal',
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS referred_by text,
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS legal_acceptance jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS profile_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_type_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_type_check
      CHECK (account_type IN ('personal', 'corporate'));
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_unique
  ON public.profiles (referral_code) WHERE referral_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (
    (auth.jwt() ->> 'email_verified') = 'true'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) IN
      ('macos8388@gmail.com', 'gmaina424@gmail.com', 'sokkosasa@gmail.com', 'bonfacewana3072@gmail.com')
  ) OR EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'Admin'
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.role IS DISTINCT FROM OLD.role OR NEW.balance IS DISTINCT FROM OLD.balance
       OR NEW.equity IS DISTINCT FROM OLD.equity
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Sensitive profile fields may only be changed by an administrator';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_sensitive_updates ON public.profiles;
CREATE TRIGGER guard_profile_sensitive_updates BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_updates();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  meta jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
  full_name_value text := nullif(trim(coalesce(meta->>'full_name', '')), '');
  first_name_value text := nullif(trim(coalesce(meta->>'first_name', '')), '');
  last_name_value text := nullif(trim(coalesce(meta->>'last_name', '')), '');
  account_type_value text := CASE WHEN meta->>'account_type' = 'corporate' THEN 'corporate' ELSE 'personal' END;
BEGIN
  IF first_name_value IS NULL AND full_name_value IS NOT NULL THEN
    first_name_value := split_part(full_name_value, ' ', 1);
  END IF;
  IF last_name_value IS NULL AND full_name_value IS NOT NULL THEN
    last_name_value := nullif(trim(substr(full_name_value, length(split_part(full_name_value, ' ', 1)) + 1)), '');
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, first_name, last_name, phone, country, photo_url,
    role, balance, equity, verification_status, account_type, company_name,
    referred_by, referral_code, legal_acceptance, currency, language, timezone,
    alert_preferences, profile_completed, created_at, updated_at
  ) VALUES (
    NEW.id, lower(NEW.email), coalesce(full_name_value, ''), coalesce(first_name_value, ''),
    coalesce(last_name_value, ''), nullif(meta->>'phone', ''), nullif(meta->>'country', ''),
    nullif(meta->>'avatar_url', ''), 'Trader', 0, 0, 'Not Verified', account_type_value,
    CASE WHEN account_type_value = 'corporate' THEN nullif(trim(meta->>'company_name'), '') END,
    nullif(trim(meta->>'referral_code'), ''),
    'VRB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    coalesce(meta->'legal_acceptance', '{}'::jsonb), 'USD', 'ENGLISH', 'UTC+0',
    '{"newTrades":true,"withdrawSuccess":true,"securityAlerts":true,"systemStatus":true}'::jsonb,
    false, coalesce(NEW.created_at, now()), now()
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admin full access" ON public.profiles;
DROP POLICY IF EXISTS "Profiles access" ON public.profiles;
DROP POLICY IF EXISTS "Profiles select own or admin" ON public.profiles;
DROP POLICY IF EXISTS "Profiles update own safe fields" ON public.profiles;
DROP POLICY IF EXISTS "Profiles admin manage" ON public.profiles;
CREATE POLICY "Profiles select own or admin" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Profiles update own safe fields" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());
CREATE POLICY "Profiles admin manage" ON public.profiles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
