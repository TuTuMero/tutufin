import React, { useState } from 'react'
import { useCreditCard } from '../context/CreditCardContext'
import { useAuth } from '../context/AuthContext'
import { formatCurrency, formatDate, EXPENSE_CATEGORIES, getLocalDateString } from '../lib/constants'
import confetti from 'canvas-confetti'
import {
  CreditCard,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  TrendingDown,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit2,
  Sparkles,
  Wifi,
  Receipt,
  Check,
  X,
  Loader2,
  Sliders,
  DollarSign,
  HelpCircle,
  FileText,
  BadgeAlert
} from 'lucide-react'

export default function CreditCardSection({ availableCashBalance = 0, onPaymentSuccess }) {
  const { user } = useAuth()
  const {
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
    addCharge,
    deleteCharge,
    toggleChargePaid,
    payCard,
    updateCardConfig
  } = useCreditCard()

  const [activeTab, setActiveTab] = useState('charges') // 'charges' | 'payments'
  const [filterPaidStatus, setFilterPaidStatus] = useState('all') // 'all' | 'pending' | 'paid'

  // Modals state
  const [showChargeModal, setShowChargeModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)

  // Charge modal fields
  const [chargeMerchant, setChargeMerchant] = useState('')
  const [chargeAmount, setChargeAmount] = useState('')
  const [chargeCategory, setChargeCategory] = useState('alimentacion')
  const [chargeDate, setChargeDate] = useState(() => getLocalDateString())
  const [chargeDescription, setChargeDescription] = useState('')
  const [chargeError, setChargeError] = useState(null)
  const [isSubmittingCharge, setIsSubmittingCharge] = useState(false)

  // Payment modal fields
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(() => getLocalDateString())
  const [paymentType, setPaymentType] = useState('full')
  const [paymentNotes, setPaymentNotes] = useState('')
  const [paymentError, setPaymentError] = useState(null)
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)

  // Settings modal fields
  const [settingLimit, setSettingLimit] = useState(String(limit))
  const [settingCutoffDay, setSettingCutoffDay] = useState(String(cutoffDay))
  const [settingPaymentDay, setSettingPaymentDay] = useState(String(paymentDueDay))
  const [settingCardName, setSettingCardName] = useState(card?.name || 'Tarjeta Principal')
  const [settingLastDigits, setSettingLastDigits] = useState(card?.last_four_digits || '1024')

  // Toast notification
  const [toast, setToast] = useState(null)
  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3800)
  }

  // Handle Add Charge
  const handleAddChargeSubmit = async (e) => {
    e.preventDefault()
    setChargeError(null)

    const num = parseFloat(chargeAmount)
    if (isNaN(num) || num <= 0) {
      setChargeError('Introduce un monto válido mayor a 0.')
      return
    }

    if (!chargeMerchant.trim()) {
      setChargeError('Indica el nombre del comercio o establecimiento.')
      return
    }

    if (num > availableCredit) {
      setChargeError(`El monto supera tu crédito disponible actual de ${formatCurrency(availableCredit, 'DOP')}.`)
      return
    }

    setIsSubmittingCharge(true)
    const res = await addCharge({
      merchant: chargeMerchant.trim(),
      amount: num,
      category: chargeCategory,
      date: chargeDate,
      description: chargeDescription.trim() || chargeMerchant.trim()
    })
    setIsSubmittingCharge(false)

    if (!res.success) {
      setChargeError(res.error || 'Error al guardar el consumo.')
      return
    }

    setShowChargeModal(false)
    setChargeMerchant('')
    setChargeAmount('')
    setChargeDescription('')
    showToast('Consumo con tarjeta registrado exitosamente.')
  }

  // Handle Pay Card
  const handlePayCardSubmit = async (e) => {
    e.preventDefault()
    setPaymentError(null)

    const num = parseFloat(paymentAmount)
    if (isNaN(num) || num <= 0) {
      setPaymentError('Introduce un monto a pagar válido mayor a 0.')
      return
    }

    if (num > currentDebt) {
      setPaymentError(`El monto a pagar (RD$${num.toLocaleString()}) supera tu deuda pendiente de ${formatCurrency(currentDebt, 'DOP')}.`)
      return
    }

    setIsSubmittingPayment(true)
    const res = await payCard({
      amount: num,
      date: paymentDate,
      description: paymentNotes.trim() || `Pago Tarjeta de Crédito TuTuFin (RD$${num.toLocaleString()})`,
      paymentType: num >= currentDebt ? 'full' : 'partial'
    })
    setIsSubmittingPayment(false)

    if (!res.success) {
      setPaymentError(res.error || 'Error al procesar el pago.')
      return
    }

    try {
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.6 }
      })
    } catch (e) {}

    setShowPaymentModal(false)
    setPaymentAmount('')
    setPaymentNotes('')
    showToast('¡Pago aplicado! Se debitó de tus quincenas y tu crédito fue liberado.')

    if (onPaymentSuccess) {
      onPaymentSuccess(paymentDate)
    }
  }

  // Handle Settings Submit
  const handleSaveSettings = (e) => {
    e.preventDefault()
    const newLimit = parseFloat(settingLimit)
    const newCutoff = parseInt(settingCutoffDay, 10)
    const newDue = parseInt(settingPaymentDay, 10)

    if (isNaN(newLimit) || newLimit < 500) {
      alert('El límite debe ser de al menos RD$500.')
      return
    }
    if (isNaN(newCutoff) || newCutoff < 1 || newCutoff > 31) {
      alert('El día de corte debe estar entre 1 y 31.')
      return
    }
    if (isNaN(newDue) || newDue < 1 || newDue > 31) {
      alert('El día límite de pago debe estar entre 1 y 31.')
      return
    }

    updateCardConfig({
      limit: newLimit,
      cutoff_day: newCutoff,
      payment_due_day: newDue,
      name: settingCardName.trim() || 'Tarjeta Principal',
      last_four_digits: settingLastDigits.trim() || '1024'
    })

    setShowSettingsModal(false)
    showToast('Configuración de la tarjeta actualizada correctamente.')
  }

  // Filter charges
  const filteredCharges = charges.filter(c => {
    if (filterPaidStatus === 'pending') return !c.is_paid
    if (filterPaidStatus === 'paid') return c.is_paid
    return true
  })

  const userDisplayName = user?.email
    ? user.email.replace('@tutufin.local', '').split('@')[0].toUpperCase()
    : 'USUARIO TUTUFIN'

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">

      {/* Floating Toast */}
      {toast && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 p-4 rounded-2xl bg-emerald-600/95 text-white border border-emerald-400/40 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-200 flex-shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">{toast}</span>
        </div>
      )}

      {/* ── Main Top Hero Banner ────────────────────────────────────────── */}
      <div className="relative rounded-3xl p-6 sm:p-8 glass-card border border-amber-500/25 bg-slate-900/85 shadow-2xl overflow-hidden">
        {/* Glow ambient spots */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -ml-16 -mb-16" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold mb-3">
              <CreditCard className="w-3.5 h-3.5" />
              <span>{card?.name || 'Tarjeta de Crédito'}</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-300 font-bold">Límite {formatCurrency(limit, 'DOP')}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Control de Tarjeta & Línea de Crédito
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-xl leading-relaxed">
              Tus compras <strong className="text-amber-300 font-semibold">no tocan tu efectivo diario</strong>. Al hacer el <strong className="text-emerald-400 font-semibold">pago o abono</strong>, se debita de tu quincena y liberas crédito disponible de inmediato.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setChargeAmount('')
                setChargeMerchant('')
                setChargeDescription('')
                setChargeError(null)
                setShowChargeModal(true)
              }}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-500 hover:to-orange-500 shadow-xl shadow-amber-950/60 transition hover:scale-105 active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Registrar Consumo</span>
            </button>

            <button
              onClick={() => {
                setPaymentAmount(currentDebt > 0 ? String(currentDebt) : '')
                setPaymentError(null)
                setShowPaymentModal(true)
              }}
              disabled={currentDebt <= 0}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-xl shadow-emerald-950/60 transition hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <ArrowDownRight className="w-4 h-4 stroke-[2.5]" />
              <span>Pagar Tarjeta / Abonar</span>
            </button>

            <button
              onClick={() => {
                setSettingLimit(String(limit))
                setSettingCutoffDay(String(cutoffDay))
                setSettingPaymentDay(String(paymentDueDay))
                setSettingCardName(card?.name || 'Tarjeta Principal')
                setSettingLastDigits(card?.last_four_digits || '1024')
                setShowSettingsModal(true)
              }}
              title="Configurar Fechas y Límite"
              className="p-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
            >
              <Sliders className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Main Metrics Ribbon: Límite Total, Crédito Disponible, Deuda Actual ──────────────── */}
        <div className="relative z-10 mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          {/* Límite Total */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                Límite Total Aprobado
              </span>
              <div className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {formatCurrency(limit, 'DOP')}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Línea fija bancaria</span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-slate-800/70 border border-slate-700/60 flex items-center justify-center text-slate-300">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>

          {/* Crédito Disponible */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-emerald-500/30 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-emerald-400 block mb-1">
                Crédito Disponible
              </span>
              <div className="text-xl sm:text-2xl font-black text-emerald-300 tracking-tight">
                {formatCurrency(availableCredit, 'DOP')}
              </div>
              <span className="text-[10px] text-emerald-500/80 mt-0.5 block">Libre para nuevas compras</span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
          </div>

          {/* Deuda Actual Pendiente */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-rose-500/30 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-rose-400 block mb-1">
                Deuda Actual Pendiente
              </span>
              <div className={`text-xl sm:text-2xl font-black tracking-tight ${currentDebt > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                {formatCurrency(currentDebt, 'DOP')}
              </div>
              <span className="text-[10px] text-rose-500/80 mt-0.5 block">
                {currentDebt > 0 ? `${utilizationPercent}% de línea ocupada` : 'Sin saldo adeudado'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>

        </div>

      </div>

      {/* ── APARTADO DE FECHAS CLAVE: Fecha de Corte y Fecha Límite de Pago ──────────────── */}
      <div className="rounded-3xl p-6 sm:p-7 glass-card border border-indigo-500/20 bg-slate-900/80 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Fechas Clave & Ciclo de Facturación
              </h3>
              <p className="text-xs text-slate-400">
                Monitorea el corte mensual y tu límite de pago para evitar recargos e intereses bancarios.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setSettingLimit(String(limit))
              setSettingCutoffDay(String(cutoffDay))
              setSettingPaymentDay(String(paymentDueDay))
              setShowSettingsModal(true)
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 transition w-fit"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Editar Días del Ciclo</span>
          </button>
        </div>

        {/* 2 Column Cards: Corte vs Pago */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">

          {/* Tarjeta: Fecha de Corte */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800/80 relative overflow-hidden flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400/90 block mb-1">
                  Fecha de Corte Mensual
                </span>
                <div className="text-xl sm:text-2xl font-extrabold text-white flex items-baseline gap-2">
                  <span>Día {cutoffDay} de cada mes</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Próximo corte: <strong className="text-slate-200">{formatDate(billingDates.cutoffDateStr)}</strong>
                </div>
              </div>

              {/* Countdown badge */}
              <div className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                billingDates.isCutoffToday
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                  : billingDates.isCutoffSoon
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}>
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {billingDates.isCutoffToday
                    ? '¡Corta Hoy!'
                    : billingDates.daysUntilCutoff === 1
                    ? 'Falta 1 día'
                    : `Faltan ${billingDates.daysUntilCutoff} días`}
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-900/60 p-3 rounded-xl border border-slate-800/60 leading-relaxed">
              💡 Todas las compras realizadas hasta el día <strong>{cutoffDay}</strong> se totalizan en tu estado de cuenta actual. Las compras posteriores pasan al siguiente ciclo.
            </div>
          </div>

          {/* Tarjeta: Fecha Límite de Pago */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800/80 relative overflow-hidden flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400 block mb-1">
                  Fecha Límite de Pago
                </span>
                <div className="text-xl sm:text-2xl font-extrabold text-white flex items-baseline gap-2">
                  <span>Día {paymentDueDay} del mes</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Próximo vencimiento: <strong className="text-slate-200">{formatDate(billingDates.dueDateStr)}</strong>
                </div>
              </div>

              {/* Urgency countdown badge */}
              <div className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                currentDebt === 0
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : billingDates.isDueToday
                  ? 'bg-rose-500/25 text-rose-300 border-rose-500/50 animate-pulse'
                  : billingDates.isDueUrgent
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                  : billingDates.isDueWarning
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              }`}>
                {currentDebt === 0 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Sin deuda pendiente</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {billingDates.isDueToday
                        ? '¡Vence Hoy!'
                        : billingDates.daysUntilDue === 1
                        ? '¡Vence mañana!'
                        : `Faltan ${billingDates.daysUntilDue} días`}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-900/60 p-3 rounded-xl border border-slate-800/60 leading-relaxed">
              {currentDebt > 0 ? (
                <span>
                  ⚠️ Tienes <strong className="text-rose-400">{formatCurrency(currentDebt, 'DOP')}</strong> por saldar. Te recomendamos pagar antes del día <strong>{paymentDueDay}</strong> para mantener tu récord crediticio limpio.
                </span>
              ) : (
                <span className="text-emerald-400/90 font-medium">
                  🎉 ¡Excelente! No tienes pagos atrasados ni saldo adeudado para este ciclo.
                </span>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* ── Virtual Glassmorphism Credit Card & Utilization Gauge ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Visual Glassmorphism Card (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="relative w-full aspect-[1.586/1] rounded-3xl p-6 sm:p-7 bg-gradient-to-tr from-slate-950 via-slate-900 to-indigo-950 border border-amber-500/40 shadow-2xl shadow-amber-950/30 overflow-hidden flex flex-col justify-between group transition-all duration-300 hover:scale-[1.01] hover:border-amber-400/60">
            {/* Iridescent background glow */}
            <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-44 h-44 bg-gradient-to-tr from-indigo-500/20 via-purple-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />

            {/* Top row: Brand & Contactless */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img src="/tututec-mark.svg" alt="TuTu Tec" className="w-8 h-8" />
                <span className="text-lg font-black tracking-wider bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-400 bg-clip-text text-transparent">
                  TuTuFin
                </span>
                <span className="text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                  {card?.name || 'Titanium'}
                </span>
              </div>
              <Wifi className="w-6 h-6 text-slate-400/80 rotate-90" />
            </div>

            {/* Chip & Number */}
            <div className="relative z-10 my-auto py-2">
              {/* Metallic Chip Graphic */}
              <div className="w-11 h-9 rounded-md bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 shadow-md border border-amber-200/50 relative overflow-hidden mb-3">
                <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 border-slate-900/30 divide-x divide-y divide-slate-900/20" />
              </div>
              <div className="font-mono text-base sm:text-lg tracking-[0.25em] text-slate-200 font-semibold drop-shadow">
                •••• •••• •••• {card?.last_four_digits || '1024'}
              </div>
            </div>

            {/* Bottom info */}
            <div className="relative z-10 flex items-end justify-between text-xs">
              <div>
                <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-medium">Titular</span>
                <span className="font-bold text-slate-200 tracking-wide truncate max-w-[170px] sm:max-w-[200px] block">
                  {userDisplayName}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-medium">Corte / Pago</span>
                <span className="font-mono font-bold text-amber-300 tracking-wider">
                  Día {cutoffDay} / {paymentDueDay}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Utilization Gauge & Insights (7 Cols) */}
        <div className="lg:col-span-7 rounded-3xl p-6 sm:p-7 glass-card border border-slate-800/80 bg-slate-900/60 shadow-xl flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" />
                <span>Uso de la Línea de Crédito</span>
              </h3>
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                utilizationPercent <= 30
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : utilizationPercent <= 70
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
              }`}>
                {utilizationPercent}% Utilizado
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Mantener el uso por debajo del 30% protege tu perfil financiero y maximiza tu margen disponible.
            </p>
          </div>

          {/* Big Progress Bar */}
          <div className="space-y-2">
            <div className="w-full bg-slate-950/80 h-4 rounded-full p-0.5 border border-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  utilizationPercent <= 30
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : utilizationPercent <= 70
                    ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                    : 'bg-gradient-to-r from-rose-500 to-red-500'
                }`}
                style={{ width: `${Math.max(2, utilizationPercent)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Deuda: <strong className="text-white">{formatCurrency(currentDebt, 'DOP')}</strong></span>
              <span>Límite: <strong className="text-white">{formatCurrency(limit, 'DOP')}</strong></span>
            </div>
          </div>

          {/* Info pill notice */}
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-300">
            <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block text-amber-200">¿Cómo interactúa con tus Quincenas?</span>
              Al registrar consumos aquí, mantienes tu efectivo intacto. Cuando pagues la tarjeta, se descontará automáticamente de tu quincena activa como un gasto en la categoría <strong>Tarjetas y Deudas</strong>.
            </div>
          </div>
        </div>

      </div>

      {/* ── Transaction History Tabs (Consumos vs Pagos) ─────────────────── */}
      <div className="rounded-3xl glass-card border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6 shadow-xl space-y-5">
        
        {/* Tab Switcher & Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex p-1 bg-slate-950/90 rounded-2xl border border-slate-800 text-xs font-semibold w-fit">
            <button
              onClick={() => setActiveTab('charges')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                activeTab === 'charges'
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-950/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Consumos ({charges.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                activeTab === 'payments'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>Historial de Pagos ({payments.length})</span>
            </button>
          </div>

          {/* Action buttons and Sub-filters */}
          <div className="flex items-center gap-2">
            {activeTab === 'charges' && (
              <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setFilterPaidStatus('all')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    filterPaidStatus === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setFilterPaidStatus('pending')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    filterPaidStatus === 'pending' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Pendientes
                </button>
                <button
                  onClick={() => setFilterPaidStatus('paid')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    filterPaidStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Saldados
                </button>
              </div>
            )}

            {activeTab === 'charges' ? (
              <button
                onClick={() => {
                  setChargeAmount('')
                  setChargeMerchant('')
                  setChargeDescription('')
                  setChargeError(null)
                  setShowChargeModal(true)
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition hover:scale-105 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo Consumo</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setPaymentAmount(currentDebt > 0 ? String(currentDebt) : '')
                  setPaymentError(null)
                  setShowPaymentModal(true)
                }}
                disabled={currentDebt <= 0}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Pagar / Abonar</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Tab Content: Consumos ────────────────────────────────────────── */}
        {activeTab === 'charges' ? (
          <div>
            {filteredCharges.length === 0 ? (
              <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-300">No hay consumos registrados</h4>
                <p className="text-xs text-slate-400 max-w-sm">
                  Utiliza el botón "Nuevo Consumo" para agregar tus compras con tarjeta y monitorear tu crédito disponible.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {filteredCharges.map((item) => {
                  const categoryInfo = EXPENSE_CATEGORIES.find(c => c.id === item.category) || {
                    label: item.category || 'Otros Gastos'
                  }

                  return (
                    <div key={item.id} className="py-3.5 flex items-center justify-between gap-3 group hover:bg-slate-800/20 px-2 rounded-xl transition">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                          item.is_paid 
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                            : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                        }`}>
                          {item.is_paid ? <CheckCircle2 className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-200 truncate flex items-center gap-2">
                            <span>{item.merchant || item.description}</span>
                            {item.is_paid ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                Saldado
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                Pendiente
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            <span>{formatDate(item.date)}</span>
                            <span>•</span>
                            <span className="text-slate-300">{categoryInfo.label}</span>
                            {item.description && item.description !== item.merchant && (
                              <>
                                <span>•</span>
                                <span className="text-slate-400 italic truncate max-w-[150px]">{item.description}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className={`text-xs sm:text-sm font-extrabold ${item.is_paid ? 'text-slate-400 line-through' : 'text-rose-400'}`}>
                            -{formatCurrency(item.amount, 'DOP')}
                          </div>
                          <button
                            onClick={() => toggleChargePaid(item.id, item.is_paid)}
                            className="text-[10px] text-slate-400 hover:text-amber-300 underline block"
                            title="Cambiar estado manual"
                          >
                            {item.is_paid ? 'Marcar pendiente' : 'Marcar saldado'}
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            if (window.confirm(`¿Eliminar el consumo "${item.merchant || item.description}"?`)) {
                              deleteCharge(item.id)
                            }
                          }}
                          title="Eliminar consumo"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          /* ── Tab Content: Pagos Realizados ───────────────────────────────── */
          <div>
            {payments.length === 0 ? (
              <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-300">No hay pagos registrados aún</h4>
                <p className="text-xs text-slate-400 max-w-sm">
                  Al abonar o pagar tu tarjeta, el pago se descontará de la quincena correspondiente y liberará crédito disponible.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {payments.map((p) => (
                  <div key={p.id} className="py-3.5 flex items-center justify-between gap-3 px-2 rounded-xl">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                        <ArrowDownRight className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-200 truncate flex items-center gap-2">
                          <span>{p.notes || 'Abono a Tarjeta'}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            {p.payment_type === 'full' ? 'Pago Total' : 'Abono'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span>{formatDate(p.payment_date || p.date)}</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-medium">Descontado en Quincena</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs sm:text-sm font-extrabold text-emerald-400">
                        +{formatCurrency(p.amount, 'DOP')}
                      </div>
                      <div className="text-[10px] text-emerald-500/90 font-semibold">Crédito Liberado</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── Modal: Registrar Consumo con Tarjeta ───────────────────────── */}
      {showChargeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div
            className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 glass-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Registrar Consumo con Tarjeta</h3>
                  <p className="text-[11px] text-slate-400">Disponible: {formatCurrency(availableCredit, 'DOP')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowChargeModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {chargeError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                <span>{chargeError}</span>
              </div>
            )}

            <form onSubmit={handleAddChargeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Monto del Consumo (RD$)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={availableCredit}
                    required
                    autoFocus
                    placeholder="0.00"
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-lg font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Comercio / Establecimiento
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Supermercados Nacional, Uber, Gasolinera..."
                  value={chargeMerchant}
                  onChange={(e) => setChargeMerchant(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Categoría
                  </label>
                  <select
                    value={chargeCategory}
                    onChange={(e) => setChargeCategory(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition cursor-pointer"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id} className="bg-slate-900 text-white">
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Fecha de Compra
                  </label>
                  <input
                    type="date"
                    required
                    value={chargeDate}
                    onChange={(e) => setChargeDate(e.target.value)}
                    style={{ colorScheme: 'dark' }}
                    className="w-full px-3 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nota / Detalle (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Compra de cena quincenal, suscripción mensual..."
                  value={chargeDescription}
                  onChange={(e) => setChargeDescription(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">
                💡 Este consumo reduce tu crédito disponible de inmediato, pero <strong>no restará efectivo de tus quincenas</strong> hasta que realices un pago a la tarjeta.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChargeModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCharge}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-lg shadow-amber-950/50 transition disabled:opacity-50"
                >
                  {isSubmittingCharge ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Guardar Consumo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Pagar Tarjeta / Abonar (Descuenta de Nómina Quincenal) ── */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div
            className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 glass-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Pagar Tarjeta / Abonar Deuda</h3>
                  <p className="text-[11px] text-slate-400">Deuda actual: {formatCurrency(currentDebt, 'DOP')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {paymentError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                <span>{paymentError}</span>
              </div>
            )}

            <form onSubmit={handlePayCardSubmit} className="space-y-4">
              
              {/* Quick shortcut to pay total debt */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div>
                  <span className="text-[11px] text-slate-400 block font-medium">Deuda Total Pendiente:</span>
                  <span className="text-base font-bold text-rose-400">{formatCurrency(currentDebt, 'DOP')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentAmount(String(currentDebt))}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-emerald-300 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 transition hover:scale-105 active:scale-95"
                >
                  Saldar Todo
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Monto a Pagar / Abonar (RD$)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={currentDebt}
                    required
                    autoFocus
                    placeholder="0.00"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-lg font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Fecha del Pago
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Concepto / Nota del Pago
                </label>
                <input
                  type="text"
                  placeholder="Ej. Pago con nómina 15, abono parcial..."
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block text-emerald-200">Impacto en TuTuFin:</span>
                  Este pago registrará un <strong>egreso real en tu quincena activa</strong> bajo la categoría <strong>Tarjetas y Deudas</strong>, y <strong>liberará tu crédito disponible</strong> en Supabase de inmediato.
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPayment}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-lg shadow-emerald-950/50 transition disabled:opacity-40"
                >
                  {isSubmittingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Confirmar y Pagar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Ajustar Configuración (Límite, Días de Corte y Pago) ──── */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div
            className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 glass-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <h3 className="text-base font-bold text-white">Configuración de la Tarjeta</h3>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre de la Tarjeta / Banco
                </label>
                <input
                  type="text"
                  required
                  value={settingCardName}
                  onChange={(e) => setSettingCardName(e.target.value)}
                  placeholder="Ej. Visa Banreservas, Mastercard BHD..."
                  className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Límite Aprobado (RD$)
                  </label>
                  <input
                    type="number"
                    min="500"
                    step="100"
                    required
                    value={settingLimit}
                    onChange={(e) => setSettingLimit(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700 rounded-xl text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Últimos 4 Dígitos
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={settingLastDigits}
                    onChange={(e) => setSettingLastDigits(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-amber-400 mb-1">
                    Día de Corte Mensual
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={settingCutoffDay}
                    onChange={(e) => setSettingCutoffDay(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700 rounded-xl text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-center"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Ej. 15 de cada mes</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-rose-400 mb-1">
                    Día Límite de Pago
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={settingPaymentDay}
                    onChange={(e) => setSettingPaymentDay(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-700 rounded-xl text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-rose-500/40 text-center"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Ej. 5 del mes siguiente</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-500 shadow-md transition"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}
