import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useCooperativa } from '../context/CooperativaContext'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, CATEGORY_IDS, DEFAULT_EXCHANGE_RATES, RATE_STORAGE_KEY, getFortnightFromDate, getLocalDateString } from '../lib/constants'
import confetti from 'canvas-confetti'
import {
  X,
  DollarSign,
  Calendar,
  Tag,
  FileText,
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  AlertCircle,
  Check,
  Info,
  Building2,
  Sparkles,
  Scale
} from 'lucide-react'

const COOP_CATEGORY = CATEGORY_IDS.COOP
const ADJUSTMENT_CATEGORY = CATEGORY_IDS.ADJUSTMENT

// Última tasa usada por moneda (para no reescribirla cada vez)
const loadLastRates = () => {
  try {
    return { ...DEFAULT_EXCHANGE_RATES, ...JSON.parse(localStorage.getItem(RATE_STORAGE_KEY) || '{}') }
  } catch {
    return { ...DEFAULT_EXCHANGE_RATES }
  }
}

export default function TransactionFormModal({
  isOpen,
  onClose,
  user: userProp,
  transactionToEdit = null,
  defaultFortnight = 1,
  selectedMonth = '10',
  selectedYear = 2026,
  isAdjustment = false,
  onSuccess
}) {
  const { user: authUser } = useAuth()
  const activeUser = userProp || authUser

  // Cooperativa Context hook
  const { accounts: coopAccounts = [], refreshAccounts: refreshCoopAccounts } = useCooperativa() || {}

  const [type, setType] = useState('expense') // 'expense' or 'income'
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('DOP') // 'DOP', 'USD', 'EUR'
  const [exchangeRate, setExchangeRate] = useState('1')
  // null = automática (según la fecha); 1 o 2 = quincena elegida a mano sin tocar la fecha real
  const [fortnightOverride, setFortnightOverride] = useState(null)
  const [category, setCategory] = useState('')
  const [date, setDate] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  // Cooperativa target account state
  const [targetCoopAccountId, setTargetCoopAccountId] = useState('')
  const [newCoopAccountName, setNewCoopAccountName] = useState('Ahorro Ordinario')

  const isCoopTransfer = category === COOP_CATEGORY
  const isAdjustmentCategory = category === ADJUSTMENT_CATEGORY

  useEffect(() => {
    if (!isOpen) return

    setErrorMessage(null)

    if (transactionToEdit) {
      const txCurrency = transactionToEdit.currency || 'DOP'
      setCurrency(txCurrency)
      setExchangeRate(String(transactionToEdit.exchange_rate || 1))
      setFortnightOverride(transactionToEdit.fortnight_override || null)
      setType(transactionToEdit.type || 'expense')
      const shownAmount = txCurrency !== 'DOP' && transactionToEdit.original_amount
        ? transactionToEdit.original_amount
        : transactionToEdit.amount
      setAmount(shownAmount ? String(shownAmount) : '')
      setCategory(transactionToEdit.category || '')
      setDate(transactionToEdit.date || getLocalDateString())
      setDescription(transactionToEdit.description || '')
    } else {
      // Para un nuevo registro, verificar si se solicitó quincena 2 específicamente en un mes distinto
      const today = getLocalDateString()
      setCurrency('DOP')
      setExchangeRate('1')
      setFortnightOverride(null)
      setDate(today)
      setType('expense')
      setAmount('')
      if (isAdjustment) {
        setCategory(ADJUSTMENT_CATEGORY)
        setDescription('Ajuste de conciliación bancaria / descuadre')
      } else {
        setCategory(EXPENSE_CATEGORIES[0].id)
        setDescription('')
      }
    }
  }, [isOpen, transactionToEdit, isAdjustment])

  // Select default coop account if available
  useEffect(() => {
    if (coopAccounts && coopAccounts.length > 0 && !targetCoopAccountId) {
      setTargetCoopAccountId(coopAccounts[0].id)
    }
  }, [coopAccounts, targetCoopAccountId])

  // Actualizar categoría por defecto al cambiar tipo si está vacía
  const handleTypeChange = (newType) => {
    setType(newType)
    if (isAdjustmentCategory) {
      // Mantener categoría de ajuste en ambos tipos
      return
    }
    if (newType === 'income') {
      setCategory(INCOME_CATEGORIES[0].id)
    } else {
      setCategory(EXPENSE_CATEGORIES[0].id)
    }
  }

  // Activar modo Aporte a Cooperativa rápidamente
  const handleSelectCoopTransfer = () => {
    setType('expense')
    setCategory(COOP_CATEGORY)
  }

  // Activar modo Ajuste de Conciliación rápidamente
  const handleSelectAdjustment = () => {
    setCategory(ADJUSTMENT_CATEGORY)
    if (!description) {
      setDescription('Ajuste de conciliación bancaria / descuadre')
    }
  }

  // Calcular el último día del mes correspondiente a la fecha actual seleccionada
  const getEndOfMonthDate = () => {
    try {
      const parts = date ? date.split('-') : [String(selectedYear), String(selectedMonth), '01']
      const y = parseInt(parts[0], 10) || selectedYear
      const m = parseInt(parts[1], 10) || parseInt(selectedMonth, 10)
      const lastDay = new Date(y, m, 0).getDate()
      const formattedM = String(m).padStart(2, '0')
      const formattedD = String(lastDay).padStart(2, '0')
      return `${y}-${formattedM}-${formattedD}`
    } catch {
      return `${selectedYear}-${selectedMonth}-30`
    }
  }

  if (!isOpen) return null

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const dateFortnight = getFortnightFromDate(date)
  const detectedFortnight = fortnightOverride || dateFortnight

  const handleCurrencyChange = (newCurrency) => {
    setCurrency(newCurrency)
    setExchangeRate(String(loadLastRates()[newCurrency] || 1))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    // 1. Validación de monto
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      const msg = 'Por favor introduce un monto numérico válido mayor a 0.'
      setErrorMessage(msg)
      return
    }

    // Conversión a DOP (En base de datos siempre se almacenan pesos dominicanos DOP)
    const rate = currency === 'DOP' ? 1 : parseFloat(exchangeRate)
    if (isNaN(rate) || rate <= 0) {
      setErrorMessage('Escribe una tasa de cambio válida (ej. 1 USD = 60.50 RD$).')
      return
    }
    const amountInDOP = Math.round(numAmount * rate * 100) / 100
    const currencyFields = {
      currency,
      original_amount: currency === 'DOP' ? null : numAmount,
      exchange_rate: currency === 'DOP' ? null : rate
    }
    if (currency !== 'DOP') {
      try {
        localStorage.setItem(RATE_STORAGE_KEY, JSON.stringify({ ...loadLastRates(), [currency]: rate }))
      } catch { /* sin almacenamiento local */ }
    }

    // 2. Validación de categoría
    if (!category || !category.trim()) {
      const msg = 'Por favor selecciona una categoría para el movimiento.'
      setErrorMessage(msg)
      return
    }

    // 3. Validación y normalización de fecha (soporta cualquier fecha válida como 30 de septiembre)
    if (!date) {
      const msg = 'Por favor selecciona una fecha válida para el movimiento.'
      setErrorMessage(msg)
      return
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/
    if (!datePattern.test(date)) {
      const msg = 'El formato de fecha no es válido (debe ser AAAA-MM-DD).'
      setErrorMessage(msg)
      return
    }

    // 4. Verificación y resolución segura del identificador del usuario (user_id)
    setLoading(true)

    let currentUserId = activeUser?.id

    // Si el usuario en memoria no tiene id, verificar sesión directamente con Supabase
    if (!currentUserId) {
      try {
        const { data: userData, error: userError } = await supabase.auth.getUser()
        if (userError || !userData?.user) {
          const { data: sessionData } = await supabase.auth.getSession()
          currentUserId = sessionData?.session?.user?.id
        } else {
          currentUserId = userData.user.id
        }
      } catch (err) {
        console.error('Error al resolver sesión del usuario:', err)
      }
    }

    if (!currentUserId) {
      const authErrMsg = 'No se detectó una sesión activa de usuario. Por favor inicia sesión nuevamente.'
      console.error('Error al guardar transacción:', authErrMsg)
      setErrorMessage(authErrMsg)
      setLoading(false)
      return
    }

    // Preparar descripción si es transferencia a cooperativa y no se especificó concepto
    let finalDescription = description.trim()
    if (isCoopTransfer && !finalDescription) {
      const targetAcc = coopAccounts.find(a => a.id === targetCoopAccountId)
      finalDescription = `Aporte a Cooperativa: ${targetAcc?.name || newCoopAccountName || 'Ahorro'}`
    }

    // 5. Preparar carga útil para Supabase (monto convertido a DOP)
    const payload = {
      user_id: currentUserId,
      amount: amountInDOP,
      type,
      category,
      date,
      description: finalDescription || null,
      fortnight_override: fortnightOverride,
      ...currencyFields
    }

    // Un movimiento ligado a una meta, cooperativa o pago de tarjeta no puede cambiar
    // de monto ni de tipo: desincronizaría esos saldos. Hay que borrarlo y registrarlo de nuevo.
    const isLinked = transactionToEdit && (transactionToEdit.goal_id || transactionToEdit.coop_account_id || transactionToEdit.card_payment_id)
    if (isLinked && (Number(transactionToEdit.amount) !== amountInDOP || transactionToEdit.type !== type)) {
      setErrorMessage('Este movimiento está ligado a una meta, cuenta cooperativa o pago de tarjeta. Para cambiar el monto o el tipo, bórralo y regístralo de nuevo (al borrarlo se revierte automáticamente).')
      setLoading(false)
      return
    }

    try {
      if (transactionToEdit) {
        // ACTUALIZACIÓN DE TRANSACCIÓN EXISTENTE
        const { error } = await supabase
          .from('transactions')
          .update({
            amount: amountInDOP,
            type,
            category,
            date,
            description: finalDescription || null,
            fortnight_override: fortnightOverride,
            ...currencyFields,
            updated_at: new Date().toISOString()
          })
          .eq('id', transactionToEdit.id)
          .eq('user_id', currentUserId)

        if (error) throw error
      } else if (isCoopTransfer) {
        // APORTE A COOPERATIVA: movimiento + saldo de la cuenta en una sola operación atómica.
        // Los IDs locales (coop_...) no existen en Supabase: en ese caso se crea la cuenta.
        const isRealAccountId = /^[0-9a-f-]{36}$/i.test(targetCoopAccountId || '')
        const { data: newTxId, error } = await supabase.rpc('coop_transfer', {
          p_account_id: isRealAccountId ? targetCoopAccountId : null,
          p_amount: amountInDOP,
          p_date: date,
          p_description: finalDescription || null,
          p_new_account_name: newCoopAccountName.trim() || 'Ahorro Ordinario'
        })
        if (error) throw error
        if (newTxId && (fortnightOverride || currency !== 'DOP')) {
          await supabase.from('transactions')
            .update({ fortnight_override: fortnightOverride, ...currencyFields })
            .eq('id', newTxId)
        }
        if (refreshCoopAccounts) await refreshCoopAccounts()
      } else {
        // INSERCIÓN DE NUEVA TRANSACCIÓN (Descuenta de balance disponible de la quincena)
        const { error } = await supabase
          .from('transactions')
          .insert([payload])

        if (error) throw error
      }

      if (!transactionToEdit) {
        if (type === 'income' || isCoopTransfer) {
          try {
            confetti({
              particleCount: 45,
              spread: 60,
              origin: { y: 0.7 }
            })
          } catch {
            // Ignorar si confetti falla
          }
        }
      }

      // Notificar al componente padre pasando la fecha del movimiento guardado
      if (onSuccess) {
        onSuccess(date)
      }
      onClose()

    } catch (err) {
      // Impresión estricta de error requerida
      console.error("Error al guardar transacción:", err.message || err)
      
      let userFriendlyMsg = err.message || 'Error al guardar la transacción.'
      if (err.message?.includes('relation "public.transactions" does not exist') || err.code === '42P01') {
        userFriendlyMsg = 'La tabla "transactions" no existe en Supabase. Asegúrate de haber ejecutado el script SQL en el panel de Supabase.'
      } else if (err.message?.includes('Row Level Security') || err.message?.includes('row-level security')) {
        userFriendlyMsg = 'Error de permisos RLS en Supabase: Verifica que la política de INSERT esté activa para usuarios autenticados.'
      }

      setErrorMessage(userFriendlyMsg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-800 flex-shrink-0">
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <span>{transactionToEdit ? 'Editar Movimiento' : isAdjustmentCategory ? 'Ajuste de Conciliación Bancaria' : 'Registrar Nuevo Movimiento'}</span>
              {isCoopTransfer && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  Cooperativa
                </span>
              )}
              {isAdjustmentCategory && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Conciliación
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400">
              {detectedFortnight === 1 ? '1ª Quincena (Días 1-14)' : '2ª Quincena (Días 15 en adelante)'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body with natural scroll if needed */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          
          {/* Mensaje de Error Visual */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-start gap-3 text-rose-200 text-xs sm:text-sm animate-shake">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block text-rose-300">No se pudo guardar el movimiento:</span>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {/* Type Selector (Gasto vs Ingreso) + Quick Shortcuts */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-950/80 rounded-2xl border border-slate-800">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all duration-200 ${
                  type === 'expense' && !isCoopTransfer
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Gasto {isAdjustmentCategory ? '(Descuadre / Falta)' : 'Normal'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all duration-200 ${
                  type === 'income'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <ArrowDownRight className="w-4 h-4" />
                <span>Ingreso {isAdjustmentCategory ? '(Descuadre / Sobra)' : ''}</span>
              </button>
            </div>

            {/* Quick Actions Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Special Quick Action: Ajuste de Conciliación / Descuadre */}
              <button
                type="button"
                onClick={handleSelectAdjustment}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 border ${
                  isAdjustmentCategory
                    ? 'bg-amber-600/25 text-amber-300 border-amber-500/60 shadow-lg shadow-amber-950/40'
                    : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300/80 border-amber-500/20 hover:border-amber-500/40'
                }`}
              >
                <Scale className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                <span className="truncate">Conciliación / Descuadre</span>
              </button>

              {/* Special Quick Action: Aporte / Transferencia a Cooperativa */}
              <button
                type="button"
                onClick={handleSelectCoopTransfer}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 border ${
                  isCoopTransfer
                    ? 'bg-violet-600/25 text-violet-300 border-violet-500/60 shadow-lg shadow-violet-950/40'
                    : 'bg-violet-500/10 hover:bg-violet-500/20 text-violet-300/80 border-violet-500/20 hover:border-violet-500/40'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
                <span className="truncate">Aporte a Cooperativa</span>
              </button>
            </div>

            {/* Helper box for Adjustment mode */}
            {isAdjustmentCategory && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1.5 animate-fadeIn">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <Scale className="w-4 h-4 text-amber-400" />
                  <span>Ajuste de Conciliación de Saldo</span>
                </div>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  Permite cuadrar céntimos, cobros fantasma o comisiones del banco sin distorsionar tus categorías de gastos habituales.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                  <span className={`px-2 py-0.5 rounded-lg border font-semibold ${type === 'expense' ? 'bg-rose-500/30 text-rose-200 border-rose-500/50' : 'bg-slate-900/60 text-slate-400 border-slate-800'}`}>
                    • Gasto: Falta dinero en banco vs TuTuFin
                  </span>
                  <span className={`px-2 py-0.5 rounded-lg border font-semibold ${type === 'income' ? 'bg-emerald-500/30 text-emerald-200 border-emerald-500/50' : 'bg-slate-900/60 text-slate-400 border-slate-800'}`}>
                    • Ingreso: Sobra dinero en banco vs TuTuFin
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Amount input & Multimoneda con Conversión a DOP */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-300">
                Monto
              </label>
              <span className="text-[11px] text-slate-400">
                Moneda base en BD: <span className="text-emerald-400 font-bold">DOP</span>
              </span>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-2.5 text-base sm:text-lg font-bold text-slate-400">
                  {currency === 'EUR' ? '€' : '$'}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-base sm:text-lg font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
                />
              </div>
              <div className="w-28 flex-shrink-0">
                <select
                  value={currency}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="w-full h-full px-3 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-xs sm:text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition cursor-pointer"
                >
                  <option value="DOP" className="bg-slate-900 text-white">DOP ($)</option>
                  <option value="USD" className="bg-slate-900 text-white">USD ($)</option>
                  <option value="EUR" className="bg-slate-900 text-white">EUR (€)</option>
                </select>
              </div>
            </div>

            {/* Tasa editable para USD o EUR (la del día de tu banco) */}
            {currency !== 'DOP' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 font-medium animate-fadeIn">
                <label className="flex items-center gap-1.5 text-slate-300">
                  <span>Tasa: 1 {currency} = RD$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                    className="w-20 px-2 py-1 bg-slate-950/70 border border-slate-700/80 rounded-lg text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </label>
                {amount && parseFloat(amount) > 0 && parseFloat(exchangeRate) > 0 && (
                  <span className="font-semibold">
                    = RD$ {(parseFloat(amount) * parseFloat(exchangeRate)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Category Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              <span>Categoría</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Destination Cooperativa Account Selector (Visible when Coop category is selected) */}
          {isCoopTransfer && (
            <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/30 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-violet-400" />
                <span className="text-xs font-bold text-violet-200">
                  Aporte Directo a Cooperativa
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Cuenta Destino en la Cooperativa
                </label>
                {coopAccounts && coopAccounts.length > 0 ? (
                  <select
                    value={targetCoopAccountId}
                    onChange={(e) => setTargetCoopAccountId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-950/80 border border-violet-500/40 rounded-xl text-xs sm:text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50 cursor-pointer"
                  >
                    {coopAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id} className="bg-slate-900 text-white">
                        {acc.name} — (Saldo Actual: RD$ {Number(acc.balance || 0).toLocaleString()})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div>
                    <input
                      type="text"
                      value={newCoopAccountName}
                      onChange={(e) => setNewCoopAccountName(e.target.value)}
                      placeholder="Nombre de la cuenta (ej. Ahorro Ordinario)"
                      className="w-full px-3.5 py-2 bg-slate-950/80 border border-violet-500/40 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Se creará esta cuenta automáticamente en tu cooperativa con el aporte.
                    </span>
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-violet-950/40 border border-violet-500/20 text-[11px] text-violet-300/90 leading-relaxed">
                ℹ️ <strong>Lógica unificada:</strong> Este monto saldrá como gasto operativo de tu quincena (descontándose de tu balance disponible) y se sumará automáticamente al saldo de tu cuenta en la cooperativa.
              </div>
            </div>
          )}

          {/* Date Picker & Quick Fortnight shortcuts (Optimizado para Móvil: iOS & Android) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Fecha del Movimiento</span>
              </label>
              <select
                value={fortnightOverride || ''}
                onChange={(e) => setFortnightOverride(e.target.value ? Number(e.target.value) : null)}
                title="Quincena en la que cuenta este movimiento"
                className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-semibold border border-slate-700 cursor-pointer focus:outline-none"
              >
                <option value="" className="bg-slate-900">Cuenta en: {dateFortnight === 1 ? '1ª' : '2ª'} Qna (auto)</option>
                <option value="1" className="bg-slate-900">Cuenta en: 1ª Qna</option>
                <option value="2" className="bg-slate-900">Cuenta en: 2ª Qna</option>
              </select>
            </div>
            
            <div className="relative">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{ colorScheme: 'dark' }}
                className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-950/80 border border-slate-700/80 rounded-xl text-base sm:text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition cursor-pointer min-h-[44px]"
              />
            </div>

            {/* Quick date shortcuts adaptativos */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setDate(getLocalDateString())}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = (date || `${selectedYear}-${selectedMonth}-01`).split('-')
                  setDate(`${y}-${m}-01`)
                }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Día 1 (1ª Qna)
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = (date || `${selectedYear}-${selectedMonth}-01`).split('-')
                  setDate(`${y}-${m}-14`)
                }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Día 14 (Cierre 1ª Qna)
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = (date || `${selectedYear}-${selectedMonth}-01`).split('-')
                  setDate(`${y}-${m}-15`)
                }}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Día 15 (Inicio 2ª Qna)
              </button>
              <button
                type="button"
                onClick={() => setDate(getEndOfMonthDate())}
                className="px-2.5 py-1 rounded-lg text-[10px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Fin de Mes
              </button>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Descripción / Concepto (Opcional)</span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isCoopTransfer ? "Ej. Aporte quincenal a cuenta de aportaciones" : "Ej. Nómina quincenal, Despensa de fin de mes, etc."}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:bg-slate-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white shadow-lg transition-all duration-200 ${
                isCoopTransfer
                  ? 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 shadow-violet-950/50'
                  : type === 'income'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/50'
                  : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 shadow-rose-950/50'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {isCoopTransfer
                      ? 'Confirmar Transferencia'
                      : transactionToEdit
                      ? 'Actualizar'
                      : 'Guardar Movimiento'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
