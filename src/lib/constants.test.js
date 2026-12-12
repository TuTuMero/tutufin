import { describe, it, expect } from 'vitest'
import {
  getFortnightFromDate,
  getEffectiveFortnight,
  getLocalDateString,
  getCategoryLabel,
  formatCurrency
} from './constants'

describe('getFortnightFromDate (regla Q1 = 1-14, Q2 = 15-fin)', () => {
  it('días 1 a 14 son Q1', () => {
    expect(getFortnightFromDate('2026-12-01')).toBe(1)
    expect(getFortnightFromDate('2026-12-14')).toBe(1)
  })
  it('del 15 al último día son Q2', () => {
    expect(getFortnightFromDate('2026-12-15')).toBe(2)
    expect(getFortnightFromDate('2026-12-30')).toBe(2)
    expect(getFortnightFromDate('2026-12-31')).toBe(2)
    expect(getFortnightFromDate('2027-02-28')).toBe(2)
  })
})

describe('getEffectiveFortnight (mover de quincena sin cambiar la fecha)', () => {
  it('sin override usa la fecha', () => {
    expect(getEffectiveFortnight({ date: '2026-12-16' })).toBe(2)
    expect(getEffectiveFortnight({ date: '2026-12-16', fortnight_override: null })).toBe(2)
  })
  it('el override manda sobre la fecha', () => {
    expect(getEffectiveFortnight({ date: '2026-12-16', fortnight_override: 1 })).toBe(1)
    expect(getEffectiveFortnight({ date: '2026-12-03', fortnight_override: 2 })).toBe(2)
  })
})

describe('getLocalDateString (nunca UTC)', () => {
  it('a las 9:30 pm del 14 sigue siendo el 14 en hora local', () => {
    expect(getLocalDateString(new Date(2026, 11, 14, 21, 30))).toBe('2026-12-14')
  })
  it('rellena con ceros', () => {
    expect(getLocalDateString(new Date(2027, 0, 5))).toBe('2027-01-05')
  })
})

describe('categorías por id', () => {
  it('traduce el id al texto visible', () => {
    expect(getCategoryLabel('transporte')).toBe('Transporte y Gasolina')
    expect(getCategoryLabel('salario')).toBe('Salario / Nómina Quincenal')
  })
  it('sin categoría cae en Otros Gastos', () => {
    expect(getCategoryLabel(null)).toBe('Otros Gastos')
  })
})

describe('formatCurrency', () => {
  it('muestra pesos dominicanos por defecto', () => {
    expect(formatCurrency(1500)).toMatch(/RD\$/)
  })
})
