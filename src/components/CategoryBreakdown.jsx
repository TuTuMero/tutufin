import React from 'react'
import { formatCurrency, getCategoryLabel } from '../lib/constants'
import { PieChart, TrendingDown } from 'lucide-react'

export default function CategoryBreakdown({ transactions = [] }) {
  // Only calculate for expenses
  const expenses = transactions.filter(t => t.type === 'expense')
  const totalExpense = expenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)

  // Group by category
  const categoryMap = {}
  expenses.forEach(t => {
    const cat = getCategoryLabel(t.category)
    categoryMap[cat] = (categoryMap[cat] || 0) + (Number(t.amount) || 0)
  })

  const sortedCategories = Object.entries(categoryMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount)

  if (expenses.length === 0) {
    return (
      <div className="rounded-3xl glass-card border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6 shadow-xl text-center py-8">
        <PieChart className="w-8 h-8 text-slate-600 mx-auto mb-2" />
        <h4 className="text-sm font-bold text-slate-300">Sin gastos registrados</h4>
        <p className="text-xs text-slate-500 mt-1">
          Al registrar gastos en esta quincena verás aquí el desglose por categorías.
        </p>
      </div>
    )
  }

  // Color palette for category progress bars
  const barColors = [
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-blue-500',
    'bg-indigo-500',
    'bg-purple-500',
    'bg-rose-500',
    'bg-amber-500',
    'bg-orange-500',
  ]

  return (
    <div className="rounded-3xl glass-card border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <TrendingDown className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Distribución de Gastos</h3>
            <p className="text-xs text-slate-400">Total: {formatCurrency(totalExpense)}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3.5 pt-2">
        {sortedCategories.map((item, idx) => {
          const color = barColors[idx % barColors.length]
          return (
            <div key={item.category} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 truncate max-w-[180px]">
                  {item.category}
                </span>
                <div className="flex items-center gap-2 font-medium">
                  <span className="text-slate-400">{item.percentage}%</span>
                  <span className="text-slate-200 font-bold">{formatCurrency(item.amount)}</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${color} rounded-full transition-all duration-500`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
