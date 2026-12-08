-- Supabase version of the append-only VSMI state and tick ledger.
-- Additive migration: it does not alter or remove application data.

CREATE TABLE IF NOT EXISTS public.vsmi_market_state (
  symbol text PRIMARY KEY CHECK (symbol IN ('VSMI-10', 'VSMI-25', 'VSMI-50', 'VSMI-75', 'VSMI-100')),
  last_tick bigint NOT NULL CHECK (last_tick >= 0),
  last_price numeric(24, 8) NOT NULL CHECK (last_price > 0),
  variance double precision NOT NULL CHECK (variance >= 0),
  regime smallint NOT NULL CHECK (regime IN (0, 1, 2)),
  jump_intensity double precision NOT NULL CHECK (jump_intensity >= 0),
  integrity_hash char(64) NOT NULL CHECK (integrity_hash ~ '^[a-f0-9]{64}$'),
  model_version text NOT NULL CHECK (model_version = 'VSMI-RSJ-1.0'),
  target_volatility_pct smallint NOT NULL CHECK (target_volatility_pct IN (10, 25, 50, 75, 100)),
  source text NOT NULL DEFAULT 'VARBAN_VSMI' CHECK (source = 'VARBAN_VSMI'),
  seed_epoch bigint NOT NULL CHECK (seed_epoch >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vsmi_ticks (
  symbol text NOT NULL REFERENCES public.vsmi_market_state(symbol),
  tick bigint NOT NULL CHECK (tick >= 0),
  tick_time timestamptz NOT NULL,
  price numeric(24, 8) NOT NULL CHECK (price > 0),
  variance double precision NOT NULL CHECK (variance >= 0),
  regime smallint NOT NULL CHECK (regime IN (0, 1, 2)),
  jump_intensity double precision NOT NULL CHECK (jump_intensity >= 0),
  source text NOT NULL CHECK (source = 'VARBAN_VSMI'),
  model_version text NOT NULL CHECK (model_version = 'VSMI-RSJ-1.0'),
  seed_epoch bigint NOT NULL CHECK (seed_epoch >= 0),
  seed_commitment char(64) NOT NULL CHECK (seed_commitment ~ '^[a-f0-9]{64}$'),
  previous_hash char(64) NOT NULL CHECK (previous_hash ~ '^[a-f0-9]{64}$'),
  integrity_hash char(64) NOT NULL CHECK (integrity_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (symbol, tick),
  UNIQUE (symbol, tick_time)
);

CREATE INDEX IF NOT EXISTS vsmi_ticks_time_idx ON public.vsmi_ticks (symbol, tick_time DESC);

CREATE OR REPLACE FUNCTION public.vsmi_reject_tick_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'VSMI tick history is append-only; UPDATE and DELETE are prohibited';
END;
$$;

DROP TRIGGER IF EXISTS vsmi_ticks_immutable ON public.vsmi_ticks;
CREATE TRIGGER vsmi_ticks_immutable BEFORE UPDATE OR DELETE ON public.vsmi_ticks
FOR EACH ROW EXECUTE FUNCTION public.vsmi_reject_tick_mutation();

ALTER TABLE public.vsmi_market_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vsmi_ticks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vsmi_market_state, public.vsmi_ticks FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.vsmi_market_state TO service_role;
GRANT SELECT, INSERT ON public.vsmi_ticks TO service_role;

CREATE OR REPLACE FUNCTION public.vsmi_bootstrap_state(p_symbol text, p_target_volatility_pct smallint, p_tick jsonb)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE created_count integer;
BEGIN
  IF p_symbol NOT IN ('VSMI-10', 'VSMI-25', 'VSMI-50', 'VSMI-75', 'VSMI-100')
     OR p_target_volatility_pct NOT IN (10, 25, 50, 75, 100)
     OR p_tick->>'source' <> 'VARBAN_VSMI'
     OR p_tick->>'model_version' <> 'VSMI-RSJ-1.0' THEN
    RAISE EXCEPTION 'Invalid VSMI bootstrap payload';
  END IF;

  INSERT INTO public.vsmi_market_state
    (symbol, last_tick, last_price, variance, regime, jump_intensity, integrity_hash,
     model_version, target_volatility_pct, source, seed_epoch, updated_at)
  VALUES
    (p_symbol, (p_tick->>'tick')::bigint, (p_tick->>'price')::numeric,
     (p_tick->>'variance')::double precision, (p_tick->>'regime')::smallint,
     (p_tick->>'jump_intensity')::double precision, p_tick->>'integrity_hash',
     p_tick->>'model_version', p_target_volatility_pct, p_tick->>'source',
     (p_tick->>'seed_epoch')::bigint, now())
  ON CONFLICT (symbol) DO NOTHING;
  GET DIAGNOSTICS created_count = ROW_COUNT;
  IF created_count = 0 THEN RETURN false; END IF;

  INSERT INTO public.vsmi_ticks
    (symbol, tick, tick_time, price, variance, regime, jump_intensity, source,
     model_version, seed_epoch, seed_commitment, previous_hash, integrity_hash)
  VALUES
    (p_symbol, (p_tick->>'tick')::bigint, to_timestamp((p_tick->>'time')::double precision / 1000),
     (p_tick->>'price')::numeric, (p_tick->>'variance')::double precision,
     (p_tick->>'regime')::smallint, (p_tick->>'jump_intensity')::double precision,
     p_tick->>'source', p_tick->>'model_version', (p_tick->>'seed_epoch')::bigint,
     p_tick->>'seed_commitment', p_tick->>'previous_hash', p_tick->>'integrity_hash');
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.vsmi_commit_ticks(
  p_symbol text, p_expected_tick bigint, p_expected_hash text, p_ticks jsonb
)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item_count integer; last_item record; updated_count integer; inserted_count integer;
BEGIN
  item_count := jsonb_array_length(p_ticks);
  IF item_count < 1 OR item_count > 100 THEN RAISE EXCEPTION 'Invalid VSMI tick batch size'; END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_ticks) AS t(
      tick bigint, source text, model_version text, seed_commitment text,
      previous_hash text, integrity_hash text
    ) WHERE t.source <> 'VARBAN_VSMI' OR t.model_version <> 'VSMI-RSJ-1.0'
       OR t.seed_commitment !~ '^[a-f0-9]{64}$' OR t.previous_hash !~ '^[a-f0-9]{64}$'
       OR t.integrity_hash !~ '^[a-f0-9]{64}$'
  ) THEN RAISE EXCEPTION 'Invalid VSMI tick payload'; END IF;
  IF (p_ticks->0->>'tick')::bigint <> p_expected_tick + 1
     OR (p_ticks->(item_count - 1)->>'tick')::bigint <> p_expected_tick + item_count THEN
    RAISE EXCEPTION 'Non-contiguous VSMI tick batch';
  END IF;

  SELECT * INTO last_item FROM jsonb_to_record(p_ticks->(item_count - 1)) AS t(
    tick bigint, price numeric, variance double precision, regime smallint,
    jump_intensity double precision, integrity_hash text, seed_epoch bigint
  );
  UPDATE public.vsmi_market_state
  SET last_tick = last_item.tick, last_price = last_item.price, variance = last_item.variance,
      regime = last_item.regime, jump_intensity = last_item.jump_intensity,
      integrity_hash = last_item.integrity_hash, seed_epoch = last_item.seed_epoch, updated_at = now()
  WHERE symbol = p_symbol AND last_tick = p_expected_tick AND integrity_hash = p_expected_hash;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count = 0 THEN RETURN false; END IF;

  INSERT INTO public.vsmi_ticks
    (symbol, tick, tick_time, price, variance, regime, jump_intensity, source,
     model_version, seed_epoch, seed_commitment, previous_hash, integrity_hash)
  SELECT p_symbol, t.tick, to_timestamp(t.time::double precision / 1000), t.price, t.variance,
         t.regime, t.jump_intensity, t.source, t.model_version, t.seed_epoch,
         t.seed_commitment, t.previous_hash, t.integrity_hash
  FROM jsonb_to_recordset(p_ticks) AS t(
    tick bigint, time bigint, price numeric, variance double precision, regime smallint,
    jump_intensity double precision, source text, model_version text, seed_epoch bigint,
    seed_commitment text, previous_hash text, integrity_hash text
  );
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count = item_count;
END;
$$;

REVOKE ALL ON FUNCTION public.vsmi_bootstrap_state(text, smallint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vsmi_commit_ticks(text, bigint, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vsmi_bootstrap_state(text, smallint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.vsmi_commit_ticks(text, bigint, text, jsonb) TO service_role;
