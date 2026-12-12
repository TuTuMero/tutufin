-- ==============================================================================
-- TUTUFIN: MIGRACIÓN 3 — PANEL "MI QUINCENA"
-- ==============================================================================
-- Ejecutar DESPUÉS de migration_auditoria_2.sql. Idempotente.
--   1. Categorías nuevas: hormiga, suscripciones, compras_online.
--   2. recurring_expenses: gastos fijos y suscripciones (universidad, Claude, Spotify…).
--   3. user_settings: tope quincenal de gasto hormiga y ahorro por quincena.
--   4. recurring_id en movimientos y consumos de tarjeta: saber qué cobro fijo ya se registró.
-- ==============================================================================

-- 1. Categorías
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_category_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_category_check
  CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'coop_transfer', 'ahorro', 'ajuste_saldo', 'otros_gastos', 'hormiga', 'suscripciones', 'compras_online', 'salario', 'bonos', 'freelance', 'inversiones', 'ventas', 'otros_ingresos'));
ALTER TABLE public.credit_card_expenses DROP CONSTRAINT IF EXISTS credit_card_expenses_category_check;
ALTER TABLE public.credit_card_expenses ADD CONSTRAINT credit_card_expenses_category_check
  CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'coop_transfer', 'ahorro', 'ajuste_saldo', 'otros_gastos', 'hormiga', 'suscripciones', 'compras_online', 'salario', 'bonos', 'freelance', 'inversiones', 'ventas', 'otros_ingresos'));

-- 2. Gastos fijos y suscripciones
CREATE TABLE IF NOT EXISTS public.recurring_expenses (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL CHECK (length(trim(name)) > 0),
  amount         NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency       TEXT NOT NULL DEFAULT 'DOP' CHECK (currency IN ('DOP', 'USD', 'EUR')),
  day_of_month   SMALLINT NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  category       TEXT NOT NULL DEFAULT 'suscripciones' CHECK (category IN ('vivienda', 'alimentacion', 'servicios', 'transporte', 'salud', 'deudas', 'educacion', 'ocio', 'coop_transfer', 'ahorro', 'ajuste_saldo', 'otros_gastos', 'hormiga', 'suscripciones', 'compras_online', 'salario', 'bonos', 'freelance', 'inversiones', 'ventas', 'otros_ingresos')),
  kind           TEXT NOT NULL DEFAULT 'fijo' CHECK (kind IN ('fijo', 'suscripcion')),
  payment_method TEXT NOT NULL DEFAULT 'cuenta' CHECK (payment_method IN ('cuenta', 'tarjeta')),
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recurring_expenses_user_idx ON public.recurring_expenses (user_id);
ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recurring_expenses FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_expenses TO authenticated;
DROP POLICY IF EXISTS recurring_expenses_select_own ON public.recurring_expenses;
CREATE POLICY recurring_expenses_select_own ON public.recurring_expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS recurring_expenses_insert_own ON public.recurring_expenses;
CREATE POLICY recurring_expenses_insert_own ON public.recurring_expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS recurring_expenses_update_own ON public.recurring_expenses;
CREATE POLICY recurring_expenses_update_own ON public.recurring_expenses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS recurring_expenses_delete_own ON public.recurring_expenses;
CREATE POLICY recurring_expenses_delete_own ON public.recurring_expenses FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. Ajustes del usuario
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id               UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  hormiga_cap           NUMERIC(12, 2) NOT NULL DEFAULT 1500 CHECK (hormiga_cap >= 0),
  savings_per_fortnight NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (savings_per_fortnight >= 0),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_settings FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
DROP POLICY IF EXISTS user_settings_select_own ON public.user_settings;
CREATE POLICY user_settings_select_own ON public.user_settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS user_settings_insert_own ON public.user_settings;
CREATE POLICY user_settings_insert_own ON public.user_settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS user_settings_update_own ON public.user_settings;
CREATE POLICY user_settings_update_own ON public.user_settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS user_settings_delete_own ON public.user_settings;
CREATE POLICY user_settings_delete_own ON public.user_settings FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 4. Enlace al gasto fijo
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS recurring_id UUID REFERENCES public.recurring_expenses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS transactions_recurring_idx ON public.transactions (recurring_id);
ALTER TABLE public.credit_card_expenses
  ADD COLUMN IF NOT EXISTS recurring_id UUID REFERENCES public.recurring_expenses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS credit_card_expenses_recurring_idx ON public.credit_card_expenses (recurring_id);
