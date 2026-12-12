import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react'
import { supabase } from './lib/supabaseClient'
import { useAuth } from './context/AuthContext'
import { getFortnightFromDate, getEffectiveFortnight, getLocalDateString, formatCurrency, MONTHS, CATEGORY_IDS } from './lib/constants'
import { CooperativaProvider } from './context/CooperativaContext'
import { CreditCardProvider } from './context/CreditCardContext'

// Components
import Navbar from './components/Navbar'
import MonthSelector from './components/MonthSelector'
import FortnightCard from './components/FortnightCard'
import TransactionList from './components/TransactionList'
import CategoryBreakdown from './components/CategoryBreakdown'
import GoalsView from './components/GoalsView'
import GoalModal from './components/GoalModal'
import ContributeGoalModal from './components/ContributeGoalModal'
import AuthModal from './components/AuthModal'
import ProfileModal from './components/ProfileModal'
import TransactionFormModal from './components/TransactionFormModal'
import CooperativaSection from './components/CooperativaSection'
// Las gráficas (recharts) pesan mucho: se descargan solo al abrir Estadísticas
const AnalyticsView = lazy(() => import('./components/AnalyticsView'))
import CreditCardSection from './components/CreditCardSection'
import MiQuincenaView from './components/MiQuincenaView'
import ChangelogModal from './components/ChangelogModal'

// Icons
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Sparkles,
  Calendar,
  Plus,
  Layers,
  Loader2,
  CheckCircle,
  CornerDownRight,
  Target,
  Scale
} from 'lucide-react'

export default function App() {
  // Authentication State
  const { user, loading: authLoading, logout } = useAuth()
  const userId = user?.id

  // Navigation tab: 'quincenas' | 'goals' | 'cooperativa'
  const [activeTab, setActiveTab] = useState('mi-quincena')

  // UI Modal State
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState('login')
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [changelogModalOpen, setChangelogModalOpen] = useState(false)

  // Transaction Modal State
  const [transactionModalOpen, setTransactionModalOpen] = useState(false)
  const [transactionToEdit, setTransactionToEdit] = useState(null)
  const [defaultFortnightForModal, setDefaultFortnightForModal] = useState(1)
  const [isAdjustmentModal, setIsAdjustmentModal] = useState(false)

  // Goals Modal State
  const [goalModalOpen, setGoalModalOpen] = useState(false)
  const [goalToEdit, setGoalToEdit] = useState(null)
  const [contributeModalOpen, setContributeModalOpen] = useState(false)
  const [selectedGoalForContribute, setSelectedGoalForContribute] = useState(null)

  // Date and Filter State
  const now = new Date()
  const initialMonth = String(now.getMonth() + 1).padStart(2, '0')
  const [selectedMonth, setSelectedMonth] = useState(initialMonth)
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())
  const [activeFortnightTab, setActiveFortnightTab] = useState('all') // 'all', 'q1', 'q2'

  // Data States
  const [allUserTransactions, setAllUserTransactions] = useState([])
  const [goals, setGoals] = useState([])
  const [loadingData, setLoadingData] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  // 1. Fetch All Transactions for current user (allows exact historical carryover calculation)
  const fetchTransactions = useCallback(async () => {
    let activeId = userId || user?.id
    if (!activeId) {
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        activeId = sessionData?.session?.user?.id
        if (!activeId) {
          const { data: userData } = await supabase.auth.getUser()
          activeId = userData?.user?.id
        }
      } catch (err) {
        console.error('Error al resolver sesión en fetchTransactions:', err)
      }
    }

    if (!activeId) {
      if (!authLoading) {
        setAllUserTransactions([])
      }
      return
    }

    setLoadingData(true)
    try {
      // Supabase devuelve como máximo 1000 filas por consulta: paginar para que el
      // saldo arrastrado incluya TODO el historial.
      const PAGE_SIZE = 1000
      let data = []
      let error = null
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data: page, error: pageError } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', activeId)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1)
        if (pageError) {
          error = pageError
          break
        }
        data = data.concat(page || [])
        if (!page || page.length < PAGE_SIZE) break
      }

      if (error) {
        console.error('Error al consultar transacciones:', error.message)
      } else {
        const sorted = (data || []).sort((a, b) => {
          const dateCmp = (b?.date || '').localeCompare(a?.date || '')
          if (dateCmp !== 0) return dateCmp
          if (a?.created_at && b?.created_at) {
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          }
          if (b?.id && a?.id) {
            return String(b.id).localeCompare(String(a.id))
          }
          return 0
        })
        setAllUserTransactions(sorted)
      }
    } catch (err) {
      console.error('Catch error en fetchTransactions:', err)
    } finally {
      setLoadingData(false)
    }
  }, [userId, user, authLoading])

  // 2. Fetch Goals for current user
  const fetchGoals = useCallback(async () => {
    let activeId = userId || user?.id
    if (!activeId) {
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        activeId = sessionData?.session?.user?.id
        if (!activeId) {
          const { data: userData } = await supabase.auth.getUser()
          activeId = userData?.user?.id
        }
      } catch (err) {
        console.error('Error al resolver sesión en fetchGoals:', err)
      }
    }

    if (!activeId) {
      if (!authLoading) {
        setGoals([])
      }
      return
    }

    try {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', activeId)
        .order('created_at', { ascending: true })

      if (error) {
        if (!error.message?.includes('relation "public.goals" does not exist')) {
          console.error('Error al consultar metas:', error.message)
        }
      } else {
        setGoals(data || [])
      }
    } catch (err) {
      console.error('Catch error en fetchGoals:', err)
    }
  }, [userId, user, authLoading])

  useEffect(() => {
    fetchTransactions()
    fetchGoals()
  }, [fetchTransactions, fetchGoals])

  // Escuchar cambios de autenticación de Supabase para recargar inmediatamente
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      fetchTransactions()
      fetchGoals()
    })
    return () => {
      authListener?.subscription?.unsubscribe()
    }
  }, [fetchTransactions, fetchGoals])

  // Manejar éxito al guardar movimiento y alinear vista
  const handleTransactionSuccess = useCallback((savedDate) => {
    if (savedDate) {
      const parts = savedDate.split('-')
      if (parts.length >= 2) {
        const txYear = parseInt(parts[0], 10)
        const txMonth = parts[1]
        if (txMonth !== selectedMonth || txYear !== selectedYear) {
          setSelectedMonth(txMonth)
          setSelectedYear(txYear)
        }
      }
    }
    setToastMessage('¡Movimiento guardado exitosamente en TuTuFin!')
    setTimeout(() => setToastMessage(null), 3500)
    fetchTransactions()
  }, [selectedMonth, selectedYear, fetchTransactions])

  // Eliminar transacción
  const handleDeleteTransaction = useCallback(async (id) => {
    if (!userId) return
    try {
      // Borra y revierte en una sola operación lo que ese movimiento afectó
      // (meta, cuenta cooperativa o pago de tarjeta)
      const { error } = await supabase.rpc('delete_transaction', { p_tx_id: id })

      if (error) throw error
      await Promise.all([fetchTransactions(), fetchGoals()])
    } catch (err) {
      alert('Error al eliminar la transacción: ' + err.message)
    }
  }, [userId, fetchTransactions, fetchGoals])

  // Eliminar meta y devolver fondos acumulados al balance disponible general (atómico)
  const handleDeleteGoal = useCallback(async (goalId) => {
    if (!userId) return
    try {
      const { data: refunded, error } = await supabase.rpc('delete_goal_with_refund', { p_goal_id: goalId })
      if (error) throw error
      const savedAmount = Number(refunded) || 0

      await fetchTransactions()
      await fetchGoals()
      const msg = savedAmount > 0 
        ? `¡Meta eliminada! ${formatCurrency(savedAmount)} fueron reintegrados a tu balance disponible.`
        : 'Meta eliminada correctamente.'
      setToastMessage(msg)
      setTimeout(() => setToastMessage(null), 4000)
    } catch (err) {
      alert('Error al eliminar meta: ' + err.message)
    }
  }, [userId, fetchGoals, fetchTransactions])

  // Reasignar quincena de una transacción (por feriado o corte bancario)
  // Cambia la quincena en la que cuenta un movimiento SIN tocar su fecha real.
  const handleToggleTransactionFortnight = useCallback(async (tx, targetFortnight) => {
    if (!userId) return
    try {
      const override = getFortnightFromDate(tx.date) === targetFortnight ? null : targetFortnight
      const { error } = await supabase
        .from('transactions')
        .update({
          fortnight_override: override,
          updated_at: new Date().toISOString()
        })
        .eq('id', tx.id)
        .eq('user_id', userId)

      if (error) throw error
      await fetchTransactions()
      setToastMessage('¡Quincena del movimiento reasignada correctamente!')
      setTimeout(() => setToastMessage(null), 3000)
    } catch (err) {
      alert('Error al reasignar quincena: ' + err.message)
    }
  }, [userId, fetchTransactions])

  // Traspasar a meta completado
  const handleContributeSuccess = useCallback((savedDate) => {
    fetchTransactions()
    fetchGoals()
    setToastMessage('¡Traspaso de saldo realizado exitosamente!')
    setTimeout(() => setToastMessage(null), 3500)
  }, [fetchTransactions, fetchGoals])

  // Modales
  const handleOpenNewTransaction = useCallback((fortnightNum = 1, isAdjustment = false) => {
    if (!userId) {
      setAuthModalMode('login')
      setAuthModalOpen(true)
      return
    }
    setTransactionToEdit(null)
    setIsAdjustmentModal(isAdjustment)
    setDefaultFortnightForModal(fortnightNum)
    setTransactionModalOpen(true)
  }, [userId])

  const handleEditTransaction = useCallback((tx) => {
    setTransactionToEdit(tx)
    setIsAdjustmentModal(tx.category === CATEGORY_IDS.ADJUSTMENT)
    setDefaultFortnightForModal(getEffectiveFortnight(tx))
    setTransactionModalOpen(true)
  }, [])

  const handleOpenNewGoal = useCallback(() => {
    if (!userId) {
      setAuthModalMode('login')
      setAuthModalOpen(true)
      return
    }
    setGoalToEdit(null)
    setGoalModalOpen(true)
  }, [userId])

  const handleOpenEditGoal = useCallback((g) => {
    setGoalToEdit(g)
    setGoalModalOpen(true)
  }, [])

  const handleOpenContributeGoal = useCallback((g) => {
    if (!userId) {
      setAuthModalMode('login')
      setAuthModalOpen(true)
      return
    }
    setSelectedGoalForContribute(g)
    setContributeModalOpen(true)
  }, [userId])

  // ==============================================================================
  // ARRASTRE DE SALDO AUTOMÁTICO (BALANCE ACUMULADO ENTRE QUINCENAS Y MESES)
  // ==============================================================================
  const {
    historicalCarryover,
    q1Transactions,
    q2Transactions,
    currentMonthTransactions,
    q1Income,
    q1Expenses,
    q1Carryover,
    q1Available,
    q2Income,
    q2Expenses,
    q2Carryover,
    q2Available,
    totalMonthIncome,
    totalMonthExpenses,
    totalMonthAvailable
  } = useMemo(() => {
    const startDay = `${selectedYear}-${selectedMonth}-01`
    const lastDayOfMonth = new Date(selectedYear, parseInt(selectedMonth, 10), 0).getDate()
    const endDay = `${selectedYear}-${selectedMonth}-${String(lastDayOfMonth).padStart(2, '0')}`

    // 1. Saldo histórico anterior a este mes (todo el remanente de meses previos)
    const priorTransactions = allUserTransactions.filter(t => t.date < startDay)
    const priorIncome = priorTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const priorExpenses = priorTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const initialCarryover = priorIncome - priorExpenses

    // 2. Transacciones de este mes
    const monthTx = allUserTransactions.filter(t => t.date >= startDay && t.date <= endDay)

    // 3. Primera Quincena (Días 1-14, o movida a mano)
    const q1Tx = monthTx.filter(t => getEffectiveFortnight(t) === 1)
    const inc1 = q1Tx.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const exp1 = q1Tx.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)

    // Q1 Saldo Arrastrado y Balance Disponible
    const carry1 = initialCarryover
    const avail1 = carry1 + inc1 - exp1

    // 4. Segunda Quincena (Días 15-fin, o movida a mano)
    // ¡El remanente acumulado de Q1 se arrastra automáticamente como saldo anterior en Q2!
    const q2Tx = monthTx.filter(t => getEffectiveFortnight(t) === 2)
    const inc2 = q2Tx.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const exp2 = q2Tx.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0)

    const carry2 = avail1
    const avail2 = carry2 + inc2 - exp2

    // 5. Balance Acumulado Total del Mes
    const totInc = inc1 + inc2
    const totExp = exp1 + exp2
    const monthAvail = initialCarryover + totInc - totExp // Equivalente exacto a avail2

    return {
      historicalCarryover: initialCarryover,
      q1Transactions: q1Tx,
      q2Transactions: q2Tx,
      currentMonthTransactions: monthTx,
      q1Income: inc1,
      q1Expenses: exp1,
      q1Carryover: carry1,
      q1Available: avail1,
      q2Income: inc2,
      q2Expenses: exp2,
      q2Carryover: carry2,
      q2Available: avail2,
      totalMonthIncome: totInc,
      totalMonthExpenses: totExp,
      totalMonthAvailable: monthAvail
    }
  }, [allUserTransactions, selectedMonth, selectedYear])

  // Transacciones visibles según la pestaña de quincena activa
  const displayedTransactions = useMemo(() => {
    if (activeFortnightTab === 'q1') return q1Transactions
    if (activeFortnightTab === 'q2') return q2Transactions
    return currentMonthTransactions
  }, [activeFortnightTab, q1Transactions, q2Transactions, currentMonthTransactions])

  // Balance disponible para transferencias a metas (toma la quincena actual o acumulada)
  const isCurrentMonth = now.getFullYear() === selectedYear && (now.getMonth() + 1) === parseInt(selectedMonth, 10)
  const currentDay = now.getDate()
  const isQ1Active = isCurrentMonth && currentDay <= 14
  const isQ2Active = isCurrentMonth && currentDay >= 15

  // Saldo disponible REAL de la quincena en curso (hoy), sin importar qué mes se
  // esté mirando: todo lo registrado hasta el cierre de la quincena actual.
  const activeAvailableBalance = useMemo(() => {
    // Todo lo de meses anteriores + lo de este mes que cuenta hasta la quincena actual
    // (respetando movimientos pasados a otra quincena a mano).
    const today = getLocalDateString()
    const monthPrefix = today.slice(0, 8) // 'YYYY-MM-'
    const currentFortnight = getFortnightFromDate(today)
    return allUserTransactions
      .filter(t => t.date < monthPrefix + '01' ||
        (t.date.startsWith(monthPrefix) && getEffectiveFortnight(t) <= currentFortnight))
      .reduce((sum, t) => sum + (t.type === 'income' ? 1 : -1) * (Number(t.amount) || 0), 0)
  }, [allUserTransactions])
  const currentMonthLabel = MONTHS.find(m => m.value === selectedMonth)?.label || 'Mes'

  // Pantalla de carga inicial
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="relative flex flex-col items-center gap-4 animate-fadeIn">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-950/50">
              <img
                src="/tututec-mark.svg"
                alt="TuTu Tec"
                className="tutu-logo w-10 h-10"
                onError={(e) => {
                  e.target.style.display = 'none'
                }}
              />
            </div>
            <Loader2 className="w-6 h-6 text-emerald-400 animate-spin absolute -bottom-2 -right-2" />
          </div>
          <div className="text-center space-y-1">
            <h3 className="text-base font-bold text-white tracking-tight">TuTuFin</h3>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verificando sesión segura...</span>
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <CooperativaProvider>
      <CreditCardProvider onTransactionCreated={handleTransactionSuccess}>
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white relative">


        {/* Navbar con logo TuTu Tec y selector de pestañas */}
        <Navbar
          user={user}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          goalsCount={goals.length}
          onOpenAuth={(mode) => {
            setAuthModalMode(mode)
            setAuthModalOpen(true)
          }}
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenNewTransaction={() => handleOpenNewTransaction(isQ2Active ? 2 : 1)}
          onOpenChangelog={() => setChangelogModalOpen(true)}
          onLogout={logout}
        />

        {/* Main Content Area con scroll natural en el documento */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 relative z-10">

          {/* Notificación Toast de Éxito Flotante */}
          {toastMessage && (
            <div className="fixed top-20 right-4 sm:right-8 z-50 p-4 rounded-2xl bg-emerald-600/95 text-white border border-emerald-400/40 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fadeIn">
              <CheckCircle className="w-5 h-5 text-emerald-200 flex-shrink-0" />
              <span className="text-xs sm:text-sm font-semibold">{toastMessage}</span>
            </div>
          )}

          {/* Si no hay sesión, banner de bienvenida */}
          {!user && (
            <div className="relative rounded-3xl p-6 sm:p-10 glass-panel border border-emerald-500/30 overflow-hidden shadow-2xl">
              <div className="max-w-2xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gestión Avanzada de Finanzas Quincenales & Metas</span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                  Toma el control de tu nómina, quincena por quincena.
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  <strong className="text-emerald-400">TuTuFin</strong> arrastra automáticamente el saldo sobrante entre quincenas y te permite traspasarlo a <strong>Metas de Ahorro</strong> para cumplir tus objetivos sin complicaciones.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {/* El registro está cerrado en Supabase: la app es de un solo usuario */}
                  <button
                    onClick={() => {
                      setAuthModalMode('login')
                      setAuthModalOpen(true)
                    }}
                    className="px-5 py-3 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-xl shadow-emerald-950/60 transition hover:scale-105 active:scale-95"
                  >
                    Iniciar Sesión
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CONDICIONAL: PESTAÑAS PRINCIPALES */}
          {activeTab === 'mi-quincena' && user ? (
            <MiQuincenaView
              userId={userId}
              transactions={allUserTransactions}
              availableBalance={activeAvailableBalance}
              goals={goals}
              onChanged={() => handleTransactionSuccess(null)}
            />
          ) : activeTab === 'cooperativa' && user ? (
            <CooperativaSection />
          ) : activeTab === 'credit-card' && user ? (
            <CreditCardSection
              availableCashBalance={activeAvailableBalance}
              onPaymentSuccess={handleTransactionSuccess}
            />
          ) : activeTab === 'goals' && user ? (
            <GoalsView
              goals={goals}
              loading={loadingData}
              availableBalance={activeAvailableBalance}
              onOpenNewGoal={handleOpenNewGoal}
              onOpenEditGoal={handleOpenEditGoal}
              onOpenContributeGoal={handleOpenContributeGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          ) : activeTab === 'analytics' && user ? (
            <Suspense fallback={<div className="py-20 text-center text-sm text-slate-400">Cargando estadísticas…</div>}>
              <AnalyticsView
                transactions={allUserTransactions}
                selectedMonth={selectedMonth}
                selectedYear={selectedYear}
              />
            </Suspense>
          ) : (
            <>
              {/* Date Selector & Fortnight Switcher */}
              <MonthSelector
                selectedYear={selectedYear}
                setSelectedYear={setSelectedYear}
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
                activeFortnightTab={activeFortnightTab}
                setActiveFortnightTab={setActiveFortnightTab}
              />

              {/* Global Monthly Summary Ribbon con Arrastre de Saldo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                {/* Saldo Inicial Arrastrado de meses anteriores */}
                <div className="p-4 sm:p-5 rounded-2xl glass-card border border-cyan-500/20 bg-slate-900/60 shadow-lg flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1 flex items-center gap-1">
                      <CornerDownRight className="w-3.5 h-3.5 text-cyan-400" />
                      Saldo Anterior Arrastrado
                    </span>
                    <div className={`text-xl sm:text-2xl font-extrabold ${historicalCarryover >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
                      {formatCurrency(historicalCarryover)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                    <CornerDownRight className="w-5 h-5" />
                  </div>
                </div>

                {/* Ingresos Totales del Mes */}
                <div className="p-4 sm:p-5 rounded-2xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-lg flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Ingresos del Mes ({currentMonthLabel})
                    </span>
                    <div className="text-xl sm:text-2xl font-extrabold text-emerald-400">
                      +{formatCurrency(totalMonthIncome)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <ArrowDownRight className="w-5 h-5" />
                  </div>
                </div>

                {/* Gastos Totales del Mes */}
                <div className="p-4 sm:p-5 rounded-2xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-lg flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Gastos del Mes ({currentMonthLabel})
                    </span>
                    <div className="text-xl sm:text-2xl font-extrabold text-rose-400">
                      -{formatCurrency(totalMonthExpenses)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                    <ArrowUpRight className="w-5 h-5" />
                  </div>
                </div>

                {/* Balance Total Disponible Acumulado */}
                <div className="p-4 sm:p-5 rounded-2xl glass-card border border-emerald-500/30 bg-slate-900/80 shadow-lg flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-emerald-400 block mb-1">
                      Balance Disponible Acumulado
                    </span>
                    <div className={`text-xl sm:text-2xl font-extrabold ${totalMonthAvailable >= 0 ? 'text-white' : 'text-rose-400'}`}>
                      {formatCurrency(totalMonthAvailable)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>

              </div>

              {/* TWO PRIMARY FORTNIGHT BLOCKS (Con Arrastre de Saldo de Q1 a Q2) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                      <Layers className="w-5 h-5 text-emerald-400" />
                      <span>Bloques Quincenales de {currentMonthLabel} {selectedYear}</span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      Sobrante de la quincena anterior se arrastra automáticamente al balance actual
                    </p>
                  </div>

                  <button
                    onClick={() => handleOpenNewTransaction(isQ2Active ? 2 : 1, true)}
                    title="Registrar diferencia de céntimos o cobro fantasma del banco"
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition shadow-sm hover:scale-105 active:scale-95"
                  >
                    <Scale className="w-4 h-4 text-amber-400" />
                    <span>Ajuste de Conciliación / Descuadre</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Bloque 1: Primera Quincena (Días 1-14) */}
                  <FortnightCard
                    fortnightNumber={1}
                    title="Primera Quincena (Días 1-14)"
                    subtitle={`1 al 14 de ${currentMonthLabel}`}
                    initialCarryover={q1Carryover}
                    income={q1Income}
                    expenses={q1Expenses}
                    transactionCount={q1Transactions.length}
                    isCurrentFortnight={isQ1Active}
                    onAddNew={() => handleOpenNewTransaction(1)}
                  />

                  {/* Bloque 2: Segunda Quincena (Días 15-31) - Arrastra saldo disponible de Q1 */}
                  <FortnightCard
                    fortnightNumber={2}
                    title="Segunda Quincena (Días 15-31)"
                    subtitle={`15 al fin de ${currentMonthLabel}`}
                    initialCarryover={q2Carryover}
                    income={q2Income}
                    expenses={q2Expenses}
                    transactionCount={q2Transactions.length}
                    isCurrentFortnight={isQ2Active}
                    onAddNew={() => handleOpenNewTransaction(2)}
                  />
                </div>
              </div>

              {/* Detail Section: Transactions List & Category Breakdown + Widgets */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <TransactionList
                    transactions={displayedTransactions}
                    loading={loadingData}
                    onEdit={handleEditTransaction}
                    onDelete={handleDeleteTransaction}
                    onToggleFortnight={handleToggleTransactionFortnight}
                    onAddNew={() => handleOpenNewTransaction(activeFortnightTab === 'q2' ? 2 : 1)}
                  />
                </div>
                <div className="space-y-6">
                  <CategoryBreakdown transactions={displayedTransactions} />

                  {/* Quick Goals Summary Widget in Dashboard */}
                  {goals.length > 0 && (
                    <div className="p-5 rounded-3xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Target className="w-4 h-4 text-emerald-400" />
                          <h4 className="text-sm font-bold text-white">Metas de Ahorro</h4>
                        </div>
                        <button
                          onClick={() => setActiveTab('goals')}
                          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition"
                        >
                          Ver todas ({goals.length}) →
                        </button>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        {goals.slice(0, 3).map((g) => {
                          const target = Number(g.target_amount) || 1
                          const current = Number(g.current_amount) || 0
                          const pct = Math.min(100, Math.round((current / target) * 100))
                          return (
                            <div
                              key={g.id}
                              onClick={() => {
                                setSelectedGoalForContribute(g)
                                setContributeModalOpen(true)
                              }}
                              className="p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800/80 transition cursor-pointer space-y-1"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-200 truncate">{g.name}</span>
                                <span className="text-emerald-400 font-bold">{pct}%</span>
                              </div>
                              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

        </main>

        {/* Clean End-User Footer */}
        <footer className="w-full border-t border-slate-900 bg-slate-950/80 py-6 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <img src="/tututec-mark.svg" alt="TuTu Tec" className="w-5 h-5" />
              <span className="font-display font-bold text-slate-300">TuTu<span className="tutu-gradient-text">Fin</span></span>
              <span>— un producto de</span>
              <a href="https://tutu-tec.netlify.app/" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-400 hover:text-emerald-300 transition">TuTu Tec</a>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Finanzas seguras y privadas</span>
            </div>
          </div>
        </footer>

        {/* Modals */}
        <AuthModal
          isOpen={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={() => {
            fetchTransactions()
            fetchGoals()
          }}
        />

        <ProfileModal
          isOpen={profileModalOpen}
          user={user}
          onClose={() => setProfileModalOpen(false)}
          onPasswordUpdated={() => { }}
        />

        <TransactionFormModal
          isOpen={transactionModalOpen}
          user={user}
          transactionToEdit={transactionToEdit}
          defaultFortnight={defaultFortnightForModal}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          isAdjustment={isAdjustmentModal}
          onClose={() => {
            setTransactionModalOpen(false)
            setIsAdjustmentModal(false)
          }}
          onSuccess={handleTransactionSuccess}
        />

        <GoalModal
          isOpen={goalModalOpen}
          goalToEdit={goalToEdit}
          onClose={() => setGoalModalOpen(false)}
          onSuccess={fetchGoals}
        />

        <ContributeGoalModal
          isOpen={contributeModalOpen}
          goal={selectedGoalForContribute}
          availableBalance={activeAvailableBalance}
          onClose={() => setContributeModalOpen(false)}
          onSuccess={handleContributeSuccess}
        />

        <ChangelogModal
          isOpen={changelogModalOpen}
          onClose={() => setChangelogModalOpen(false)}
        />

      </div>
        </CreditCardProvider>
      </CooperativaProvider>
  )
}
