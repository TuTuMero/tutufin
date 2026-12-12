-- ==============================================================================
-- TUTUFIN: MIGRACIÓN 2 — AUDITORÍA (puntos importantes)
-- ==============================================================================
-- Ejecutar DESPUÉS de migration_fixes_criticos.sql. Idempotente.
--
--   1. Moneda original y tasa de cambio en cada movimiento (USD/EUR -> DOP).
--   2. fortnight_override: mover un movimiento de quincena SIN cambiar su fecha real.
--   3. Categorías guardadas por id (no por texto visible) + CHECK que lo garantiza.
--      Los movimientos antiguos guardados con el texto visible se convierten a id.
--   4. Las funciones atómicas ahora insertan ids de categoría.
--   5. Índice único: una sola tarjeta activa por usuario.
-- ==============================================================================

-- 1 y 2. Columnas nuevas
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'DOP',
  ADD COLUMN IF NOT EXISTS original_amount NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12, 4),
  ADD COLUMN IF NOT EXISTS fortnight_override SMALLINT;

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_currency_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_currency_check
  CHECK (currency IN ('DOP', 'USD', 'EUR'));

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_fortnight_override_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_fortnight_override_check
  CHECK (fortnight_override IS NULL OR fortnight_override IN (1, 2));

-- 3. Categorías por id (convertir textos antiguos si los hubiera)
UPDATE public.transactions SET category = CASE category
  WHEN 'Vivienda y Alquiler' THEN 'vivienda'
  WHEN 'Alimentación y Supermercado' THEN 'alimentacion'
  WHEN 'Servicios (Luz, Agua, Internet)' THEN 'servicios'
  WHEN 'Transporte y Gasolina' THEN 'transporte'
  WHEN 'Salud y Farmacia' THEN 'salud'
  WHEN 'Tarjetas y Deudas' THEN 'deudas'
  WHEN 'Educación y Cursos' THEN 'educacion'
  WHEN 'Entretenimiento y Ocio' THEN 'ocio'
  WHEN 'Aporte / Transferencia a Cooperativa' THEN 'coop_transfer'
  WHEN 'Ahorro e Inversión' THEN 'ahorro'
  WHEN 'Ajuste de Saldo / Conciliación' THEN 'ajuste_saldo'
  WHEN 'Otros Gastos' THEN 'otros_gastos'
  WHEN 'Salario / Nómina Quincenal' THEN 'salario'
  WHEN 'Bonos y Comisiones' THEN 'bonos'
  WHEN 'Honorarios / Freelance' THEN 'freelance'
  WHEN 'Rendimientos / Dividendos' THEN 'inversiones'
  WHEN 'Ventas de productos' THEN 'ventas'
  WHEN 'Otros Ingresos' THEN 'otros_ingresos'
  ELSE category END;

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_category_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_category_check
  CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'coop_transfer', 'ahorro', 'ajuste_saldo', 'otros_gastos', 'salario', 'bonos', 'freelance', 'inversiones', 'ventas', 'otros_ingresos'));

ALTER TABLE public.credit_card_expenses DROP CONSTRAINT IF EXISTS credit_card_expenses_category_check;
ALTER TABLE public.credit_card_expenses ADD CONSTRAINT credit_card_expenses_category_check
  CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'coop_transfer', 'ahorro', 'ajuste_saldo', 'otros_gastos', 'salario', 'bonos', 'freelance', 'inversiones', 'ventas', 'otros_ingresos'));

-- 5. Una sola tarjeta activa por usuario (antes se creaban duplicadas al cargar dos veces)
CREATE UNIQUE INDEX IF NOT EXISTS credit_cards_one_active_per_user
  ON public.credit_cards (user_id) WHERE is_active;

-- 4. Funciones atómicas con ids de categoría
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
    CASE WHEN p_action = 'deposit' THEN 'ahorro' ELSE 'otros_ingresos' END,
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
      v_uid, v_goal.current_amount, 'income', 'otros_ingresos', public.tutufin_today(),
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
    v_uid, p_amount, 'expense', 'coop_transfer',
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
  VALUES (v_uid, p_amount, 'expense', 'deudas', v_date, v_notes, v_payment_id);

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

-- ==============================================================================
-- Listo.
-- ==============================================================================
