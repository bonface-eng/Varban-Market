-- Varban Markets Supabase security hardening
-- Review against the deployed schema before running. Execute in a maintenance window.
-- This migration does not disable RLS and does not drop/recreate is_admin with CASCADE.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (
      (auth.jwt() ->> 'email_verified') = 'true'
      AND lower(coalesce(auth.jwt() ->> 'email', '')) IN
        ('macos8388@gmail.com', 'gmaina424@gmail.com', 'sokkosasa@gmail.com', 'bonfacewana3072@gmail.com')
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'Admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- RLS policies alone cannot compare old and new column values. This trigger
-- prevents a normal user from changing financial, role, or KYC decision fields.
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.balance IS DISTINCT FROM OLD.balance
       OR NEW.equity IS DISTINCT FROM OLD.equity
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Sensitive profile fields may only be changed by an administrator';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  existing_policy record;
BEGIN
  -- Remove every pre-existing policy on these security-sensitive tables.
  -- PostgreSQL combines permissive policies with OR, so leaving an unknown
  -- legacy policy in place could silently re-enable client writes.
  FOR existing_policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'news_cache', 'transactions', 'positions')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      existing_policy.policyname,
      existing_policy.schemaname,
      existing_policy.tablename
    );
  END LOOP;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    DROP TRIGGER IF EXISTS guard_profile_sensitive_updates ON public.profiles;
    CREATE TRIGGER guard_profile_sensitive_updates
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_updates();

    DROP POLICY IF EXISTS "Profiles access" ON public.profiles;
    DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Public read profile" ON public.profiles;
    DROP POLICY IF EXISTS "Admin full access" ON public.profiles;
    DROP POLICY IF EXISTS "Profiles select own or admin" ON public.profiles;
    DROP POLICY IF EXISTS "Profiles update own safe fields" ON public.profiles;
    DROP POLICY IF EXISTS "Profiles admin manage" ON public.profiles;

    CREATE POLICY "Profiles select own or admin" ON public.profiles
      FOR SELECT TO authenticated
      USING (auth.uid() = id OR public.is_admin());
    CREATE POLICY "Profiles update own safe fields" ON public.profiles
      FOR UPDATE TO authenticated
      USING (auth.uid() = id OR public.is_admin())
      WITH CHECK (auth.uid() = id OR public.is_admin());
    CREATE POLICY "Profiles admin manage" ON public.profiles
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.news_cache') IS NOT NULL THEN
    ALTER TABLE public.news_cache ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Global news access" ON public.news_cache;
    DROP POLICY IF EXISTS "Public read news cache" ON public.news_cache;
    DROP POLICY IF EXISTS "Admin manage news cache" ON public.news_cache;
    CREATE POLICY "Public read news cache" ON public.news_cache
      FOR SELECT TO anon, authenticated USING (true);
    CREATE POLICY "Admin manage news cache" ON public.news_cache
      FOR ALL TO authenticated
      USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.transactions') IS NOT NULL THEN
    ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Transactions user/admin access" ON public.transactions;
    DROP POLICY IF EXISTS "Transactions user select" ON public.transactions;
    CREATE POLICY "Transactions user select" ON public.transactions
      FOR SELECT TO authenticated
      USING (auth.uid() = user_id OR public.is_admin());
  END IF;

  IF to_regclass('public.positions') IS NOT NULL THEN
    ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Positions user/admin access" ON public.positions;
    DROP POLICY IF EXISTS "Positions user select" ON public.positions;
    CREATE POLICY "Positions user select" ON public.positions
      FOR SELECT TO authenticated
      USING (auth.uid() = user_id OR public.is_admin());
  END IF;
END;
$$;

COMMIT;

-- IMPORTANT:
-- 1. Keep ledger writes behind trusted server-side payment/trading services.
-- 2. Do not re-run older SUPABASE_RULES.sql / SUPABASE_SETUP.sql versions
--    after this migration; they contain broader legacy policies.
-- 3. Validate column names/types in the deployed profiles schema first.
