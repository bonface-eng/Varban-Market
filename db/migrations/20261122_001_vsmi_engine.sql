-- VSMI-RSJ-1.0 persistent market state and append-only tick ledger.
-- Apply with the direct (unpooled) DATABASE_URL after reviewing this migration.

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

CREATE INDEX IF NOT EXISTS vsmi_ticks_time_idx
  ON public.vsmi_ticks (symbol, tick_time DESC);

CREATE OR REPLACE FUNCTION public.vsmi_reject_tick_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'VSMI tick history is append-only; UPDATE and DELETE are prohibited';
END;
$$;

DROP TRIGGER IF EXISTS vsmi_ticks_immutable ON public.vsmi_ticks;
CREATE TRIGGER vsmi_ticks_immutable
  BEFORE UPDATE OR DELETE ON public.vsmi_ticks
  FOR EACH ROW EXECUTE FUNCTION public.vsmi_reject_tick_mutation();
