-- ==============================================================================
-- TUTUFIN: MIGRACIÓN DE ARREGLOS CRÍTICOS (diciembre 2026)
-- ==============================================================================
-- Ejecutar UNA vez en el SQL Editor de Supabase, DESPUÉS de los scripts
-- supabase-schema.sql, coop_accounts_schema.sql y credit_cards_schema.sql.
-- Es seguro volver a ejecutarlo (idempotente).
--
-- Qué hace:
--   1. Cierra la fuga de la vista credit_card_summary (se saltaba el RLS).
--   2. Agrega WITH CHECK a la política UPDATE de coop_accounts.
--   3. Vincula transacciones con su meta / cuenta cooperativa / pago de tarjeta,
--      para poder revertirlas al borrarlas.
--   4. Crea funciones atómicas (todo o nada) para:
--        - aportar / retirar de una meta          -> goal_transfer
--        - eliminar una meta reintegrando saldo   -> delete_goal_with_refund
--        - aportar a la cooperativa               -> coop_transfer
--        - ajustar saldo de cooperativa           -> adjust_coop_balance
--        - pagar la tarjeta                       -> pay_credit_card
--        - borrar un movimiento y revertir efectos -> delete_transaction
-- Todas son SECURITY INVOKER: corren con los permisos del usuario, así que el RLS
-- sigue aplicando.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Vista de tarjeta: respetar RLS del usuario que consulta
-- ------------------------------------------------------------------------------
ALTER VIEW public.credit_card_summary SET (security_invoker = true);
REVOKE ALL ON public.credit_card_summary FROM anon;

-- ------------------------------------------------------------------------------
-- 2. coop_accounts: en producción estaba SIN RLS y sin políticas (expuesta a anon)
-- ------------------------------------------------------------------------------
DELETE FROM public.coop_accounts WHERE user_id IS NULL;  -- filas huérfanas, inaccesibles con RLS
ALTER TABLE public.coop_accounts ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.coop_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coop_accounts FROM anon;

DROP POLICY IF EXISTS "Users can view own coop accounts" ON public.coop_accounts;
DROP POLICY IF EXISTS "Users can insert own coop accounts" ON public.coop_accounts;
DROP POLICY IF EXISTS "Users can update own coop accounts" ON public.coop_accounts;
DROP POLICY IF EXISTS "Users can delete own coop accounts" ON public.coop_accounts;

CREATE POLICY "Users can view own coop accounts"
  ON public.coop_accounts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own coop accounts"
  ON public.coop_accounts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own coop accounts"
  ON public.coop_accounts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own coop accounts"
  ON public.coop_accounts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 3. Columnas de vínculo en transactions
-- ------------------------------------------------------------------------------
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS coop_account_id UUID REFERENCES public.coop_accounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS card_payment_id UUID REFERENCES public.credit_card_payments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_goal_id ON public.transactions(goal_id);
CREATE INDEX IF NOT EXISTS idx_transactions_coop_account_id ON public.transactions(coop_account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_card_payment_id ON public.transactions(card_payment_id);

-- Fecha local de República Dominicana (nunca UTC)
CREATE OR REPLACE FUNCTION public.tutufin_today()
RETURNS DATE
LANGUAGE sql STABLE
SET search_path = public
AS $$ SELECT (now() AT TIME ZONE 'America/Santo_Domingo')::date $$;

-- Aviso del Security Advisor: fijar search_path del trigger existente
ALTER FUNCTION public.handle_updated_at() SET search_path = public;

-- ------------------------------------------------------------------------------
-- 4a. Aportar / retirar de una meta
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.goal_transfer(
  p_goal_id UUID,
  p_amount NUMERIC,
  p_action TEXT,          -- 'deposit' | 'withdraw'
  p_date DATE DEFAULT NULL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_goal public.goals%ROWTYPE;
  v_new NUMERIC;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Monto inválido.'; END IF;
  IF p_action NOT IN ('deposit', 'withdraw') THEN RAISE EXCEPTION 'Acción inválida.'; END IF;

  SELECT * INTO v_goal FROM public.goals
   WHERE id = p_goal_id AND user_id = v_uid
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Meta no encontrada.'; END IF;

  IF p_action = 'withdraw' AND p_amount > v_goal.current_amount THEN
    RAISE EXCEPTION 'No puedes retirar más de lo ahorrado en la meta (%).', v_goal.current_amount;
  END IF;

  v_new := v_goal.current_amount + CASE WHEN p_action = 'deposit' THEN p_amount ELSE -p_amount END;

  UPDATE public.goals SET current_amount = v_new WHERE id = p_goal_id;

  INSERT INTO public.transactions (user_id, amount, type, category, date, description, goal_id)
  VALUES (
    v_uid,
    p_amount,
    CASE WHEN p_action = 'deposit' THEN 'expense' ELSE 'income' END,
    CASE WHEN p_action = 'deposit' THEN 'Ahorro e Inversión' ELSE 'Otros Ingresos' END,
    COALESCE(p_date, public.tutufin_today()),
    CASE WHEN p_action = 'deposit' THEN 'Aporte a Meta: ' ELSE 'Retiro de Meta: ' END || v_goal.name,
    p_goal_id
  );

  RETURN v_new;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4b. Eliminar meta reintegrando lo ahorrado al balance
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_goal_with_refund(p_goal_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_goal public.goals%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;

  SELECT * INTO v_goal FROM public.goals
   WHERE id = p_goal_id AND user_id = v_uid
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Meta no encontrada.'; END IF;

  IF v_goal.current_amount > 0 THEN
    INSERT INTO public.transactions (user_id, amount, type, category, date, description)
    VALUES (
      v_uid, v_goal.current_amount, 'income', 'Otros Ingresos', public.tutufin_today(),
      'Liberación de fondos por eliminación de meta: ' || v_goal.name
    );
  END IF;

  DELETE FROM public.goals WHERE id = p_goal_id;
  RETURN v_goal.current_amount;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4c. Ajustar saldo de una cuenta cooperativa (sin leer-y-reescribir)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.adjust_coop_balance(p_account_id UUID, p_delta NUMERIC)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_balance NUMERIC;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;

  UPDATE public.coop_accounts
     SET balance = balance + p_delta
   WHERE id = p_account_id AND user_id = v_uid
  RETURNING balance INTO v_balance;

  IF NOT FOUND THEN RAISE EXCEPTION 'Cuenta cooperativa no encontrada.'; END IF;
  RETURN v_balance;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4d. Aporte desde la quincena hacia la cooperativa
--     Si p_account_id es NULL, crea la cuenta p_new_account_name.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.coop_transfer(
  p_account_id UUID,
  p_amount NUMERIC,
  p_date DATE,
  p_description TEXT DEFAULT NULL,
  p_new_account_name TEXT DEFAULT 'Ahorro Ordinario'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_account_id UUID := p_account_id;
  v_account_name TEXT;
  v_tx_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Monto inválido.'; END IF;

  IF v_account_id IS NULL THEN
    INSERT INTO public.coop_accounts (user_id, name, balance)
    VALUES (v_uid, COALESCE(NULLIF(trim(p_new_account_name), ''), 'Ahorro Ordinario'), 0)
    RETURNING id, name INTO v_account_id, v_account_name;
  ELSE
    SELECT name INTO v_account_name FROM public.coop_accounts
     WHERE id = v_account_id AND user_id = v_uid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cuenta cooperativa no encontrada.'; END IF;
  END IF;

  UPDATE public.coop_accounts SET balance = balance + p_amount WHERE id = v_account_id;

  INSERT INTO public.transactions (user_id, amount, type, category, date, description, coop_account_id)
  VALUES (
    v_uid, p_amount, 'expense', 'Aporte / Transferencia a Cooperativa',
    COALESCE(p_date, public.tutufin_today()),
    COALESCE(NULLIF(trim(p_description), ''), 'Aporte a Cooperativa: ' || v_account_name),
    v_account_id
  )
  RETURNING id INTO v_tx_id;

  RETURN v_tx_id;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4e. Pagar tarjeta de crédito
--     Registra el pago, descuenta de la quincena y marca consumos pagados (FIFO).
--     El crédito sobrante de abonos parciales anteriores se suma al monto para
--     saldar consumos completos.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pay_credit_card(
  p_card_id UUID,
  p_amount NUMERIC,
  p_date DATE,
  p_payment_type TEXT DEFAULT 'partial',  -- 'full' | 'partial' | 'minimum'
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_payment_id UUID;
  v_date DATE := COALESCE(p_date, public.tutufin_today());
  v_notes TEXT := COALESCE(NULLIF(trim(p_notes), ''), 'Pago Tarjeta de Crédito');
  v_prior_credit NUMERIC;
  v_pool NUMERIC;
  r RECORD;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Monto a pagar inválido.'; END IF;
  IF p_payment_type NOT IN ('full', 'partial', 'minimum') THEN RAISE EXCEPTION 'Tipo de pago inválido.'; END IF;

  PERFORM 1 FROM public.credit_cards WHERE id = p_card_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarjeta no encontrada.'; END IF;

  -- Crédito de abonos anteriores que todavía no saldó ningún consumo completo
  SELECT GREATEST(0,
           COALESCE((SELECT SUM(amount) FROM public.credit_card_payments
                      WHERE card_id = p_card_id AND user_id = v_uid), 0)
         - COALESCE((SELECT SUM(amount) FROM public.credit_card_expenses
                      WHERE card_id = p_card_id AND user_id = v_uid
                        AND is_paid AND payment_id IS NOT NULL), 0))
    INTO v_prior_credit;

  INSERT INTO public.credit_card_payments (user_id, card_id, amount, payment_date, payment_type, notes)
  VALUES (v_uid, p_card_id, p_amount, v_date, p_payment_type, v_notes)
  RETURNING id INTO v_payment_id;

  INSERT INTO public.transactions (user_id, amount, type, category, date, description, card_payment_id)
  VALUES (v_uid, p_amount, 'expense', 'Tarjetas y Deudas', v_date, v_notes, v_payment_id);

  v_pool := p_amount + v_prior_credit;

  FOR r IN
    SELECT id, amount FROM public.credit_card_expenses
     WHERE card_id = p_card_id AND user_id = v_uid AND NOT is_paid
     ORDER BY date ASC, created_at ASC
     FOR UPDATE
  LOOP
    IF p_payment_type = 'full' OR v_pool >= r.amount THEN
      UPDATE public.credit_card_expenses
         SET is_paid = true, payment_id = v_payment_id
       WHERE id = r.id;
      v_pool := v_pool - r.amount;
    ELSE
      EXIT;  -- FIFO: no saltar consumos
    END IF;
  END LOOP;

  RETURN v_payment_id;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4f. Borrar un movimiento revirtiendo meta / cooperativa / pago de tarjeta
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_transaction(p_tx_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx public.transactions%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No hay sesión activa.'; END IF;

  SELECT * INTO v_tx FROM public.transactions
   WHERE id = p_tx_id AND user_id = v_uid
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Movimiento no encontrado.'; END IF;

  -- Meta: un gasto fue aporte (restar), un ingreso fue retiro (sumar)
  IF v_tx.goal_id IS NOT NULL THEN
    UPDATE public.goals
       SET current_amount = GREATEST(0, current_amount
             + CASE WHEN v_tx.type = 'expense' THEN -v_tx.amount ELSE v_tx.amount END)
     WHERE id = v_tx.goal_id AND user_id = v_uid;
  END IF;

  -- Cooperativa: el aporte se devuelve
  IF v_tx.coop_account_id IS NOT NULL THEN
    UPDATE public.coop_accounts
       SET balance = balance
             + CASE WHEN v_tx.type = 'expense' THEN -v_tx.amount ELSE v_tx.amount END
     WHERE id = v_tx.coop_account_id AND user_id = v_uid;
  END IF;

  -- Tarjeta: los consumos que saldó ese pago vuelven a quedar pendientes
  IF v_tx.card_payment_id IS NOT NULL THEN
    UPDATE public.credit_card_expenses
       SET is_paid = false, payment_id = NULL
     WHERE payment_id = v_tx.card_payment_id AND user_id = v_uid;
    DELETE FROM public.transactions WHERE id = p_tx_id;
    DELETE FROM public.credit_card_payments
     WHERE id = v_tx.card_payment_id AND user_id = v_uid;
    RETURN;
  END IF;

  DELETE FROM public.transactions WHERE id = p_tx_id;
END;
$$;

-- Solo usuarios autenticados pueden llamar las funciones
REVOKE EXECUTE ON FUNCTION public.goal_transfer(UUID, NUMERIC, TEXT, DATE) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_goal_with_refund(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.adjust_coop_balance(UUID, NUMERIC) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.coop_transfer(UUID, NUMERIC, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.pay_credit_card(UUID, NUMERIC, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_transaction(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.goal_transfer(UUID, NUMERIC, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_goal_with_refund(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_coop_balance(UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.coop_transfer(UUID, NUMERIC, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pay_credit_card(UUID, NUMERIC, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_transaction(UUID) TO authenticated;

-- ==============================================================================
-- Listo. Recuerda también: Authentication → Sign In / Providers →
-- desactivar "Allow new users to sign up" (la app es solo para ti).
-- ==============================================================================
