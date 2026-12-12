-- ================================================================
-- TUTUFIN: Tabla coop_accounts para Módulo Cooperativa
-- Ejecutar en el SQL Editor de Supabase
-- ================================================================

CREATE TABLE IF NOT EXISTS public.coop_accounts (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  balance     NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Índice para acelerar queries por usuario
CREATE INDEX IF NOT EXISTS coop_accounts_user_id_idx ON public.coop_accounts (user_id);

-- Row Level Security: cada usuario solo ve sus propias cuentas
ALTER TABLE public.coop_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own coop accounts"
  ON public.coop_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own coop accounts"
  ON public.coop_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own coop accounts"
  ON public.coop_accounts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own coop accounts"
  ON public.coop_accounts FOR DELETE
  USING (auth.uid() = user_id);
