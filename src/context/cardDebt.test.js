import { describe, it, expect, vi } from 'vitest'

// El contexto importa el cliente de Supabase; para probar solo el cálculo no hace falta conexión.
vi.mock('../lib/supabaseClient', () => ({ supabase: {} }))
vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: null }) }))

const { computeCardDebt } = await import('./CreditCardContext')

describe('computeCardDebt', () => {
  it('sin pagos, la deuda es la suma de consumos pendientes', () => {
    const charges = [
      { amount: 1000, is_paid: false },
      { amount: 500, is_paid: false }
    ]
    expect(computeCardDebt(charges, [])).toBe(1500)
  })

  it('un abono parcial que no salda ningún consumo reduce la deuda', () => {
    const charges = [{ amount: 1000, is_paid: false }]
    const payments = [{ amount: 300 }]
    expect(computeCardDebt(charges, payments)).toBe(700)
  })

  it('lo que ya saldó consumos no se descuenta dos veces', () => {
    const charges = [
      { amount: 1000, is_paid: true, payment_id: 'p1' },
      { amount: 400, is_paid: false }
    ]
    const payments = [{ id: 'p1', amount: 1000 }]
    expect(computeCardDebt(charges, payments)).toBe(400)
  })

  it('nunca da deuda negativa', () => {
    const charges = [{ amount: 100, is_paid: false }]
    const payments = [{ amount: 500 }]
    expect(computeCardDebt(charges, payments)).toBe(0)
  })
})
