-- ==============================================================================
-- TUTUFIN: MIGRACIÓN 4 — ALERTAS DEL BANCO DESDE GMAIL
-- ==============================================================================
-- Ejecutar DESPUÉS de migration_mi_quincena_3.sql. Idempotente.
--
-- Flujo: un script de Google en tu Gmail lee las alertas de Qik/Banreservas y llama a
-- ingest_bank_alert() con tu clave personal. Si el comercio ya tiene categoría, se registra
-- solo; si es nuevo, queda "pendiente" y la app te pide un toque para confirmarla.
--
--   1. ingest_tokens: clave personal del script (solo se guarda su huella SHA-256).
--   2. bank_alerts: cada alerta recibida y en qué terminó.
--   3. merchant_rules: la categoría que elegiste para cada comercio.
--   4. user_settings.card_routes: qué tarjeta es débito (cuenta) y cuál es de crédito.
--   5. Funciones: ingest_bank_alert, confirm_bank_alert, create_ingest_token.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Clave del script
CREATE TABLE IF NOT EXISTS public.ingest_tokens (
  user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);
ALTER TABLE public.ingest_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ingest_tokens FROM anon, authenticated;
GRANT SELECT (user_id, created_at, last_used_at), DELETE ON public.ingest_tokens TO authenticated;
DROP POLICY IF EXISTS ingest_tokens_select_own ON public.ingest_tokens;
CREATE POLICY ingest_tokens_select_own ON public.ingest_tokens FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS ingest_tokens_delete_own ON public.ingest_tokens;
CREATE POLICY ingest_tokens_delete_own ON public.ingest_tokens FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 2. Alertas recibidas
CREATE TABLE IF NOT EXISTS public.bank_alerts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id      TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('qik', 'banreservas')),
  kind            TEXT NOT NULL CHECK (kind IN ('consumo', 'retiro', 'transferencia', 'reverso')),
  card_last4      TEXT CHECK (card_last4 IS NULL OR card_last4 ~ '^[0-9]{4}$'),
  amount          NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency        TEXT NOT NULL DEFAULT 'DOP' CHECK (currency IN ('DOP', 'USD', 'EUR')),
  merchant        TEXT NOT NULL,
  merchant_key    TEXT NOT NULL,
  alert_date      DATE NOT NULL,
  route           TEXT NOT NULL DEFAULT 'cuenta' CHECK (route IN ('cuenta', 'tarjeta')),
  status          TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'registrado', 'ignorado', 'reversado')),
  category        TEXT,
  transaction_id  UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  card_expense_id UUID REFERENCES public.credit_card_expenses(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, message_id)
);
CREATE INDEX IF NOT EXISTS bank_alerts_user_status_idx ON public.bank_alerts (user_id, status, alert_date DESC);
ALTER TABLE public.bank_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bank_alerts FROM anon;
GRANT SELECT, UPDATE, DELETE ON public.bank_alerts TO authenticated;
DROP POLICY IF EXISTS bank_alerts_select_own ON public.bank_alerts;
CREATE POLICY bank_alerts_select_own ON public.bank_alerts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS bank_alerts_update_own ON public.bank_alerts;
CREATE POLICY bank_alerts_update_own ON public.bank_alerts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS bank_alerts_delete_own ON public.bank_alerts;
CREATE POLICY bank_alerts_delete_own ON public.bank_alerts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. Categoría por comercio
CREATE TABLE IF NOT EXISTS public.merchant_rules (
  user_id      UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  merchant_key TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'hormiga', 'suscripciones', 'compras_online', 'otros_gastos')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, merchant_key)
);
ALTER TABLE public.merchant_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.merchant_rules FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.merchant_rules TO authenticated;
DROP POLICY IF EXISTS merchant_rules_all_own ON public.merchant_rules;
CREATE POLICY merchant_rules_all_own ON public.merchant_rules FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. Débito o crédito por tarjeta: {"5678": "tarjeta"} (lo que no esté, va a la cuenta)
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS card_routes JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 5a. Registrar una alerta como movimiento (uso interno)
CREATE OR REPLACE FUNCTION public._register_bank_alert(p_alert_id UUID, p_category TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a public.bank_alerts%ROWTYPE;
  v_card UUID;
  v_tx UUID;
  v_ce UUID;
  v_desc TEXT;
BEGIN
  SELECT * INTO a FROM public.bank_alerts WHERE id = p_alert_id FOR UPDATE;
  IF NOT FOUND OR a.status <> 'pendiente' THEN RETURN; END IF;

  v_desc := CASE a.kind
    WHEN 'transferencia' THEN 'Transferencia' || CASE WHEN a.merchant <> 'Transferencia' THEN ': ' || a.merchant ELSE '' END
    WHEN 'retiro' THEN 'Retiro de cajero'
    ELSE initcap(lower(a.merchant))
  END;

  IF a.route = 'tarjeta' THEN
    SELECT id INTO v_card FROM public.credit_cards
     WHERE user_id = a.user_id AND is_active ORDER BY created_at LIMIT 1;
  END IF;

  IF v_card IS NOT NULL THEN
    INSERT INTO public.credit_card_expenses (user_id, card_id, merchant, description, amount, category, date, is_paid)
    VALUES (a.user_id, v_card, initcap(lower(a.merchant)), v_desc, a.amount, p_category, a.alert_date, false)
    RETURNING id INTO v_ce;
  ELSE
    INSERT INTO public.transactions (user_id, amount, type, category, date, description, currency)
    VALUES (a.user_id, a.amount, 'expense', p_category, a.alert_date, v_desc, 'DOP')
    RETURNING id INTO v_tx;
  END IF;

  UPDATE public.bank_alerts
     SET status = 'registrado', category = p_category, transaction_id = v_tx, card_expense_id = v_ce
   WHERE id = p_alert_id;
END;
$$;
REVOKE ALL ON FUNCTION public._register_bank_alert(UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- 5b. Entrada de alertas (la llama el script de Gmail con tu clave)
CREATE OR REPLACE FUNCTION public.ingest_bank_alert(
  p_token TEXT,
  p_message_id TEXT,
  p_source TEXT,
  p_kind TEXT,
  p_card_last4 TEXT,
  p_amount NUMERIC,
  p_currency TEXT,
  p_merchant TEXT,
  p_merchant_key TEXT,
  p_date DATE,
  p_suggested_category TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID;
  v_alert_id UUID;
  v_route TEXT;
  v_category TEXT;
  m public.bank_alerts%ROWTYPE;
BEGIN
  IF p_token IS NULL OR length(p_token) < 32 THEN RAISE EXCEPTION 'Clave inválida.'; END IF;
  SELECT user_id INTO v_uid FROM public.ingest_tokens
   WHERE token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Clave inválida.'; END IF;
  UPDATE public.ingest_tokens SET last_used_at = now() WHERE user_id = v_uid;

  IF p_message_id IS NULL OR length(p_message_id) > 200 THEN RAISE EXCEPTION 'message_id inválido.'; END IF;
  IF p_date IS NULL THEN RAISE EXCEPTION 'Fecha requerida.'; END IF;

  IF EXISTS (SELECT 1 FROM public.bank_alerts WHERE user_id = v_uid AND message_id = p_message_id) THEN
    RETURN 'duplicado';
  END IF;

  v_route := CASE
    WHEN p_kind IN ('transferencia', 'retiro') THEN 'cuenta'
    ELSE COALESCE((SELECT card_routes ->> p_card_last4 FROM public.user_settings WHERE user_id = v_uid), 'cuenta')
  END;
  IF v_route NOT IN ('cuenta', 'tarjeta') THEN v_route := 'cuenta'; END IF;

  INSERT INTO public.bank_alerts (user_id, message_id, source, kind, card_last4, amount, currency,
                                  merchant, merchant_key, alert_date, route)
  VALUES (v_uid, p_message_id, p_source, p_kind, NULLIF(p_card_last4, ''), p_amount, COALESCE(p_currency, 'DOP'),
          left(COALESCE(NULLIF(trim(p_merchant), ''), 'Sin comercio'), 120),
          left(upper(COALESCE(NULLIF(trim(p_merchant_key), ''), 'DESCONOCIDO')), 60),
          p_date, v_route)
  RETURNING id INTO v_alert_id;

  -- Reverso: anular el consumo original (mismo monto y comercio, hasta 10 días antes)
  IF p_kind = 'reverso' THEN
    SELECT * INTO m FROM public.bank_alerts
     WHERE user_id = v_uid AND id <> v_alert_id AND kind = 'consumo'
       AND amount = p_amount AND merchant_key = upper(p_merchant_key)
       AND status IN ('registrado', 'pendiente')
       AND alert_date BETWEEN p_date - 10 AND p_date
     ORDER BY alert_date DESC, created_at DESC
     LIMIT 1
     FOR UPDATE;
    IF FOUND THEN
      IF m.transaction_id IS NOT NULL THEN
        DELETE FROM public.transactions WHERE id = m.transaction_id AND user_id = v_uid;
      END IF;
      IF m.card_expense_id IS NOT NULL THEN
        DELETE FROM public.credit_card_expenses WHERE id = m.card_expense_id AND user_id = v_uid;
      END IF;
      UPDATE public.bank_alerts SET status = 'reversado', transaction_id = NULL, card_expense_id = NULL WHERE id = m.id;
      UPDATE public.bank_alerts SET status = 'reversado' WHERE id = v_alert_id;
      RETURN 'reversado';
    END IF;
    RETURN 'pendiente';
  END IF;

  -- Moneda extranjera: el banco ya cobró en pesos, pero confirmamos a mano
  IF COALESCE(p_currency, 'DOP') <> 'DOP' THEN RETURN 'pendiente'; END IF;

  IF p_kind = 'consumo' THEN
    SELECT category INTO v_category FROM public.merchant_rules
     WHERE user_id = v_uid AND merchant_key = upper(p_merchant_key);
    v_category := COALESCE(v_category, p_suggested_category);
  END IF;

  IF v_category IS NULL OR v_category NOT IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'hormiga', 'suscripciones', 'compras_online', 'otros_gastos') THEN
    RETURN 'pendiente';
  END IF;

  PERFORM public._register_bank_alert(v_alert_id, v_category);
  RETURN 'registrado';
END;
$$;
REVOKE ALL ON FUNCTION public.ingest_bank_alert(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_bank_alert(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, DATE, TEXT) TO anon, authenticated;

-- 5c. Confirmar una alerta pendiente con un toque (y recordar el comercio)
CREATE OR REPLACE FUNCTION public.confirm_bank_alert(p_alert_id UUID, p_category TEXT, p_remember BOOLEAN DEFAULT true)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.bank_alerts%ROWTYPE;
  r RECORD;
  v_count INTEGER := 1;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  IF p_category NOT IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'hormiga', 'suscripciones', 'compras_online', 'otros_gastos') THEN
    RAISE EXCEPTION 'Categoría inválida.';
  END IF;

  SELECT * INTO a FROM public.bank_alerts WHERE id = p_alert_id AND user_id = v_uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Alerta no encontrada.'; END IF;
  IF a.status <> 'pendiente' THEN RETURN 0; END IF;

  PERFORM public._register_bank_alert(p_alert_id, p_category);

  -- Recordar el comercio y aplicar la misma categoría a sus otras alertas pendientes
  IF p_remember AND a.kind = 'consumo' AND a.merchant_key NOT IN ('TRANSFERENCIA', 'CAJERO', 'DESCONOCIDO') THEN
    INSERT INTO public.merchant_rules (user_id, merchant_key, category)
    VALUES (v_uid, a.merchant_key, p_category)
    ON CONFLICT (user_id, merchant_key) DO UPDATE SET category = EXCLUDED.category;

    FOR r IN
      SELECT id FROM public.bank_alerts
       WHERE user_id = v_uid AND status = 'pendiente' AND kind = 'consumo'
         AND merchant_key = a.merchant_key AND currency = 'DOP' AND id <> p_alert_id
    LOOP
      PERFORM public._register_bank_alert(r.id, p_category);
      v_count := v_count + 1;
    END LOOP;
  END IF;

  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_bank_alert(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_bank_alert(UUID, TEXT, BOOLEAN) TO authenticated;

-- 5d. Crear (o cambiar) tu clave personal. Se muestra una sola vez.
CREATE OR REPLACE FUNCTION public.create_ingest_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_token TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  v_token := 'ttf_' || encode(extensions.gen_random_bytes(24), 'hex');
  INSERT INTO public.ingest_tokens (user_id, token_hash)
  VALUES (v_uid, encode(extensions.digest(v_token, 'sha256'), 'hex'))
  ON CONFLICT (user_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, created_at = now(), last_used_at = NULL;
  RETURN v_token;
END;
$$;
REVOKE ALL ON FUNCTION public.create_ingest_token() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_ingest_token() TO authenticated;
