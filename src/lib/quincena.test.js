import { describe, it, expect } from 'vitest'
import { getQuincenaRange, getDueDate, computeQuincenaSummary, hormigaLevel } from './quincena'

describe('getQuincenaRange', () => {
  it('Q1: del 1 al 14, cobro el 15', () => {
    const r = getQuincenaRange('2026-12-09')
    expect(r).toMatchObject({ fortnight: 1, start: '2026-12-01', end: '2026-12-14', daysLeft: 6, payday: 15 })
  })
  it('Q2: del 15 al último día, cobro el 30', () => {
    const r = getQuincenaRange('2026-12-15')
    expect(r).toMatchObject({ fortnight: 2, start: '2026-12-15', end: '2026-12-31', daysLeft: 17, payday: 30 })
  })
  it('febrero: Q2 cierra y cobra el 28', () => {
    const r = getQuincenaRange('2027-02-20')
    expect(r).toMatchObject({ end: '2027-02-28', daysLeft: 9, payday: 28 })
  })
})

describe('getDueDate', () => {
  it('un cobro del día 31 cae el 30 en meses de 30 días', () => {
    expect(getDueDate(31, 2026, 11)).toBe('2026-11-30')
    expect(getDueDate(31, 2026, 12)).toBe('2026-12-31')
  })
})

describe('hormigaLevel (semáforo)', () => {
  it('verde < 60 %, amarillo < 90 %, rojo desde 90 %', () => {
    expect(hormigaLevel(10)).toBe('green')
    expect(hormigaLevel(60)).toBe('yellow')
    expect(hormigaLevel(95)).toBe('red')
  })
})

describe('computeQuincenaSummary', () => {
  const recurring = [
    { id: 'uni', name: 'Universidad', amount: 3000, currency: 'DOP', day_of_month: 10, kind: 'fijo', payment_method: 'cuenta', category: 'educacion' },
    { id: 'claude', name: 'Claude', amount: 20, currency: 'USD', day_of_month: 3, kind: 'suscripcion', payment_method: 'tarjeta', category: 'suscripciones' },
    { id: 'spotify', name: 'Spotify', amount: 200, currency: 'DOP', day_of_month: 20, kind: 'suscripcion', payment_method: 'cuenta', category: 'suscripciones' }
  ]
  const base = {
    today: '2026-12-09',
    recurring,
    settings: { hormiga_cap: 1000, savings_per_fortnight: 2000 },
    availableBalance: 10000,
    getRate: (c) => (c === 'USD' ? 60 : 1)
  }

  it('descuenta fijos pendientes de la cuenta y el ahorro que falta', () => {
    const s = computeQuincenaSummary(base)
    // Universidad (Q1, cuenta) pendiente; Claude va a tarjeta; Spotify es Q2
    expect(s.pendingFixedCash).toBe(3000)
    expect(s.pendingFixedCard).toBe(1200)
    expect(s.savingsPending).toBe(2000)
    expect(s.free).toBe(5000)
    expect(s.dailyFree).toBe(Math.floor(5000 / 6))
  })

  it('un fijo ya registrado no se descuenta otra vez', () => {
    const s = computeQuincenaSummary({
      ...base,
      transactions: [{ date: '2026-12-08', type: 'expense', amount: 3000, category: 'educacion', recurring_id: 'uni' }]
    })
    expect(s.pendingFixedCash).toBe(0)
    expect(s.fixedItems.find((r) => r.id === 'uni').paid).toBe(true)
  })

  it('suma el gasto hormiga en efectivo y tarjeta para el semáforo', () => {
    const s = computeQuincenaSummary({
      ...base,
      transactions: [
        { date: '2026-12-02', type: 'expense', amount: 300, category: 'hormiga' },
        { date: '2026-12-09', type: 'expense', amount: 150, category: 'hormiga' },
        { date: '2026-12-20', type: 'expense', amount: 999, category: 'hormiga' } // otra quincena
      ],
      cardCharges: [{ date: '2026-12-05', amount: 250, category: 'hormiga' }]
    })
    expect(s.hormigaSpent).toBe(700)
    expect(s.hormigaCount).toBe(3)
    expect(s.hormigaPct).toBe(70)
    expect(s.hormigaLevel).toBe('yellow')
    expect(s.spentToday).toBe(150)
  })

  it('el ahorro y los pagos de tarjeta no cuentan como gasto', () => {
    const s = computeQuincenaSummary({
      ...base,
      transactions: [
        { date: '2026-12-09', type: 'expense', amount: 1500, category: 'ahorro' },
        { date: '2026-12-09', type: 'expense', amount: 4000, category: 'deudas' }
      ]
    })
    expect(s.spentToday).toBe(0)
    expect(s.savedThisQ).toBe(1500)
    expect(s.savingsPending).toBe(500)
  })

  it('costo mensual de suscripciones en RD$', () => {
    const s = computeQuincenaSummary(base)
    expect(s.subsMonthly).toBe(1400) // 20 USD × 60 + 200
    expect(s.subsYearly).toBe(16800)
  })

  it('un movimiento movido a Q1 cuenta en Q1 aunque su fecha sea del 16', () => {
    const s = computeQuincenaSummary({
      ...base,
      transactions: [{ date: '2026-12-16', type: 'expense', amount: 100, category: 'hormiga', fortnight_override: 1 }]
    })
    expect(s.hormigaSpent).toBe(100)
  })
})
