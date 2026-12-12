import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from './AuthContext'
import { getLocalDateString } from '../lib/constants'

const CreditCardContext = createContext()

export const DEFAULT_CREDIT_LIMIT = 10000 // RD$10,000.00
export const DEFAULT_CUTOFF_DAY = 15 // Día 15 de cada mes
export const DEFAULT_PAYMENT_DUE_DAY = 5 // Día 5 del mes siguiente

/**
 * Calcula con precisión las fechas del ciclo de facturación y días restantes
 */
export function calculateBillingDates(cutoffDay = DEFAULT_CUTOFF_DAY, paymentDueDay = DEFAULT_PAYMENT_DUE_DAY, refDate = new Date()) {
  const year = refDate.getFullYear()
  const month = refDate.getMonth()
  const day = refDate.getDate()

  // 1. Próxima fecha de corte
  let cutoffYear = year
  let cutoffMonth = month
  if (day > cutoffDay) {
    cutoffMonth += 1
    if (cutoffMonth > 11) {
      cutoffMonth = 0
      cutoffYear += 1
    }
  }
  const maxCutoffDays = new Date(cutoffYear, cutoffMonth + 1, 0).getDate()
  const actualCutoffDay = Math.min(cutoffDay, maxCutoffDays)
  const cutoffDate = new Date(cutoffYear, cutoffMonth, actualCutoffDay)

  // 2. Próxima fecha límite de pago
  let dueYear = year
  let dueMonth = month
  if (day > paymentDueDay) {
    dueMonth += 1
    if (dueMonth > 11) {
      dueMonth = 0
      dueYear += 1
    }
  }
  const maxDueDays = new Date(dueYear, dueMonth + 1, 0).getDate()
  const actualDueDay = Math.min(paymentDueDay, maxDueDays)
  const dueDate = new Date(dueYear, dueMonth, actualDueDay)

  const msPerDay = 1000 * 60 * 60 * 24
  const todayZero = new Date(year, month, day)

  const daysUntilCutoff = Math.round((cutoffDate - todayZero) / msPerDay)
  const daysUntilDue = Math.round((dueDate - todayZero) / msPerDay)

  const pad = (n) => String(n).padStart(2, '0')
  const cutoffDateStr = `${cutoffYear}-${pad(cutoffMonth + 1)}-${pad(actualCutoffDay)}`
  const dueDateStr = `${dueYear}-${pad(dueMonth + 1)}-${pad(actualDueDay)}`

  return {
    cutoffDate,
    cutoffDateStr,
    actualCutoffDay,
    daysUntilCutoff,
    dueDate,
    dueDateStr,
    actualDueDay,
    daysUntilDue,
    isCutoffToday: daysUntilCutoff === 0,
    isDueToday: daysUntilDue === 0,
    isCutoffSoon: daysUntilCutoff > 0 && daysUntilCutoff <= 3,
    isDueUrgent: daysUntilDue >= 0 && daysUntilDue <= 3,
    isDueWarning: daysUntilDue > 3 && daysUntilDue <= 7
  }
}

/**
 * Deuda real de la tarjeta considerando abonos parciales.
 * Un abono parcial que no alcanza a saldar un consumo completo no marca nada como
 * pagado, pero igual reduce la deuda: ese "crédito" es lo pagado que todavía no se
 * ha aplicado a consumos (pagos totales − consumos saldados por pagos).
 */
export function computeCardDebt(charges = [], payments = []) {
  const unpaid = charges
    .filter(c => !c.is_paid)
    .reduce((acc, c) => acc + (Number(c.amount) || 0), 0)
  const settledByPayments = charges
    .filter(c => c.is_paid && c.payment_id)
    .reduce((acc, c) => acc + (Number(c.amount) || 0), 0)
  const totalPaid = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0)
  const unappliedCredit = Math.max(0, totalPaid - settledByPayments)
  return Math.max(0, Math.round((unpaid - unappliedCredit) * 100) / 100)
}

export function CreditCardProvider({ children, onTransactionCreated }) {
  const { user } = useAuth()
  const userId = user?.id

  const [card, setCard] = useState({
    id: null,
    name: 'Tarjeta Principal',
    last_four_digits: '1024',
    credit_limit: DEFAULT_CREDIT_LIMIT,
    cutoff_day: DEFAULT_CUTOFF_DAY,
    payment_due_day: DEFAULT_PAYMENT_DUE_DAY,
    color: 'indigo'
  })

  const [charges, setCharges] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(false)
  const [initialLoaded, setInitialLoaded] = useState(false)

  // Evita crear dos tarjetas si la carga corre dos veces a la vez (React StrictMode)
  const creatingCardRef = useRef(null)

  // Cargar datos desde Supabase (única fuente de verdad)
  const loadCardData = useCallback(async () => {
    if (!userId) {
      setCard({
        id: null,
        name: 'Tarjeta Principal',
        last_four_digits: '1024',
        credit_limit: DEFAULT_CREDIT_LIMIT,
        cutoff_day: DEFAULT_CUTOFF_DAY,
        payment_due_day: DEFAULT_PAYMENT_DUE_DAY,
        color: 'indigo'
      })
      setCharges([])
      setPayments([])
      setInitialLoaded(true)
      return
    }

    setLoading(true)

    // Limpieza única del caché local antiguo (podía mostrar datos ya borrados)
    try { localStorage.removeItem(`tutufin_credit_card_data_${userId}`) } catch { /* sin almacenamiento */ }

    // 2. Sincronizar con Supabase
    try {
      // A. Obtener o crear configuración de la tarjeta
      let activeCard = null
      const { data: cardsData, error: cardError } = await supabase
        .from('credit_cards')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .limit(1)

      if (!cardError && cardsData && cardsData.length > 0) {
        activeCard = cardsData[0]
      } else if (!cardError) {
        // No existe tarjeta para este usuario: crearla una sola vez
        if (!creatingCardRef.current) {
          creatingCardRef.current = supabase
            .from('credit_cards')
            .insert([{
              user_id: userId,
              name: 'Tarjeta Principal',
              last_four_digits: '0000',
              credit_limit: DEFAULT_CREDIT_LIMIT,
              cutoff_day: DEFAULT_CUTOFF_DAY,
              payment_due_day: DEFAULT_PAYMENT_DUE_DAY,
              color: 'indigo',
              is_active: true
            }])
            .select()
            .then(async (res) => {
              if (!res.error) return res.data?.[0] || null
              // Otra carga la creó primero (índice único): leer la existente
              const { data } = await supabase
                .from('credit_cards').select('*').eq('user_id', userId)
                .order('created_at', { ascending: true }).limit(1)
              return data?.[0] || null
            })
            .finally(() => { creatingCardRef.current = null })
        }
        activeCard = await creatingCardRef.current
      }

      if (activeCard) {
        setCard(activeCard)

        // B. Obtener consumos de la tarjeta
        const { data: expensesData, error: expError } = await supabase
          .from('credit_card_expenses')
          .select('*')
          .eq('user_id', userId)
          .eq('card_id', activeCard.id)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })

        // C. Obtener historial de pagos
        const { data: paymentsData, error: payError } = await supabase
          .from('credit_card_payments')
          .select('*')
          .eq('user_id', userId)
          .eq('card_id', activeCard.id)
          .order('payment_date', { ascending: false })
          .order('created_at', { ascending: false })

        const loadedCharges = (!expError && expensesData) ? expensesData : []
        const loadedPayments = (!payError && paymentsData) ? paymentsData : []

        if (expError) console.error('[Tarjeta] Error al cargar consumos:', expError.message)
        if (payError) console.error('[Tarjeta] Error al cargar pagos:', payError.message)

        setCharges(loadedCharges)
        setPayments(loadedPayments)
      }
    } catch (error) {
      console.error('[Tarjeta] Error al cargar datos:', error?.message)
    } finally {
      setLoading(false)
      setInitialLoaded(true)
    }
  }, [userId])

  useEffect(() => {
    loadCardData()
  }, [loadCardData])

  // Métricas calculadas
  const limit = useMemo(() => {
    return Number(card?.credit_limit) || DEFAULT_CREDIT_LIMIT
  }, [card?.credit_limit])

  const cutoffDay = useMemo(() => {
    return Number(card?.cutoff_day) || DEFAULT_CUTOFF_DAY
  }, [card?.cutoff_day])

  const paymentDueDay = useMemo(() => {
    return Number(card?.payment_due_day) || DEFAULT_PAYMENT_DUE_DAY
  }, [card?.payment_due_day])

  // Deuda actual pendiente: suma de compras con is_paid === false
  const currentDebt = useMemo(() => computeCardDebt(charges, payments), [charges, payments])

  // Crédito disponible: límite menos la deuda pendiente
  const availableCredit = useMemo(() => {
    return Math.max(0, Math.round((limit - currentDebt) * 100) / 100)
  }, [limit, currentDebt])

  // Porcentaje de utilización
  const utilizationPercent = useMemo(() => {
    if (limit <= 0) return 0
    return Math.min(100, Math.max(0, Math.round((currentDebt / limit) * 100)))
  }, [currentDebt, limit])

  // Información de fechas clave del ciclo
  const billingDates = useMemo(() => {
    return calculateBillingDates(cutoffDay, paymentDueDay)
  }, [cutoffDay, paymentDueDay])

  // 1. Registrar Consumo con Tarjeta
  const addCharge = useCallback(async ({ merchant, amount, category, date, description, recurringId = null }) => {
    const numAmount = Number(amount) || 0
    if (numAmount <= 0) return { success: false, error: 'Monto inválido' }

    if (numAmount > availableCredit) {
      return {
        success: false,
        error: `El monto (RD$${numAmount.toLocaleString()}) supera tu crédito disponible actual (RD$${availableCredit.toLocaleString()}).`
      }
    }

    const merchantName = (merchant || description || 'Consumo con Tarjeta').trim()
    const chargeDate = date || getLocalDateString()
    const cardId = card?.id

    const newExpenseObj = {
      id: `charge_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      user_id: userId,
      card_id: cardId,
      merchant: merchantName,
      description: description || merchantName,
      amount: numAmount,
      category: category || 'otros_gastos',
      date: chargeDate,
      is_paid: false,
      created_at: new Date().toISOString()
    }

    // Actualización optimista de UI
    setCharges(prev => [newExpenseObj, ...prev])

    // Guardar en Supabase; si falla, quitar el registro optimista y avisar
    // (antes quedaba solo en el navegador con un ID falso y nunca se sincronizaba)
    try {
      if (!userId || !cardId) throw new Error('No se pudo identificar tu tarjeta. Recarga la página.')
      const { data, error } = await supabase
        .from('credit_card_expenses')
        .insert([{
          user_id: userId,
          card_id: cardId,
          merchant: merchantName,
          description: description || merchantName,
          amount: numAmount,
          category: category || 'otros_gastos',
          date: chargeDate,
          is_paid: false,
          ...(recurringId ? { recurring_id: recurringId } : {})
        }])
        .select()

      if (error) throw error
      if (data && data.length > 0) {
        setCharges(prev => prev.map(c => c.id === newExpenseObj.id ? data[0] : c))
      }
    } catch (err) {
      setCharges(prev => prev.filter(c => c.id !== newExpenseObj.id))
      return { success: false, error: err?.message || 'Error al guardar el consumo.' }
    }

    return { success: true }
  }, [availableCredit, card?.id, userId])

  // 2. Eliminar Consumo
  // supabase-js no lanza excepciones: hay que revisar `error`. Si falla, se avisa
  // y se recarga desde la base de datos para que la pantalla no mienta.
  const reportAndReload = useCallback((action, error) => {
    console.error(`[Tarjeta] ${action}:`, error?.message || error)
    window.alert(`No se pudo ${action}. Inténtalo de nuevo.\n\n${error?.message || ''}`)
    loadCardData()
  }, [loadCardData])

  const deleteCharge = useCallback(async (chargeId) => {
    if (!userId) return
    setCharges(prev => prev.filter(c => c.id !== chargeId))
    const { error } = await supabase
      .from('credit_card_expenses')
      .delete()
      .eq('id', chargeId)
      .eq('user_id', userId)
    if (error) reportAndReload('eliminar el consumo', error)
  }, [userId, reportAndReload])

  // 3. Alternar estado pagado de un consumo individual
  const toggleChargePaid = useCallback(async (chargeId, currentIsPaid) => {
    const nextStatus = !currentIsPaid
    setCharges(prev => prev.map(c => c.id === chargeId ? { ...c, is_paid: nextStatus } : c))

    if (!userId) return
    const { error } = await supabase
      .from('credit_card_expenses')
      .update({ is_paid: nextStatus })
      .eq('id', chargeId)
      .eq('user_id', userId)
    if (error) reportAndReload('actualizar el consumo', error)
  }, [userId, reportAndReload])

  // 4. Pagar Tarjeta / Abonar
  // Al pagar:
  // - Registra el pago en credit_card_payments
  // - Marca los consumos pendientes correspondientes como is_paid = true
  // - Inserta el egreso en transactions (categoría deudas) para descontar de la quincena
  // - Libera el crédito disponible inmediatamente
  const payCard = useCallback(async ({ amount, date, description, paymentType = 'full' }) => {
    const numAmount = Number(amount) || 0
    if (numAmount <= 0) return { success: false, error: 'Monto a pagar inválido' }
    if (!userId || !card?.id) {
      return { success: false, error: 'No se pudo identificar tu tarjeta. Recarga la página e intenta de nuevo.' }
    }

    const payDate = date || getLocalDateString()
    const payDesc = description?.trim() || `Pago Tarjeta de Crédito (RD$${numAmount.toLocaleString()})`

    setLoading(true)
    try {
      // Pago + egreso en la quincena + consumos saldados (FIFO) en una sola operación atómica
      const { error } = await supabase.rpc('pay_credit_card', {
        p_card_id: card.id,
        p_amount: numAmount,
        p_date: payDate,
        p_payment_type: paymentType,
        p_notes: payDesc
      })
      if (error) throw error
    } catch (err) {
      setLoading(false)
      return { success: false, error: err?.message || 'Error al procesar el pago.' }
    }

    await loadCardData()

    // Notificar a la vista de quincenas de TuTuFin para actualizar el saldo en efectivo
    if (onTransactionCreated) {
      onTransactionCreated(payDate)
    }

    setLoading(false)
    return { success: true }
  }, [card?.id, userId, onTransactionCreated, loadCardData])

  // 5. Actualizar Configuración de la Tarjeta (Límite, Corte, Pago, Nombre, etc.)
  const updateCardConfig = useCallback(async ({ limit: newLimit, cutoff_day, payment_due_day, name, last_four_digits }) => {
    const updatedCard = {
      ...card,
      credit_limit: newLimit !== undefined ? Number(newLimit) : card.credit_limit,
      cutoff_day: cutoff_day !== undefined ? Number(cutoff_day) : card.cutoff_day,
      payment_due_day: payment_due_day !== undefined ? Number(payment_due_day) : card.payment_due_day,
      name: name !== undefined ? name : card.name,
      last_four_digits: last_four_digits !== undefined ? last_four_digits : card.last_four_digits
    }

    setCard(updatedCard)

    if (userId && card.id) {
      const { error } = await supabase
          .from('credit_cards')
          .update({
            credit_limit: updatedCard.credit_limit,
            cutoff_day: updatedCard.cutoff_day,
            payment_due_day: updatedCard.payment_due_day,
            name: updatedCard.name,
            last_four_digits: updatedCard.last_four_digits,
            updated_at: new Date().toISOString()
          })
          .eq('id', card.id)
          .eq('user_id', userId)
      if (error) reportAndReload('guardar la configuración de la tarjeta', error)
    }
  }, [card, userId, reportAndReload])

  const value = {
    card,
    limit,
    cutoffDay,
    paymentDueDay,
    currentDebt,
    availableCredit,
    utilizationPercent,
    billingDates,
    charges,
    payments,
    loading,
    initialLoaded,
    addCharge,
    deleteCharge,
    toggleChargePaid,
    payCard,
    updateCardConfig,
    refreshCardData: loadCardData
  }

  return (
    <CreditCardContext.Provider value={value}>
      {children}
    </CreditCardContext.Provider>
  )
}

export const useCreditCard = () => {
  const context = useContext(CreditCardContext)
  if (!context) {
    throw new Error('useCreditCard debe usarse dentro de CreditCardProvider')
  }
  return context
}
