import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatCurrency, getFortnightFromDate } from '../lib/constants'
import confetti from 'canvas-confetti'
import { X, ArrowDownRight, ArrowUpRight, Wallet, Target, Loader2, AlertCircle, Check, Sparkles, Calendar } from 'lucide-react'

// Obtener fecha local de hoy en formato YYYY-MM-DD sin desfase horario UTC
const getLocalDateString = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function ContributeGoalModal({
  isOpen,
  onClose,
  goal,
  availableBalance = 0,
  onSuccess
}) {
  const { user } = useAuth()
  const [actionType, setActionType] = useState('deposit') // 'deposit' (aporte) or 'withdraw' (retiro)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(getLocalDateString())
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setDate(getLocalDateString())
      setErrorMessage(null)
    }
  }, [isOpen])

  if (!isOpen || !goal) return null

  const remainingToGoal = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount))
  const currentGoalSaved = Number(goal.current_amount) || 0

  const handleQuickPercent = (pct) => {
    if (actionType === 'deposit') {
      const maxAvailable = Math.max(0, availableBalance)
      const val = (maxAvailable * pct) / 100
      setAmount(val > 0 ? val.toFixed(2) : '')
    } else {
      const val = (currentGoalSaved * pct) / 100
      setAmount(val > 0 ? val.toFixed(2) : '')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage('Introduce un monto válido mayor a 0.')
      return
    }

    if (actionType === 'deposit' && numAmount > availableBalance && availableBalance > 0) {
      if (!window.confirm(`El monto ($${numAmount}) excede tu balance disponible actual ($${availableBalance.toFixed(2)}). ¿Deseas continuar de todas formas?`)) {
        return
      }
    }

    if (actionType === 'withdraw' && numAmount > currentGoalSaved) {
      setErrorMessage(`No puedes retirar más de lo ahorrado en la meta ($${currentGoalSaved.toFixed(2)}).`)
      return
    }

    if (!user) {
      setErrorMessage('Debes iniciar sesión para realizar traspasos.')
      return
    }

    setLoading(true)

    try {
      const movementDate = date || getLocalDateString()
      const isDeposit = actionType === 'deposit'

      // Movimiento en la quincena + actualización de la meta en una sola operación atómica
      const { data: newAmountData, error: rpcError } = await supabase.rpc('goal_transfer', {
        p_goal_id: goal.id,
        p_amount: numAmount,
        p_action: isDeposit ? 'deposit' : 'withdraw',
        p_date: movementDate
      })

      if (rpcError) throw rpcError
      const newGoalAmount = Number(newAmountData) || 0

      // 3. Celebrar si se completó la meta
      if (isDeposit && newGoalAmount >= Number(goal.target_amount)) {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.6 }
        })
      }

      onSuccess && onSuccess(movementDate)
      onClose()
    } catch (err) {
      console.error('Error en traspaso de saldo a meta:', err)
      setErrorMessage(err.message || 'Error al procesar el traspaso.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Traspaso de Saldo a Meta
              </h3>
              <p className="text-xs text-slate-400 truncate max-w-[200px]">
                {goal.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Action Tabs: Aportar vs Retirar */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950/80 rounded-xl border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                setActionType('deposit')
                setAmount('')
              }}
              className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition ${
                actionType === 'deposit'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>Aportar a Meta</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActionType('withdraw')
                setAmount('')
              }}
              className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition ${
                actionType === 'withdraw'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Retirar Saldo</span>
            </button>
          </div>

          {/* Info Banner: Available Balance & Goal Progress */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-slate-500" />
                Balance Disponible Actual:
              </span>
              <span className={`font-bold ${availableBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formatCurrency(availableBalance)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
              <span className="text-slate-400">Ahorro en esta meta:</span>
              <span className="font-bold text-white">
                {formatCurrency(currentGoalSaved)} / {formatCurrency(goal.target_amount)}
              </span>
            </div>

            {remainingToGoal > 0 && actionType === 'deposit' && (
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Faltante para completar:</span>
                <span className="text-amber-400 font-semibold">{formatCurrency(remainingToGoal)}</span>
              </div>
            )}
          </div>

          {/* Amount Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              {actionType === 'deposit' ? 'Monto a traspasar desde Balance' : 'Monto a retirar hacia Balance'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-lg font-bold text-slate-400">$</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-lg font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
              />
            </div>

            {/* Quick Percentage Shortcuts */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleQuickPercent(25)}
                className="flex-1 py-1 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                25%
              </button>
              <button
                type="button"
                onClick={() => handleQuickPercent(50)}
                className="flex-1 py-1 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() => handleQuickPercent(100)}
                className="flex-1 py-1 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                100%
              </button>
              {actionType === 'deposit' && remainingToGoal > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(remainingToGoal.toFixed(2))}
                  className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition"
                >
                  Completar
                </button>
              )}
            </div>
          </div>

          {/* Fecha del Movimiento y Quincena Activa */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Fecha del Traspaso (Quincena Activa)</span>
              </label>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold border ${
                getFortnightFromDate(date) === 1
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
              }`}>
                {getFortnightFromDate(date) === 1 ? '1ª Quincena (1-14)' : '2ª Quincena (15-Fin)'}
              </span>
            </div>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition cursor-pointer"
            />
          </div>

          <p className="text-[11px] text-slate-400 leading-tight">
            {actionType === 'deposit'
              ? '💡 Este monto saldrá como gasto de tu quincena activa y se acumulará en tu meta de ahorro.'
              : '💡 Este monto se descontará de la meta y se sumará de regreso a tu balance disponible.'}
          </p>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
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
                actionType === 'deposit'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/50'
                  : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 shadow-rose-950/50'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{actionType === 'deposit' ? 'Confirmar Traspaso' : 'Confirmar Retiro'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
