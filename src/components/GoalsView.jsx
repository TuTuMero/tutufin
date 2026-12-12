import React, { useState } from 'react'
import { formatCurrency, formatDate } from '../lib/constants'
import { 
  Target, 
  Plus, 
  TrendingUp, 
  Calendar, 
  ArrowDownRight, 
  ArrowUpRight, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  Sparkles, 
  Award, 
  PiggyBank, 
  ChevronRight,
  Loader2 
} from 'lucide-react'

export default function GoalsView({
  goals = [],
  loading = false,
  availableBalance = 0,
  onOpenNewGoal,
  onOpenEditGoal,
  onOpenContributeGoal,
  onDeleteGoal
}) {
  const [deletingId, setDeletingId] = useState(null)

  const handleDelete = async (goal) => {
    const currentSaved = Number(goal.current_amount) || 0
    const confirmMessage = currentSaved > 0
      ? `¿Seguro que deseas eliminar la meta "${goal.name}"?\n\nTiene ${formatCurrency(currentSaved)} acumulados. Al eliminarla, este monto se liberará y se devolverá automáticamente a tu balance disponible general para no perder tu dinero.`
      : `¿Seguro que deseas eliminar la meta "${goal.name}"?`

    if (window.confirm(confirmMessage)) {
      setDeletingId(goal.id)
      await onDeleteGoal(goal.id, currentSaved, goal.name)
      setDeletingId(null)
    }
  }

  // Cálculos globales de metas
  const totalTarget = goals.reduce((sum, g) => sum + (Number(g.target_amount) || 0), 0)
  const totalSaved = goals.reduce((sum, g) => sum + (Number(g.current_amount) || 0), 0)
  const globalProgress = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0
  const completedGoalsCount = goals.filter(g => Number(g.current_amount) >= Number(g.target_amount)).length

  const colorStyles = {
    emerald: {
      bar: 'bg-emerald-500',
      badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      border: 'border-emerald-500/30 hover:border-emerald-500/50',
      glow: 'bg-emerald-500/10'
    },
    teal: {
      bar: 'bg-teal-500',
      badge: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
      border: 'border-teal-500/30 hover:border-teal-500/50',
      glow: 'bg-teal-500/10'
    },
    cyan: {
      bar: 'bg-cyan-500',
      badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
      border: 'border-cyan-500/30 hover:border-cyan-500/50',
      glow: 'bg-cyan-500/10'
    },
    indigo: {
      bar: 'bg-indigo-500',
      badge: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
      border: 'border-indigo-500/30 hover:border-indigo-500/50',
      glow: 'bg-indigo-500/10'
    },
    purple: {
      bar: 'bg-purple-500',
      badge: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
      border: 'border-purple-500/30 hover:border-purple-500/50',
      glow: 'bg-purple-500/10'
    },
    amber: {
      bar: 'bg-amber-500',
      badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      border: 'border-amber-500/30 hover:border-amber-500/50',
      glow: 'bg-amber-500/10'
    },
    rose: {
      bar: 'bg-rose-500',
      badge: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
      border: 'border-rose-500/30 hover:border-rose-500/50',
      glow: 'bg-rose-500/10'
    }
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Top Banner: Global Savings Progress */}
      <div className="p-6 rounded-3xl glass-card border border-slate-800/80 bg-slate-900/70 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Módulo de Ahorro y Metas Financieras</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Metas de Ahorro Personal
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-xl mt-1">
              Traspasa el sobrante disponible de tus quincenas directamente a tus objetivos para ver crecer tu patrimonio sin descapitalizarte.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenNewGoal}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-xl shadow-emerald-950/60 transition hover:scale-105 active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Nueva Meta</span>
            </button>
          </div>
        </div>

        {/* Global Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800/80">
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">Total Ahorrado</span>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-400">
              {formatCurrency(totalSaved)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">Objetivo Global</span>
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {formatCurrency(totalTarget)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">Progreso General</span>
            <div className="text-lg sm:text-xl font-extrabold text-cyan-400">
              {globalProgress}%
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">Metas Logradas</span>
            <div className="text-lg sm:text-xl font-extrabold text-amber-400 flex items-center gap-1.5">
              <span>{completedGoalsCount} de {goals.length}</span>
              {completedGoalsCount > 0 && <Award className="w-4 h-4 text-amber-400" />}
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 rounded-full transition-all duration-700"
              style={{ width: `${globalProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Goals Cards Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mb-2" />
          <p className="text-sm">Cargando tus metas de ahorro...</p>
        </div>
      ) : goals.length === 0 ? (
        <div className="p-10 rounded-3xl glass-card border border-dashed border-slate-800 bg-slate-900/40 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <PiggyBank className="w-8 h-8" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-white mb-1">Aún no has creado metas de ahorro</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Establece objetivos concretos como comprar una moto, tener un fondo de emergencias o irte de viaje, y traspasa saldo disponible de tus quincenas.
            </p>
          </div>
          <button
            onClick={onOpenNewGoal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-950/50 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Crear mi primera meta</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((g) => {
            const target = Number(g.target_amount) || 1
            const current = Number(g.current_amount) || 0
            const pct = Math.min(100, Math.round((current / target) * 100))
            const isCompleted = current >= target
            const remaining = Math.max(0, target - current)
            const style = colorStyles[g.color] || colorStyles.emerald

            return (
              <div
                key={g.id}
                className={`relative rounded-3xl p-6 glass-card border ${style.border} bg-slate-900/60 flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 group`}
              >
                {/* Glow decor */}
                <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-2xl pointer-events-none ${style.glow}`} />

                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold ${style.bar}/20 border ${style.border}`}>
                        <Target className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-white tracking-tight group-hover:text-emerald-300 transition">
                          {g.name}
                        </h4>
                        {g.deadline && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3 text-slate-500" />
                            <span>Meta: {formatDate(g.deadline)}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition">
                      <button
                        onClick={() => onOpenEditGoal(g)}
                        title="Editar meta"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(g)}
                        disabled={deletingId === g.id}
                        title="Eliminar meta"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      >
                        {deletingId === g.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Saved vs Target Display */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 mb-4 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">
                          Ahorro Actual
                        </span>
                        <span className="text-xl sm:text-2xl font-extrabold text-white">
                          {formatCurrency(current)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">
                          Objetivo
                        </span>
                        <span className="text-sm sm:text-base font-bold text-slate-300">
                          {formatCurrency(target)}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-slate-400">Progreso</span>
                        <span className={isCompleted ? 'text-emerald-400 font-bold' : 'text-slate-200'}>
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${style.bar} rounded-full transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Remaining or Completed Badge */}
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>¡Meta Cumplida con Éxito!</span>
                        </span>
                      ) : (
                        <>
                          <span className="text-slate-500 text-[11px]">Faltan:</span>
                          <span className="font-bold text-amber-400 text-xs">
                            {formatCurrency(remaining)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Transfer Action Button */}
                <div className="pt-2">
                  <button
                    onClick={() => onOpenContributeGoal(g)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-slate-800 hover:bg-emerald-600 border border-slate-700 hover:border-emerald-500 shadow-md transition-all duration-200 active:scale-95 group/btn"
                  >
                    <ArrowDownRight className="w-4 h-4 text-emerald-400 group-hover/btn:text-white transition" />
                    <span>Traspasar Saldo a Esta Meta</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

    </div>
  )
}
