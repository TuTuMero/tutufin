import { describe, it, expect } from 'vitest'
import { parseBankEmail, merchantKey, suggestCategory } from './bankParser'

// Textos de ejemplo con el mismo formato de las alertas reales (datos personales inventados)
describe('Qik — tarjeta de débito', () => {
  it('lee un consumo de Uber', () => {
    const r = parseBankEmail(
      'Usaste tu tarjeta de débito Qik',
      '¡Hola JUAN PEREZ! Tarjeta Débito 49**********1234 Se hizo una transacción de RD$ 129.15 en UBR* PENDING.UBER.COM con tu Tarjeta de Débito Qik.'
    )
    expect(r).toMatchObject({
      source: 'qik', kind: 'consumo', card_last4: '1234', amount: 129.15, currency: 'DOP',
      merchant: 'UBR* PENDING.UBER.COM', merchant_key: 'UBER', suggested_category: 'transporte'
    })
  })

  it('reconoce Claude como suscripción y montos con coma', () => {
    const r = parseBankEmail(
      'Usaste tu tarjeta de débito Qik',
      'Tarjeta Débito 49**********1234 Se hizo una transacción de RD$ 1,276.13 en ANTHROPIC* CLAUDE SUB con tu Tarjeta'
    )
    expect(r.amount).toBe(1276.13)
    expect(r.merchant_key).toBe('ANTHROPIC')
    expect(r.suggested_category).toBe('suscripciones')
  })

  it('un comercio nuevo queda sin categoría (te pregunta)', () => {
    const r = parseBankEmail(
      'Usaste tu tarjeta de débito Qik',
      'Tarjeta Débito 49**********1234 Se hizo una transacción de RD$ 50.00 en COLMADO LA ESQUINA con tu Tarjeta'
    )
    expect(r.merchant_key).toBe('COLMADO')
    expect(r.suggested_category).toBeNull()
  })

  it('lee un reverso', () => {
    const r = parseBankEmail(
      'Se reversó una transacción en tu tarjeta de débito Qik',
      '¡Hola, JUAN! Tarjeta Débito 49**********1234 Ha sido reversada la transacción de RD$ 109.05 en DLO*UBER*RIDES con tu Tarjeta'
    )
    expect(r).toMatchObject({ kind: 'reverso', amount: 109.05, merchant_key: 'UBER' })
  })
})

describe('Banreservas — tarjeta', () => {
  it('lee un consumo aprobado', () => {
    const r = parseBankEmail(
      'Notificaciones Banreservas',
      'Notificación de Consumo Su tarjeta ESTANDAR ••5678 presenta un consumo. Monto: DOP 797.00 Estado: APROBADO Comercio: KFC JARDINES Fecha: 08/12/2026'
    )
    expect(r).toMatchObject({
      source: 'banreservas', kind: 'consumo', card_last4: '5678', amount: 797,
      merchant: 'KFC JARDINES', merchant_key: 'KFC', suggested_category: null
    })
  })

  it('un consumo rechazado no cuenta', () => {
    const r = parseBankEmail(
      'Notificaciones Banreservas',
      'Notificación de Consumo Su tarjeta ESTANDAR ••5678 presenta un consumo. Monto: DOP 797.00 Estado: RECHAZADO Comercio: KFC JARDINES'
    )
    expect(r).toBeNull()
  })

  it('un retiro de cajero siempre se confirma a mano', () => {
    const r = parseBankEmail(
      'Notificaciones Banreservas',
      'Notificación de Consumo Su tarjeta ESTANDAR ••5678 presenta un retiro de cajero automatico. Monto: DOP 500.00 Estado: APROBADO Comercio: ATM BANRESERVAS'
    )
    expect(r).toMatchObject({ kind: 'retiro', amount: 500, merchant_key: 'CAJERO', suggested_category: null })
  })

  it('PayPal usa el nombre del comercio real', () => {
    expect(merchantKey('PAYPAL (THEGAMEHOSTING)')).toBe('THEGAMEHOSTING')
  })
})

describe('Banreservas — transferencias', () => {
  it('lee una transferencia a terceros', () => {
    const r = parseBankEmail(
      'Comprobante de transferencia a terceros',
      '¡Transacción realizada! Te notificamos que la siguiente transacción fue realizada desde tu App Banreservas: Monto: DOP 600.00 Tipo: Transferencia'
    )
    expect(r).toMatchObject({ kind: 'transferencia', amount: 600, merchant: 'Transferencia', merchant_key: 'TRANSFERENCIA', suggested_category: null })
  })

  it('ignora el marcador #concept# vacío', () => {
    const r = parseBankEmail(
      'Recibo de la transacción',
      '¡Transacción realizada! Te notificamos que la siguiente transacción fue realizada desde tu App Banreservas: Monto: DOP 50 #concept# Transacción exitosa'
    )
    expect(r).toMatchObject({ kind: 'transferencia', amount: 50, merchant: 'Transferencia' })
  })
})

describe('correos que no son gastos', () => {
  it('ignora alertas de seguridad y estados de cuenta', () => {
    expect(parseBankEmail('Advertencia de sesión duplicada', 'Información sobre la sesión activa Fecha de inicio: 9/12/2026')).toBeNull()
    expect(parseBankEmail('AFP POPULAR, Notificacion de Balance', 'Estimado Señor, en AFP Popular…')).toBeNull()
  })
})

describe('suggestCategory', () => {
  it('Uber Eats es comida, Uber es transporte', () => {
    expect(suggestCategory('UBER EATS')).toBe('alimentacion')
    expect(suggestCategory('DLO*UBER*RIDES')).toBe('transporte')
  })
})

describe('Qik — variantes del formato real', () => {
  it('tildes separadas (NFD) y espacio duro', () => {
    const subject = 'Usaste tu tarjeta de débito Qik'.normalize('NFD')
    const body = 'Tarjeta Débito 49****1234 Se hizo una transacción de RD$ 129.15 en UBR* PENDING.UBER.COM con tu Tarjeta'.normalize('NFD')
    expect(parseBankEmail(subject, body)).toMatchObject({ kind: 'consumo', amount: 129.15, merchant_key: 'UBER' })
  })

  it('formato tipo tabla con "Comercio"', () => {
    const r = parseBankEmail(
      'Usaste tu tarjeta de débito Qik',
      'Tarjeta Débito 49****1234 Monto RD$129.15 Comercio: ANTHROPIC* CLAUDE SUB Fecha 03/12/2026'
    )
    expect(r).toMatchObject({ amount: 129.15, merchant: 'ANTHROPIC* CLAUDE SUB', suggested_category: 'suscripciones' })
  })

  it('"RD $" con espacio', () => {
    const r = parseBankEmail('Usaste tu tarjeta de débito Qik', 'Se hizo una transacción de RD $ 70.91 en DLO*UBER*RIDES el día 4')
    expect(r).toMatchObject({ amount: 70.91, merchant: 'DLO*UBER*RIDES' })
  })
})

describe('Qik — comercio en otra línea', () => {
  it('toma el comercio en mayúsculas aunque no diga "en"', () => {
    const r = parseBankEmail(
      'Usaste tu tarjeta de débito Qik',
      '¡Hola JUAN PEREZ! Tarjeta Débito 49****1234 Monto RD$ 129.15 Lugar UBR* PENDING.UBER.COM Fecha 09/12/2026'
    )
    expect(r).toMatchObject({ amount: 129.15, merchant: 'UBR* PENDING.UBER.COM', merchant_key: 'UBER' })
  })
})
