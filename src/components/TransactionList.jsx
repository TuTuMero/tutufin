import React, { useState, useMemo } from 'react'
import { formatCurrency, formatDate, getEffectiveFortnight, getCategoryLabel } from '../lib/constants'
import { 
  Search, 
  Trash2, 
  Edit3, 
  ArrowDownRight, 
  ArrowUpRight, 
  Filter, 
  Calendar, 
  Tag, 
  Inbox, 
  Plus, 
  Loader2,
  ArrowLeftRight
} from 'lucide-react'

export default function TransactionList({
  transactions = [],
  loading = false,
  onEdit,
  onDelete,
  onAddNew,
  onToggleFortnight
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState('all') // 'all', 'expense', 'income'
  const [deletingId, setDeletingId] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  // Orden cronológico inverso garantizado: los movimientos más recientes primero (últimos añadidos arriba)
  const sortedAndFiltered = useMemo(() => {
    const list = Array.isArray(transactions) ? [...transactions] : []

    // 1. Ordenar estrictamente descendente: primero por fecha del movimiento, luego por timestamp de creación
    list.sort((a, b) => {
      // Comparar fechas ISO (YYYY-MM-DD): más reciente primero
      const dateA = a?.date || ''
      const dateB = b?.date || ''
      const dateCmp = dateB.localeCompare(dateA)
      if (dateCmp !== 0) return dateCmp

      // Desempatar transacciones de la misma fecha con el timestamp de registro (created_at descendente)
      if (a?.created_at && b?.created_at) {
        const timeA = new Date(a.created_at).getTime()
        const timeB = new Date(b.created_at).getTime()
        if (timeB !== timeA) return timeB - timeA
      }

      // Respaldo por ID si no hay created_at
      if (b?.id && a?.id) {
        return String(b.id).localeCompare(String(a.id))
      }
      return 0
    })

    // 2. Aplicar filtros de tipo (gastos/ingresos) y búsqueda por concepto o monto
    return list.filter(t => {
      // Filtro de tipo
      if (filterType !== 'all' && t.type !== filterType) return false

      // Búsqueda
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchCat = getCategoryLabel(t.category).toLowerCase().includes(q)
        const matchDesc = t.description?.toLowerCase().includes(q)
        const matchAmount = String(t.amount).includes(q)
        if (!matchCat && !matchDesc && !matchAmount) return false
      }

      return true
    })
  }, [transactions, filterType, searchQuery])

  const handleDeleteClick = async (id) => {
    if (window.confirm('¿Seguro que deseas eliminar este movimiento?')) {
      setDeletingId(id)
      await onDelete(id)
      setDeletingId(null)
    }
  }

  const handleToggleClick = async (item) => {
    if (!item?.date || !onToggleFortnight) return
    const targetF = getEffectiveFortnight(item) === 1 ? 2 : 1

    const msg = `¿Contar este movimiento en la ${targetF}ª Quincena?\n\n` +
      `Su fecha real (${formatDate(item.date)}) no cambia; solo cambia la quincena en la que se cuenta ` +
      `(útil para feriados o cortes bancarios).`

    if (window.confirm(msg)) {
      setTogglingId(item.id)
      await onToggleFortnight(item, targetF)
      setTogglingId(null)
    }
  }

  return (
    <div className="rounded-3xl glass-card border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6 shadow-xl space-y-5">
      {/* Title & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3.5">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <span>Historial de Movimientos</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
              {sortedAndFiltered.length}
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Control detallado de cada ingreso y gasto registrado (más recientes arriba)
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-48 md:w-56">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar concepto..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition"
            />
          </div>

          {/* Type Filter Pills */}
          <div className="flex p-0.5 bg-slate-950/80 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setFilterType('income')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'income' ? 'bg-emerald-600/30 text-emerald-400 border border-emerald-500/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Ingresos
            </button>
            <button
              onClick={() => setFilterType('expense')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'expense' ? 'bg-rose-600/30 text-rose-400 border border-rose-500/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Gastos
            </button>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mb-2" />
          <p className="text-sm">Cargando movimientos de Supabase...</p>
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 px-4 rounded-2xl bg-slate-950/40 border border-dashed border-slate-800 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-400 mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-white mb-1">No hay movimientos en este periodo</h4>
          <p className="text-xs text-slate-400 max-w-xs mb-4">
            {searchQuery 
              ? 'No se encontraron registros que coincidan con la búsqueda.' 
              : 'Empieza registrando los ingresos o gastos correspondientes a esta quincena.'}
          </p>
          <button
            onClick={() => onAddNew()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 transition shadow-lg shadow-emerald-950/50"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Movimiento</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-800/70 overflow-hidden">
          {sortedAndFiltered.map((item) => {
            const isExpense = item.type === 'expense'
            const fortnightNum = getEffectiveFortnight(item)
            const isMoved = item.fortnight_override === 1 || item.fortnight_override === 2

            return (
              <div 
                key={item.id} 
                className="py-3.5 px-2 sm:px-3 hover:bg-slate-800/40 rounded-xl transition duration-150 flex items-center justify-between gap-3 group"
              >
                {/* Left: Icon & Description */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    isExpense 
                      ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}>
                    {isExpense ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white truncate block">
                        {item.description || getCategoryLabel(item.category)}
                      </span>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 mt-0.5 text-[11px] text-slate-400">
                      <span className="text-slate-300 font-medium">
                        {getCategoryLabel(item.category)}
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        {formatDate(item.date)}
                      </span>
                      <span className="text-slate-600">•</span>
                      <div className="inline-flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] ${
                          fortnightNum === 1 ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        }`}>
                          {fortnightNum === 1 ? '1ª Qna (1-14)' : '2ª Qna (15-Fin)'}{isMoved ? ' · movido' : ''}
                        </span>

                        {onToggleFortnight && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleToggleClick(item)
                            }}
                            disabled={togglingId === item.id}
                            title={fortnightNum === 1 ? 'Alternar a 2ª Quincena (Día 15 - Feriado / Desfase bancario)' : 'Alternar a 1ª Quincena (Día 14 - Feriado / Desfase bancario)'}
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition inline-flex items-center gap-1 group/btn"
                          >
                            {togglingId === item.id ? (
                              <Loader2 className="w-2.5 h-2.5 animate-spin text-emerald-400" />
                            ) : (
                              <>
                                <ArrowLeftRight className="w-2.5 h-2.5 text-emerald-400 group-hover/btn:rotate-180 transition-transform duration-300" />
                                <span>{fortnightNum === 1 ? 'Mover a 2ª' : 'Mover a 1ª'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Amount & Actions */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className={`text-right text-sm sm:text-base font-extrabold ${
                    isExpense ? 'text-rose-400' : 'text-emerald-400'
                  }`}>
                    {isExpense ? '-' : '+'}{formatCurrency(item.amount)}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 opacity-80 sm:opacity-40 group-hover:opacity-100 transition">
                    {onToggleFortnight && (
                      <button
                        onClick={() => handleToggleClick(item)}
                        disabled={togglingId === item.id}
                        title={fortnightNum === 1 ? 'Mover a 2ª Quincena (Feriado)' : 'Mover a 1ª Quincena (Feriado)'}
                        className="hidden sm:flex p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => onEdit(item)}
                      title="Editar movimiento"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/80 transition"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(item.id)}
                      disabled={deletingId === item.id}
                      title="Eliminar movimiento"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
