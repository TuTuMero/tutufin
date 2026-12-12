-- ==============================================================================
-- TUTUFIN: MIGRACIÓN 5 — LAS ALERTAS SE ANOTAN SIEMPRE
-- ==============================================================================
-- Ejecutar DESPUÉS de migration_correos_4.sql. Idempotente.
--
-- Antes: un comercio nuevo quedaba "pendiente" y no se anotaba hasta que eligieras categoría.
-- Ahora: TODO se anota al instante. Si no sabemos la categoría, entra como "Otros gastos"
-- con needs_review = true, y en Mi Quincena puedes cambiarla con un toque (o quitarlo).
-- ==============================================================================

ALTER TABLE public.bank_alerts ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT false;

-- Cambiar la categoría de una alerta ya anotada (uso interno)
CREATE OR REPLACE FUNCTION public._recategorize_bank_alert(p_alert_id UUID, p_category TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a public.bank_alerts%ROWTYPE;
BEGIN
  SELECT * INTO a FROM public.bank_alerts WHERE id = p_alert_id FOR UPDATE;
  IF NOT FOUND OR a.status <> 'registrado' THEN RETURN; END IF;
  IF a.transaction_id IS NOT NULL THEN
    UPDATE public.transactions SET category = p_category WHERE id = a.transaction_id AND user_id = a.user_id;
  END IF;
  IF a.card_expense_id IS NOT NULL THEN
    UPDATE public.credit_card_expenses SET category = p_category WHERE id = a.card_expense_id AND user_id = a.user_id;
  END IF;
  UPDATE public.bank_alerts SET category = p_category, needs_review = false WHERE id = p_alert_id;
END;
$$;
REVOKE ALL ON FUNCTION public._recategorize_bank_alert(UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- Entrada de alertas: ahora siempre anota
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
    WHEN p_kind = 'transferencia' THEN 'cuenta'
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

  -- Reverso: anular el consumo original (mismo monto, hasta 10 días antes; mismo comercio si se conoce)
  IF p_kind = 'reverso' THEN
    SELECT * INTO m FROM public.bank_alerts
     WHERE user_id = v_uid AND id <> v_alert_id AND kind = 'consumo'
       AND amount = p_amount
       AND (merchant_key = upper(p_merchant_key) OR upper(p_merchant_key) = 'DESCONOCIDO' OR merchant_key = 'DESCONOCIDO')
       AND COALESCE(card_last4, '') = COALESCE(NULLIF(p_card_last4, ''), card_last4, '')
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
      UPDATE public.bank_alerts SET status = 'reversado', needs_review = false, transaction_id = NULL, card_expense_id = NULL WHERE id = m.id;
      UPDATE public.bank_alerts SET status = 'reversado' WHERE id = v_alert_id;
      RETURN 'reversado';
    END IF;
    RETURN 'pendiente'; -- reverso sin original: no hay nada que anotar
  END IF;

  -- Moneda extranjera: no sabemos cuánto fue en pesos, se confirma a mano
  IF COALESCE(p_currency, 'DOP') <> 'DOP' THEN RETURN 'pendiente'; END IF;

  IF p_kind = 'consumo' THEN
    SELECT category INTO v_category FROM public.merchant_rules
     WHERE user_id = v_uid AND merchant_key = upper(p_merchant_key);
    v_category := COALESCE(v_category, p_suggested_category);
  END IF;

  IF v_category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'hormiga', 'suscripciones', 'compras_online', 'otros_gastos') THEN
    PERFORM public._register_bank_alert(v_alert_id, v_category);
    RETURN 'registrado';
  END IF;

  -- Sin categoría: se anota igual en "Otros gastos" y queda para revisar
  PERFORM public._register_bank_alert(v_alert_id, 'otros_gastos');
  UPDATE public.bank_alerts SET needs_review = true WHERE id = v_alert_id;
  RETURN 'registrado (revisar)';
END;
$$;
REVOKE ALL ON FUNCTION public.ingest_bank_alert(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_bank_alert(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, DATE, TEXT) TO anon, authenticated;

-- Elegir categoría: sirve para pendientes y para las ya anotadas "por revisar"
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

  IF a.status = 'pendiente' THEN
    PERFORM public._register_bank_alert(p_alert_id, p_category);
  ELSIF a.status = 'registrado' THEN
    PERFORM public._recategorize_bank_alert(p_alert_id, p_category);
  ELSE
    RETURN 0;
  END IF;

  IF p_remember AND a.kind = 'consumo' AND a.merchant_key NOT IN ('TRANSFERENCIA', 'CAJERO', 'DESCONOCIDO') THEN
    INSERT INTO public.merchant_rules (user_id, merchant_key, category)
    VALUES (v_uid, a.merchant_key, p_category)
    ON CONFLICT (user_id, merchant_key) DO UPDATE SET category = EXCLUDED.category;

    FOR r IN
      SELECT id, status FROM public.bank_alerts
       WHERE user_id = v_uid AND kind = 'consumo' AND merchant_key = a.merchant_key AND id <> p_alert_id
         AND ((status = 'pendiente' AND currency = 'DOP') OR (status = 'registrado' AND needs_review))
    LOOP
      IF r.status = 'pendiente' THEN
        PERFORM public._register_bank_alert(r.id, p_category);
      ELSE
        PERFORM public._recategorize_bank_alert(r.id, p_category);
      END IF;
      v_count := v_count + 1;
    END LOOP;
  END IF;

  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_bank_alert(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_bank_alert(UUID, TEXT, BOOLEAN) TO authenticated;

-- Quitar una alerta: si ya estaba anotada, borra también el gasto
CREATE OR REPLACE FUNCTION public.ignore_bank_alert(p_alert_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.bank_alerts%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  SELECT * INTO a FROM public.bank_alerts WHERE id = p_alert_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Alerta no encontrada.'; END IF;
  IF a.transaction_id IS NOT NULL THEN
    DELETE FROM public.transactions WHERE id = a.transaction_id AND user_id = v_uid;
  END IF;
  IF a.card_expense_id IS NOT NULL THEN
    DELETE FROM public.credit_card_expenses WHERE id = a.card_expense_id AND user_id = v_uid;
  END IF;
  UPDATE public.bank_alerts
     SET status = 'ignorado', needs_review = false, transaction_id = NULL, card_expense_id = NULL
   WHERE id = p_alert_id;
END;
$$;
REVOKE ALL ON FUNCTION public.ignore_bank_alert(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ignore_bank_alert(UUID) TO authenticated;
