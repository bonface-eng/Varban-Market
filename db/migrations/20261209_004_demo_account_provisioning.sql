-- Demo account provisioning and virtual funds isolation.
-- Idempotent additive migration: preserves all live balances and real financial records.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS demo_account_number text,
  ADD COLUMN IF NOT EXISTS demo_balance numeric(20,2) NOT NULL DEFAULT 10000.00,
  ADD COLUMN IF NOT EXISTS demo_equity numeric(20,2) NOT NULL DEFAULT 10000.00,
  ADD COLUMN IF NOT EXISTS demo_provisioned_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_demo_account_number_unique
  ON public.profiles (demo_account_number)
  WHERE demo_account_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.trading_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_number text UNIQUE NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('DEMO', 'REAL')),
  currency text NOT NULL DEFAULT 'USD',
  balance numeric(20,2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  equity numeric(20,2) NOT NULL DEFAULT 0.00 CHECK (equity >= 0),
  is_virtual boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended', 'Closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS trading_accounts_user_demo_unique
  ON public.trading_accounts (user_id)
  WHERE account_type = 'DEMO';

CREATE UNIQUE INDEX IF NOT EXISTS trading_accounts_user_real_unique
  ON public.trading_accounts (user_id)
  WHERE account_type = 'REAL';

ALTER TABLE public.trading_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Trading accounts select own or admin" ON public.trading_accounts;
DROP POLICY IF EXISTS "Trading accounts service role manage" ON public.trading_accounts;

CREATE POLICY "Trading accounts select own or admin" ON public.trading_accounts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.trading_accounts FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.trading_accounts FROM authenticated;
GRANT SELECT ON public.trading_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trading_accounts TO service_role;

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.balance IS DISTINCT FROM OLD.balance
       OR NEW.equity IS DISTINCT FROM OLD.equity
       OR NEW.demo_balance IS DISTINCT FROM OLD.demo_balance
       OR NEW.demo_equity IS DISTINCT FROM OLD.demo_equity
       OR NEW.demo_account_number IS DISTINCT FROM OLD.demo_account_number
       OR NEW.demo_provisioned_at IS DISTINCT FROM OLD.demo_provisioned_at
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Sensitive profile fields may only be changed by an administrator or server service';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_demo_account_provisioned(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  existing_profile public.profiles%ROWTYPE;
  demo_acct public.trading_accounts%ROWTYPE;
  candidate_num text;
  initial_demo constant numeric(20,2) := 10000.00;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  SELECT * INTO existing_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile not found';
  END IF;

  IF existing_profile.demo_account_number IS NULL THEN
    LOOP
      candidate_num := 'VRD' || lpad((floor(random() * 10000000000))::bigint::text, 10, '0');
      BEGIN
        UPDATE public.profiles
        SET demo_account_number = candidate_num
        WHERE id = p_user_id AND demo_account_number IS NULL
        RETURNING * INTO existing_profile;
        EXIT WHEN FOUND;
      EXCEPTION WHEN unique_violation THEN
        NULL;
      END;
      SELECT * INTO existing_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
      EXIT WHEN existing_profile.demo_account_number IS NOT NULL;
    END LOOP;
  END IF;

  IF existing_profile.demo_provisioned_at IS NULL THEN
    UPDATE public.profiles
    SET
      demo_balance = COALESCE(existing_profile.demo_balance, initial_demo),
      demo_equity = COALESCE(existing_profile.demo_equity, initial_demo),
      demo_provisioned_at = now(),
      updated_at = now()
    WHERE id = p_user_id AND demo_provisioned_at IS NULL
    RETURNING * INTO existing_profile;
  END IF;

  INSERT INTO public.trading_accounts (
    user_id, account_number, account_type, currency, balance, equity, is_virtual, status
  ) VALUES (
    p_user_id,
    existing_profile.demo_account_number,
    'DEMO',
    COALESCE(NULLIF(trim(existing_profile.currency), ''), 'USD'),
    COALESCE(existing_profile.demo_balance, initial_demo),
    COALESCE(existing_profile.demo_equity, initial_demo),
    true,
    'Active'
  ) ON CONFLICT (user_id) WHERE account_type = 'DEMO' DO NOTHING;

  SELECT * INTO demo_acct
  FROM public.trading_accounts
  WHERE user_id = p_user_id AND account_type = 'DEMO';

  RETURN jsonb_build_object(
    'demoAccountNumber', COALESCE(demo_acct.account_number, existing_profile.demo_account_number),
    'demoBalance', COALESCE(demo_acct.balance, existing_profile.demo_balance, initial_demo),
    'demoEquity', COALESCE(demo_acct.equity, existing_profile.demo_equity, initial_demo),
    'currency', COALESCE(demo_acct.currency, existing_profile.currency, 'USD'),
    'isVirtual', true,
    'provisionedAt', existing_profile.demo_provisioned_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_demo_account_provisioned(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_demo_account_provisioned(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.reset_demo_account_balance(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target_balance constant numeric(20,2) := 10000.00;
  demo_acct public.trading_accounts%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  PERFORM public.ensure_demo_account_provisioned(p_user_id);

  UPDATE public.profiles
  SET demo_balance = target_balance, demo_equity = target_balance, updated_at = now()
  WHERE id = p_user_id;

  UPDATE public.trading_accounts
  SET balance = target_balance, equity = target_balance, updated_at = now()
  WHERE user_id = p_user_id AND account_type = 'DEMO' AND is_virtual = true
  RETURNING * INTO demo_acct;

  RETURN jsonb_build_object(
    'demoAccountNumber', demo_acct.account_number,
    'demoBalance', target_balance,
    'demoEquity', target_balance,
    'currency', COALESCE(demo_acct.currency, 'USD'),
    'isVirtual', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reset_demo_account_balance(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_demo_account_balance(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  meta jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
  full_name_value text := nullif(trim(coalesce(meta->>'full_name', '')), '');
  first_name_value text := nullif(trim(coalesce(meta->>'first_name', '')), '');
  last_name_value text := nullif(trim(coalesce(meta->>'last_name', '')), '');
  account_type_value text := CASE WHEN meta->>'account_type' = 'corporate' THEN 'corporate' ELSE 'personal' END;
  demo_num text := 'VRD' || lpad((floor(random() * 10000000000))::bigint::text, 10, '0');
BEGIN
  IF first_name_value IS NULL AND full_name_value IS NOT NULL THEN
    first_name_value := split_part(full_name_value, ' ', 1);
  END IF;
  IF last_name_value IS NULL AND full_name_value IS NOT NULL THEN
    last_name_value := nullif(trim(substr(full_name_value, length(split_part(full_name_value, ' ', 1)) + 1)), '');
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, first_name, last_name, phone, country, photo_url,
    role, balance, equity, demo_balance, demo_equity, demo_account_number, demo_provisioned_at,
    verification_status, account_type, company_name,
    referred_by, referral_code, legal_acceptance, currency, language, timezone,
    alert_preferences, profile_completed, created_at, updated_at
  ) VALUES (
    NEW.id, lower(NEW.email), coalesce(full_name_value, ''), coalesce(first_name_value, ''),
    coalesce(last_name_value, ''), nullif(meta->>'phone', ''), nullif(meta->>'country', ''),
    nullif(meta->>'avatar_url', ''), 'Trader', 0, 0, 10000.00, 10000.00, demo_num, now(),
    'Not Verified', account_type_value,
    CASE WHEN account_type_value = 'corporate' THEN nullif(trim(meta->>'company_name'), '') END,
    NULL,
    'VRB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    coalesce(meta->'legal_acceptance', '{}'::jsonb), 'USD', 'ENGLISH', 'UTC+0',
    '{"newTrades":true,"withdrawSuccess":true,"securityAlerts":true,"systemStatus":true}'::jsonb,
    false, coalesce(NEW.created_at, now()), now()
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.trading_accounts (
    user_id, account_number, account_type, currency, balance, equity, is_virtual, status
  ) VALUES (
    NEW.id, demo_num, 'DEMO', 'USD', 10000.00, 10000.00, true, 'Active'
  ) ON CONFLICT (user_id) WHERE account_type = 'DEMO' DO NOTHING;

  RETURN NEW;
END;
$$;

-- Safe idempotent backfill for existing profiles missing a demo account or virtual funds.
-- Live balances (`balance`, `equity`) are never modified.
DO $$
DECLARE
  rec record;
  candidate_num text;
BEGIN
  FOR rec IN
    SELECT p.id, p.currency, p.demo_balance, p.demo_equity, p.demo_account_number, p.demo_provisioned_at
    FROM public.profiles p
    WHERE p.demo_provisioned_at IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.trading_accounts ta WHERE ta.user_id = p.id AND ta.account_type = 'DEMO'
       )
  LOOP
    candidate_num := rec.demo_account_number;
    IF candidate_num IS NULL THEN
      candidate_num := 'VRD' || lpad((floor(random() * 10000000000))::bigint::text, 10, '0');
    END IF;

    UPDATE public.profiles
    SET
      demo_account_number = COALESCE(demo_account_number, candidate_num),
      demo_balance = COALESCE(demo_balance, 10000.00),
      demo_equity = COALESCE(demo_equity, COALESCE(demo_balance, 10000.00)),
      demo_provisioned_at = COALESCE(demo_provisioned_at, now())
    WHERE id = rec.id;

    INSERT INTO public.trading_accounts (
      user_id, account_number, account_type, currency, balance, equity, is_virtual, status
    ) VALUES (
      rec.id,
      COALESCE(rec.demo_account_number, candidate_num),
      'DEMO',
      COALESCE(NULLIF(trim(rec.currency), ''), 'USD'),
      COALESCE(rec.demo_balance, 10000.00),
      COALESCE(rec.demo_equity, COALESCE(rec.demo_balance, 10000.00)),
      true,
      'Active'
    ) ON CONFLICT (user_id) WHERE account_type = 'DEMO' DO NOTHING;
  END LOOP;
END;
$$;
