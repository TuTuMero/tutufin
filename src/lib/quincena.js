// Cálculos del panel "Mi Quincena". Funciones puras (sin React ni Supabase) para poder probarlas.
// Regla del proyecto: Q1 = días 1–14 (cobro el 15), Q2 = día 15 al último (cobro el 30).
import {
  CATEGORY_IDS,
  TRANSFER_CATEGORIES,
  getFortnightFromDate,
  getEffectiveFortnight
} from './constants'

const pad = (n) => String(n).padStart(2, '0')
const daysInMonth = (y, m) => new Date(y, m, 0).getDate() // m: 1–12

/** Rango de la quincena que contiene `today` (YYYY-MM-DD). */
export function getQuincenaRange(today) {
  const [y, m, d] = today.split('-').map(Number)
  const lastDay = daysInMonth(y, m)
  const fortnight = d <= 14 ? 1 : 2
  const startDay = fortnight === 1 ? 1 : 15
  const endDay = fortnight === 1 ? 14 : lastDay
  return {
    fortnight,
    year: y,
    month: m,
    monthPrefix: `${y}-${pad(m)}-`,
    start: `${y}-${pad(m)}-${pad(startDay)}`,
    end: `${y}-${pad(m)}-${pad(endDay)}`,
    // Días que quedan contando hoy, hasta el cierre (14 o fin de mes)
    daysLeft: endDay - d + 1,
    // Cobro que cierra esta quincena: el 15 para Q1, el 30 (o el último día si el mes es más corto) para Q2
    payday: fortnight === 1 ? 15 : Math.min(30, lastDay)
  }
}

/** Fecha en que vence un gasto fijo dentro de un mes (día 31 en un mes de 30 → día 30). */
export function getDueDate(dayOfMonth, year, month) {
  const day = Math.min(Number(dayOfMonth) || 1, daysInMonth(year, month))
  return `${year}-${pad(month)}-${pad(day)}`
}

/** Monto en RD$ de un gasto fijo (USD/EUR con la tasa que se le pase). */
export function toDop(amount, currency, getRate) {
  const rate = currency && currency !== 'DOP' ? Number(getRate(currency)) || 1 : 1
  return Math.round((Number(amount) || 0) * rate * 100) / 100
}

export function hormigaLevel(pct) {
  if (pct >= 90) return 'red'
  if (pct >= 60) return 'yellow'
  return 'green'
}

const sum = (list) => list.reduce((s, x) => s + (Number(x.amount) || 0), 0)

/**
 * Resumen de la quincena actual.
 * - availableBalance: saldo real hasta el cierre de esta quincena (el mismo que usa la app arriba).
 * - recurring: gastos fijos y suscripciones activos.
 * - settings: { hormiga_cap, savings_per_fortnight }.
 */
export function computeQuincenaSummary({
  today,
  transactions = [],
  cardCharges = [],
  recurring = [],
  settings = {},
  availableBalance = 0,
  getRate = () => 1
}) {
  const range = getQuincenaRange(today)
  const { start, end, fortnight, monthPrefix } = range

  const inQuincena = (t) => t.date?.startsWith(monthPrefix) && getEffectiveFortnight(t) === fortnight
  const qTx = transactions.filter(inQuincena)
  const qCharges = cardCharges.filter((c) => c.date >= start && c.date <= end)

  // Gasto real (efectivo/cuenta + tarjeta), sin contar movimientos de ahorro o pagos de tarjeta
  const isSpend = (t) => t.type === 'expense' && !TRANSFER_CATEGORIES.includes(t.category)
  const spendTx = qTx.filter(isSpend)

  const qIncome = sum(qTx.filter((t) => t.type === 'income'))
  const qSpent = sum(spendTx) + sum(qCharges)

  const spentToday = sum(transactions.filter((t) => t.date === today && isSpend(t))) +
    sum(cardCharges.filter((c) => c.date === today))

  // Gasto hormiga
  const hormigaTx = spendTx.filter((t) => t.category === CATEGORY_IDS.HORMIGA)
  const hormigaCharges = qCharges.filter((c) => c.category === CATEGORY_IDS.HORMIGA)
  const hormigaSpent = sum(hormigaTx) + sum(hormigaCharges)
  const hormigaCount = hormigaTx.length + hormigaCharges.length
  const hormigaCap = Number(settings.hormiga_cap) || 0
  const hormigaPct = hormigaCap > 0 ? Math.round((hormigaSpent / hormigaCap) * 100) : 0

  // Compras en línea y suscripciones de esta quincena
  const onlineSpent = sum(spendTx.filter((t) => t.category === CATEGORY_IDS.ONLINE)) +
    sum(qCharges.filter((c) => c.category === CATEGORY_IDS.ONLINE))

  // Gastos fijos que vencen en esta quincena
  const paidIds = new Set([
    ...qTx.filter((t) => t.recurring_id).map((t) => t.recurring_id),
    ...qCharges.filter((c) => c.recurring_id).map((c) => c.recurring_id)
  ])
  const fixedItems = recurring
    .filter((r) => r.is_active !== false)
    .map((r) => {
      const dueDate = getDueDate(r.day_of_month, range.year, range.month)
      return {
        ...r,
        dueDate,
        amountDop: toDop(r.amount, r.currency, getRate),
        inThisQuincena: getFortnightFromDate(dueDate) === fortnight,
        paid: paidIds.has(r.id),
        overdue: dueDate < today && !paidIds.has(r.id)
      }
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const dueNow = fixedItems.filter((r) => r.inThisQuincena)
  const pendingFixedCash = dueNow
    .filter((r) => !r.paid && r.payment_method !== 'tarjeta')
    .reduce((s, r) => s + r.amountDop, 0)
  const pendingFixedCard = dueNow
    .filter((r) => !r.paid && r.payment_method === 'tarjeta')
    .reduce((s, r) => s + r.amountDop, 0)

  // Ahorro de la quincena (metas + cooperativa)
  const savingsTarget = Number(settings.savings_per_fortnight) || 0
  const savedThisQ = sum(qTx.filter((t) =>
    t.type === 'expense' && (t.category === CATEGORY_IDS.SAVINGS || t.category === CATEGORY_IDS.COOP)))
  const savingsPending = Math.max(0, savingsTarget - savedThisQ)

  // Libre de verdad = saldo − fijos por pagar de la cuenta − ahorro que falta apartar
  const free = Math.round((availableBalance - pendingFixedCash - savingsPending) * 100) / 100
  const dailyFree = range.daysLeft > 0 ? Math.max(0, Math.floor(free / range.daysLeft)) : 0

  // Suscripciones: costo mensual y anual en RD$
  const subs = fixedItems.filter((r) => r.kind === 'suscripcion')
  const subsMonthly = subs.reduce((s, r) => s + r.amountDop, 0)

  return {
    ...range,
    qIncome,
    qSpent,
    spentToday,
    hormigaSpent,
    hormigaCount,
    hormigaCap,
    hormigaPct,
    hormigaLevel: hormigaLevel(hormigaPct),
    onlineSpent,
    fixedItems,
    dueNow,
    pendingFixedCash,
    pendingFixedCard,
    savingsTarget,
    savedThisQ,
    savingsPending,
    availableBalance,
    free,
    dailyFree,
    subsMonthly,
    subsYearly: subsMonthly * 12
  }
}
