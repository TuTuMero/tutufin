import React from 'react'
import { formatCurrency } from '../lib/constants'
import { TrendingUp, TrendingDown, Wallet, Plus, ArrowUpRight, ArrowDownRight, Calendar, ArrowRight, CornerDownRight } from 'lucide-react'

export default function FortnightCard({
  fortnightNumber,
  title,
  subtitle,
  initialCarryover = 0, // Saldo Anterior / Sobrante arrastrado
  income = 0,
  expenses = 0,
  transactionCount = 0,
  onAddNew,
  isCurrentFortnight = false,
}) {
  // Balance total disponible = Saldo Anterior + Ingresos - Gastos
  const totalAvailableBalance = initialCarryover + income - expenses
  const periodNet = income - expenses
  const isPositive = totalAvailableBalance >= 0
  
  // Total funds in this fortnight (carryover + period income)
  const totalFunds = initialCarryover + income
  const expensePercentage = totalFunds > 0 
    ? Math.min(Math.round((expenses / totalFunds) * 100), 100) 
    : (expenses > 0 ? 100 : 0)
  
// Visual health indicator based on traffic‑light thresholds
let status = 'Saludable'
let healthColor = 'text-emerald-400'
let progressBg = 'bg-emerald-500'
if (expensePercentage > 75) {
  status = 'Alerta'
  healthColor = 'text-rose-400'
  progressBg = 'bg-rose-500'
} else if (expensePercentage > 50) {
  status = 'Precaución'
  healthColor = 'text-amber-400'
  progressBg = 'bg-amber-500'
}

  return (
    <div className={`relative rounded-3xl p-6 transition-all duration-300 glass-card border ${
      isCurrentFortnight 
        ? 'border-emerald-500/40 bg-slate-900/90 shadow-2xl shadow-emerald-950/40 ring-1 ring-emerald-500/30' 
        : 'border-slate-800/80 bg-slate-900/60 hover:border-slate-700/80'
    }`}>
      {/* Decorative gradient glow */}
      <div className={`absolute top-0 right-0 w-36 h-36 rounded-full blur-3xl pointer-events-none -mr-8 -mt-8 ${
        fortnightNumber === 1 ? 'bg-emerald-500/10' : 'bg-cyan-500/10'
      }`} />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-xs">
              Q{fortnightNumber}
            </span>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {title}
            </h3>
{isCurrentFortnight && (
  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
    En curso
  </span>
)}
<span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${status === 'Saludable' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : status === 'Precaución' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'} animate-pulse`}>
  {status}
</span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-500" />
            <span>{subtitle}</span>
            <span className="text-slate-600">•</span>
            <span>{transactionCount} {transactionCount === 1 ? 'movimiento' : 'movimientos'}</span>
          </p>
        </div>

        <button
          onClick={() => onAddNew(fortnightNumber)}
          title={`Agregar movimiento en ${title}`}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all hover:scale-105 active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Añadir</span>
        </button>
      </div>

      {/* Main Balance Display (Total Disponible con Arrastre) */}
      <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 mb-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold flex items-center gap-1.5 text-slate-300">
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
            Balance Disponible Total:
          </span>
          <span className={`text-[11px] font-semibold ${healthColor}`}>
            {totalFunds > 0 ? `${expensePercentage}% de fondos usados` : 'Sin fondos'}
          </span>
        </div>
        
        <div className="flex items-baseline justify-between">
          <div className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            isPositive ? 'text-white' : 'text-rose-400'
          }`}>
            {formatCurrency(totalAvailableBalance)}
          </div>
          <div className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
            isPositive ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}>
            {isPositive ? 'Disponible' : 'Déficit'}
          </div>
        </div>

        {/* Expense consumption progress bar */}
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-2">
          <div 
            className={`h-full ${progressBg} transition-all duration-500 rounded-full`}
            style={{ width: `${expensePercentage}%` }}
          />
        </div>
      </div>

      {/* Arrastre de Saldo & Flujo del Periodo */}
      <div className="space-y-2 text-xs mb-4 p-3 rounded-xl bg-slate-950/40 border border-slate-800/60">
        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <CornerDownRight className="w-3 h-3 text-cyan-400" />
            Saldo Anterior Arrastrado:
          </span>
          <span className={`font-bold ${initialCarryover >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
            {formatCurrency(initialCarryover)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-800/50">
          <span>Flujo neto del periodo (Ingresos - Gastos):</span>
          <span className={`font-semibold ${periodNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {periodNet >= 0 ? '+' : ''}{formatCurrency(periodNet)}
          </span>
        </div>
      </div>

      {/* Breakdown: Ingresos vs Gastos del Periodo */}
      <div className="grid grid-cols-2 gap-3">
        {/* Total Income */}
        <div className="p-3 rounded-xl bg-slate-950/50 border border-emerald-500/20 hover:border-emerald-500/40 transition">
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-1">
            <div className="w-4 h-4 rounded-md bg-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ArrowDownRight className="w-3 h-3" />
            </div>
            <span className="font-medium">Ingresos Q{fortnightNumber}</span>
          </div>
          <div className="text-sm sm:text-base font-bold text-emerald-400 truncate">
            +{formatCurrency(income)}
          </div>
        </div>

        {/* Total Expenses */}
        <div className="p-3 rounded-xl bg-slate-950/50 border border-rose-500/20 hover:border-rose-500/40 transition">
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px] mb-1">
            <div className="w-4 h-4 rounded-md bg-rose-500/20 flex items-center justify-center text-rose-400">
              <ArrowUpRight className="w-3 h-3" />
            </div>
            <span className="font-medium">Gastos Q{fortnightNumber}</span>
          </div>
          <div className="text-sm sm:text-base font-bold text-rose-400 truncate">
            -{formatCurrency(expenses)}
          </div>
        </div>
      </div>
    </div>
  )
}
