-- ==============================================================================
-- TUTUFIN: MÓDULO DE TARJETA DE CRÉDITO (Configuración, Consumos y Pagos)
-- ==============================================================================
-- Ejecuta este script en el SQL Editor de tu panel de Supabase
-- (Supabase › tu proyecto › SQL Editor)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABLA: credit_cards (Configuración de la Tarjeta)
CREATE TABLE IF NOT EXISTS public.credit_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Tarjeta Principal',
    last_four_digits VARCHAR(4) DEFAULT '1024',
    credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 10000.00 CHECK (credit_limit > 0),
    cutoff_day INTEGER NOT NULL DEFAULT 15 CHECK (cutoff_day BETWEEN 1 AND 31),
    payment_due_day INTEGER NOT NULL DEFAULT 5 CHECK (payment_due_day BETWEEN 1 AND 31),
    color TEXT DEFAULT 'indigo',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de credit_cards
CREATE INDEX IF NOT EXISTS idx_credit_cards_user_id ON public.credit_cards(user_id);

-- 2. TABLA: credit_card_payments (Abonos / Pagos para liberar crédito)
CREATE TABLE IF NOT EXISTS public.credit_card_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    card_id UUID NOT NULL REFERENCES public.credit_cards(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_type TEXT NOT NULL DEFAULT 'full' CHECK (payment_type IN ('full', 'partial', 'minimum')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de pagos
CREATE INDEX IF NOT EXISTS idx_cc_payments_user_card ON public.credit_card_payments(user_id, card_id);
CREATE INDEX IF NOT EXISTS idx_cc_payments_date ON public.credit_card_payments(payment_date DESC);

-- 3. TABLA: credit_card_expenses (Consumos / Compras individuales)
CREATE TABLE IF NOT EXISTS public.credit_card_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    card_id UUID NOT NULL REFERENCES public.credit_cards(id) ON DELETE CASCADE,
    merchant TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    category TEXT NOT NULL DEFAULT 'otros_gastos',
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_paid BOOLEAN NOT NULL DEFAULT false,
    payment_id UUID REFERENCES public.credit_card_payments(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de consumos
CREATE INDEX IF NOT EXISTS idx_cc_expenses_user_card ON public.credit_card_expenses(user_id, card_id);
CREATE INDEX IF NOT EXISTS idx_cc_expenses_date ON public.credit_card_expenses(date DESC);
CREATE INDEX IF NOT EXISTS idx_cc_expenses_is_paid ON public.credit_card_expenses(is_paid);

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ==============================================================================

-- A. RLS para credit_cards
ALTER TABLE public.credit_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios ven sus tarjetas" ON public.credit_cards;
DROP POLICY IF EXISTS "Usuarios insertan sus tarjetas" ON public.credit_cards;
DROP POLICY IF EXISTS "Usuarios actualizan sus tarjetas" ON public.credit_cards;
DROP POLICY IF EXISTS "Usuarios eliminan sus tarjetas" ON public.credit_cards;

CREATE POLICY "Usuarios ven sus tarjetas" ON public.credit_cards FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Usuarios insertan sus tarjetas" ON public.credit_cards FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuarios actualizan sus tarjetas" ON public.credit_cards FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuarios eliminan sus tarjetas" ON public.credit_cards FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- B. RLS para credit_card_expenses
ALTER TABLE public.credit_card_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios ven sus consumos de tarjeta" ON public.credit_card_expenses;
DROP POLICY IF EXISTS "Usuarios registran consumos de tarjeta" ON public.credit_card_expenses;
DROP POLICY IF EXISTS "Usuarios actualizan consumos de tarjeta" ON public.credit_card_expenses;
DROP POLICY IF EXISTS "Usuarios eliminan consumos de tarjeta" ON public.credit_card_expenses;

CREATE POLICY "Usuarios ven sus consumos de tarjeta" ON public.credit_card_expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Usuarios registran consumos de tarjeta" ON public.credit_card_expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuarios actualizan consumos de tarjeta" ON public.credit_card_expenses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuarios eliminan consumos de tarjeta" ON public.credit_card_expenses FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- C. RLS para credit_card_payments
ALTER TABLE public.credit_card_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios ven sus pagos de tarjeta" ON public.credit_card_payments;
DROP POLICY IF EXISTS "Usuarios registran pagos de tarjeta" ON public.credit_card_payments;
DROP POLICY IF EXISTS "Usuarios eliminan pagos de tarjeta" ON public.credit_card_payments;

CREATE POLICY "Usuarios ven sus pagos de tarjeta" ON public.credit_card_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Usuarios registran pagos de tarjeta" ON public.credit_card_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuarios eliminan pagos de tarjeta" ON public.credit_card_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ==============================================================================
-- 5. TRIGGERS PARA updated_at
-- ==============================================================================
DROP TRIGGER IF EXISTS trigger_credit_cards_updated_at ON public.credit_cards;
CREATE TRIGGER trigger_credit_cards_updated_at
BEFORE UPDATE ON public.credit_cards
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_cc_expenses_updated_at ON public.credit_card_expenses;
CREATE TRIGGER trigger_cc_expenses_updated_at
BEFORE UPDATE ON public.credit_card_expenses
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 6. VISTA INTELIGENTE: credit_card_summary
-- ==============================================================================
-- security_invoker: la vista respeta el RLS del usuario que consulta
CREATE OR REPLACE VIEW public.credit_card_summary WITH (security_invoker = true) AS
SELECT 
    c.id AS card_id,
    c.user_id,
    c.name,
    c.last_four_digits,
    c.credit_limit,
    c.cutoff_day,
    c.payment_due_day,
    c.color,
    c.is_active,
    COALESCE(SUM(CASE WHEN e.is_paid = false THEN e.amount ELSE 0 END), 0.00) AS pending_debt,
    (c.credit_limit - COALESCE(SUM(CASE WHEN e.is_paid = false THEN e.amount ELSE 0 END), 0.00)) AS available_credit,
    CASE 
        WHEN c.credit_limit > 0 THEN 
            ROUND((COALESCE(SUM(CASE WHEN e.is_paid = false THEN e.amount ELSE 0 END), 0.00) / c.credit_limit) * 100, 1)
        ELSE 0.0
    END AS usage_percentage,
    COUNT(CASE WHEN e.is_paid = false THEN 1 END) AS pending_transactions_count,
    COALESCE(SUM(CASE WHEN e.is_paid = true THEN e.amount ELSE 0 END), 0.00) AS total_settled_amount
FROM public.credit_cards c
LEFT JOIN public.credit_card_expenses e ON c.id = e.card_id
GROUP BY c.id;
