-- ==============================================================================
-- TUTUFIN: ESQUEMA DE BASE DE DATOS Y POLÍTICAS DE ROW LEVEL SECURITY (RLS)
-- ==============================================================================
-- Ejecuta este script en el SQL Editor de tu panel de Supabase (https://supabase.com/dashboard)
-- 
-- Tablas:
-- 1. transactions (id, user_id, amount, type, category, date, description)
-- 2. goals (id, user_id, name, target_amount, current_amount, color, icon, deadline)
-- ==============================================================================

-- 1. Crear extensión para generación de UUIDs si no existe
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- TABLA 1: TRANSACTIONS (Ingresos y Gastos Quincenales)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category TEXT NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de transacciones
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.transactions(type);

-- Habilitar RLS en transactions
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Los usuarios pueden ver únicamente sus transacciones" ON public.transactions;
DROP POLICY IF EXISTS "Los usuarios pueden crear sus propias transacciones" ON public.transactions;
DROP POLICY IF EXISTS "Los usuarios pueden actualizar únicamente sus transacciones" ON public.transactions;
DROP POLICY IF EXISTS "Los usuarios pueden eliminar únicamente sus transacciones" ON public.transactions;

CREATE POLICY "Los usuarios pueden ver únicamente sus transacciones"
ON public.transactions FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden crear sus propias transacciones"
ON public.transactions FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden actualizar únicamente sus transacciones"
ON public.transactions FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden eliminar únicamente sus transacciones"
ON public.transactions FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Trigger para updated_at en transactions
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_transactions_updated_at ON public.transactions;
CREATE TRIGGER trigger_transactions_updated_at
BEFORE UPDATE ON public.transactions
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- TABLA 2: GOALS (Metas de Ahorro)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_amount NUMERIC(12, 2) NOT NULL CHECK (target_amount > 0),
    current_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (current_amount >= 0),
    color TEXT DEFAULT 'emerald',
    icon TEXT DEFAULT 'Target',
    deadline DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de metas
CREATE INDEX IF NOT EXISTS idx_goals_user_id ON public.goals(user_id);

-- Habilitar RLS en goals
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Los usuarios pueden ver únicamente sus metas" ON public.goals;
DROP POLICY IF EXISTS "Los usuarios pueden crear sus propias metas" ON public.goals;
DROP POLICY IF EXISTS "Los usuarios pueden actualizar únicamente sus metas" ON public.goals;
DROP POLICY IF EXISTS "Los usuarios pueden eliminar únicamente sus metas" ON public.goals;

CREATE POLICY "Los usuarios pueden ver únicamente sus metas"
ON public.goals FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden crear sus propias metas"
ON public.goals FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden actualizar únicamente sus metas"
ON public.goals FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Los usuarios pueden eliminar únicamente sus metas"
ON public.goals FOR DELETE TO authenticated
USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trigger_goals_updated_at ON public.goals;
CREATE TRIGGER trigger_goals_updated_at
BEFORE UPDATE ON public.goals
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- ¡Listo! Tablas transactions y goals protegidas con RLS en Supabase.
-- ==============================================================================
