import React, { useState, useMemo } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  PieChart as PieIcon,
  BarChart3,
  Calendar,
  ArrowRightLeft,
  DollarSign,
  AlertCircle,
  Percent,
  CheckCircle2,
  Sparkles
} from 'lucide-react'
import { MONTHS, CATEGORY_IDS, formatCurrency, getEffectiveFortnight, getCategoryLabel } from '../lib/constants'
import { useCreditCard } from '../context/CreditCardContext'

// ¿En qué se fue el dinero? Gastos en efectivo/débito + consumos de tarjeta por su
// categoría real. Los pagos de tarjeta no se cuentan, porque ya están en sus consumos.
function buildSpendingByCategory(monthTx, cardCharges, start, end) {
  const totals = {}
  const add = (id, amount) => {
    const label = getCategoryLabel(id || CATEGORY_IDS.OTHER_EXPENSE)
    totals[label] = (totals[label] || 0) + (Number(amount) || 0)
  }
  monthTx
    .filter(t => t.type === 'expense' && !t.card_payment_id)
    .forEach(t => add(t.category, t.amount))
  cardCharges
    .filter(c => c.date >= start && c.date <= end)
    .forEach(c => add(c.category, c.amount))
  return totals
}

// Colores armoniosos acordes a la estética Glassmorphism oscura
const PIE_COLORS = [
  '#38bdf8', // cian TuTu Tec
  '#06b6d4', // cyan-500
  '#6366f1', // indigo-500
  '#8b5cf6', // violet-500
  '#ec4899', // pink-500
  '#f59e0b', // amber-500
  '#3b82f6', // blue-500
  '#14b8a6', // teal-500
  '#f43f5e', // rose-500
  '#84cc16'  // lime-500
]

// Custom Tooltip estilizado con Dark Glassmorphism
function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="p-3.5 bg-slate-950/95 border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-xl text-xs space-y-1.5 min-w-[140px]">
        {label && <p className="font-bold text-slate-200 border-b border-slate-800 pb-1">{label}</p>}
        {payload.map((entry, index) => (
          <div key={`item-${index}`} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
              {entry.name}:
            </span>
            <span className="font-extrabold text-white">
              {formatCurrency(entry.value)}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export default function AnalyticsView({
  transactions = [],
  selectedMonth = '10',
  selectedYear = 2026
}) {
  const { charges: cardCharges = [] } = useCreditCard()

  // Mes principal para análisis
  const [currentMonth, setCurrentMonth] = useState(String(selectedMonth).padStart(2, '0'))
  const [currentYear, setCurrentYear] = useState(Number(selectedYear) || 2026)

  // Mes de comparación (por defecto el mes anterior si está disponible)
  const defaultCompareMonth = () => {
    const mNum = parseInt(currentMonth, 10)
    if (mNum === 1) return { month: '12', year: currentYear - 1 }
    return { month: String(mNum - 1).padStart(2, '0'), year: currentYear }
  }

  const initialCompare = defaultCompareMonth()
  const [compareMonth, setCompareMonth] = useState(initialCompare.month)
  const [compareYear, setCompareYear] = useState(initialCompare.year)

  // Años disponibles basados en transacciones existentes o actuales
  const availableYears = useMemo(() => {
    const yearsSet = new Set([currentYear, currentYear - 1, currentYear + 1])
    transactions.forEach(t => {
      if (t.date) {
        const y = parseInt(t.date.split('-')[0], 10)
        if (!isNaN(y)) yearsSet.add(y)
      }
    })
    return Array.from(yearsSet).sort((a, b) => b - a)
  }, [transactions, currentYear])

  // ==============================================================================
  // 1. FILTRADO Y MÉTRICAS DEL MES BASE
  // ==============================================================================
  const baseMonthData = useMemo(() => {
    const start = `${currentYear}-${currentMonth}-01`
    const lastDay = new Date(currentYear, parseInt(currentMonth, 10), 0).getDate()
    const end = `${currentYear}-${currentMonth}-${String(lastDay).padStart(2, '0')}`

    const monthTx = transactions.filter(t => t.date >= start && t.date <= end)

    const incomeTx = monthTx.filter(t => t.type === 'income')
    const expenseTx = monthTx.filter(t => t.type === 'expense')

    const totalIncome = incomeTx.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const totalExpense = expenseTx.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const netSavings = totalIncome - totalExpense
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0

    // Agrupación de Gastos por Categoría (para PieChart), incluyendo la tarjeta
    const categoryTotals = buildSpendingByCategory(monthTx, cardCharges, start, end)
    const spendTotal = Object.values(categoryTotals).reduce((s, v) => s + v, 0)

    const pieData = Object.entries(categoryTotals)
      .map(([name, value]) => ({
        name,
        value,
        percentage: spendTotal > 0 ? Math.round((value / spendTotal) * 100) : 0
      }))
      .sort((a, b) => b.value - a.value)

    // Agrupación por Quincenas para BarChart
    const q1Tx = monthTx.filter(t => getEffectiveFortnight(t) === 1)
    const q2Tx = monthTx.filter(t => getEffectiveFortnight(t) === 2)

    const q1Inc = q1Tx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0)
    const q1Exp = q1Tx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0)
    const q2Inc = q2Tx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0)
    const q2Exp = q2Tx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0)

    const incomeVsExpenseData = [
      { name: '1ª Quincena (1-14)', Ingresos: q1Inc, Gastos: q1Exp },
      { name: '2ª Quincena (15-Fin)', Ingresos: q2Inc, Gastos: q2Exp },
      { name: 'Total Mes', Ingresos: totalIncome, Gastos: totalExpense }
    ]

    return {
      monthTx,
      totalIncome,
      totalExpense,
      netSavings,
      savingsRate,
      pieData,
      incomeVsExpenseData,
      categoryTotals
    }
  }, [transactions, cardCharges, currentMonth, currentYear])

  // ==============================================================================
  // 2. FILTRADO Y MÉTRICAS DEL MES COMPARATIVO
  // ==============================================================================
  const compareMonthData = useMemo(() => {
    const start = `${compareYear}-${compareMonth}-01`
    const lastDay = new Date(compareYear, parseInt(compareMonth, 10), 0).getDate()
    const end = `${compareYear}-${compareMonth}-${String(lastDay).padStart(2, '0')}`

    const monthTx = transactions.filter(t => t.date >= start && t.date <= end)

    const totalExpense = monthTx
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)

    const totalIncome = monthTx
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)

    const categoryTotals = buildSpendingByCategory(monthTx, cardCharges, start, end)

    return {
      totalExpense,
      totalIncome,
      categoryTotals
    }
  }, [transactions, cardCharges, compareMonth, compareYear])

  // ==============================================================================
  // 3. DATOS COMPARATIVOS COMBINADOS (MES BASE VS MES COMPARADO)
  // ==============================================================================
  const comparisonChartData = useMemo(() => {
    const baseLabel = `${MONTHS.find(m => m.value === currentMonth)?.label} ${currentYear}`
    const compareLabel = `${MONTHS.find(m => m.value === compareMonth)?.label} ${compareYear}`

    // Todas las categorías únicas entre ambos meses
    const allCategories = Array.from(new Set([
      ...Object.keys(baseMonthData.categoryTotals),
      ...Object.keys(compareMonthData.categoryTotals)
    ]))

    const categoryComparison = allCategories.map(cat => ({
      category: cat.length > 18 ? cat.substring(0, 16) + '...' : cat,
      fullName: cat,
      [baseLabel]: baseMonthData.categoryTotals[cat] || 0,
      [compareLabel]: compareMonthData.categoryTotals[cat] || 0
    })).sort((a, b) => ((b[baseLabel] || 0) + (b[compareLabel] || 0)) - ((a[baseLabel] || 0) + (a[compareLabel] || 0)))

    // Comparación general
    const diffExpense = baseMonthData.totalExpense - compareMonthData.totalExpense
    const pctChange = compareMonthData.totalExpense > 0
      ? Math.round((diffExpense / compareMonthData.totalExpense) * 100)
      : 0

    return {
      baseLabel,
      compareLabel,
      categoryComparison,
      diffExpense,
      pctChange
    }
  }, [baseMonthData, compareMonthData, currentMonth, currentYear, compareMonth, compareYear])

  const currentMonthName = MONTHS.find(m => m.value === currentMonth)?.label || 'Mes'
  const compareMonthName = MONTHS.find(m => m.value === compareMonth)?.label || 'Mes'

  return (
    <div className="space-y-8 animate-fadeIn">
      
      {/* Header con Controles de Selección de Mes */}
      <div className="p-6 rounded-3xl glass-panel border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Estadísticas & Análisis Financiero
              </h2>
              <p className="text-xs text-slate-400">
                Visualización gráfica inteligente de tus ingresos, gastos y comparativas
              </p>
            </div>
          </div>
        </div>

        {/* Selector de Mes y Año Base */}
        <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mes Base:</span>
          </div>
          <select
            value={currentMonth}
            onChange={(e) => setCurrentMonth(e.target.value)}
            className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
          >
            {MONTHS.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <select
            value={currentYear}
            onChange={(e) => setCurrentYear(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
          >
            {availableYears.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards Rápidas del Mes Base */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Ingresos */}
        <div className="p-5 rounded-2xl glass-card border border-emerald-500/20 bg-slate-900/60 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-emerald-400 block mb-1">
              Ingresos del Mes
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-400">
              +{formatCurrency(baseMonthData.totalIncome)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Total Gastos */}
        <div className="p-5 rounded-2xl glass-card border border-rose-500/20 bg-slate-900/60 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-rose-400 block mb-1">
              Gastos del Mes
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-rose-400">
              -{formatCurrency(baseMonthData.totalExpense)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        {/* Balance Neto */}
        <div className="p-5 rounded-2xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">
              Balance Neto (Ahorro)
            </span>
            <div className={`text-xl sm:text-2xl font-extrabold ${baseMonthData.netSavings >= 0 ? 'text-white' : 'text-rose-400'}`}>
              {formatCurrency(baseMonthData.netSavings)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        {/* Tasa de Ahorro */}
        <div className="p-5 rounded-2xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">
              Tasa de Retención / Ahorro
            </span>
            <div className={`text-xl sm:text-2xl font-extrabold ${baseMonthData.savingsRate >= 20 ? 'text-emerald-400' : baseMonthData.savingsRate >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>
              {baseMonthData.savingsRate}%
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400">
            <Percent className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* FILA 1: Gráfico de Pastel (PieChart) & Gráfico de Barras (BarChart) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* 1. GRÁFICO DE PASTEL (Gastos del Mes por Categoría) */}
        <div className="p-6 rounded-3xl glass-card border border-slate-800/90 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieIcon className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-bold text-white">
                Distribución de Gastos por Categoría
              </h3>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
              {currentMonthName} {currentYear}
            </span>
          </div>

          {baseMonthData.pieData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-500 space-y-2">
              <AlertCircle className="w-8 h-8 text-slate-600" />
              <p className="text-sm font-semibold">No hay gastos registrados en {currentMonthName} {currentYear}</p>
              <p className="text-xs text-slate-500">Registra transacciones para visualizar el gráfico de pastel.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={baseMonthData.pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      innerRadius={48}
                      paddingAngle={3}
                    >
                      {baseMonthData.pieData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                          stroke="#1d2742"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Leyenda y Desglose Detallado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {baseMonthData.pieData.map((item, index) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <span className="font-medium text-slate-300 truncate" title={item.name}>
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="font-bold text-white">{formatCurrency(item.value)}</span>
                      <span className="text-[10px] text-slate-400 font-semibold">({item.percentage}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. GRÁFICO DE BARRAS (Ingresos vs Gastos del Mes) */}
        <div className="p-6 rounded-3xl glass-card border border-slate-800/90 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-teal-400" />
              <h3 className="text-base font-bold text-white">
                Comparativa: Ingresos vs Gastos
              </h3>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
              {currentMonthName} {currentYear}
            </span>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={baseMonthData.incomeVsExpenseData}
                margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2a3659" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#9aa8c4"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#36436a' }}
                />
                <YAxis
                  stroke="#9aa8c4"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#36436a' }}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  wrapperStyle={{ paddingBottom: '10px', fontSize: '12px' }}
                />
                <Bar
                  dataKey="Ingresos"
                  fill="#38bdf8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={45}
                />
                <Bar
                  dataKey="Gastos"
                  fill="#f43f5e"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={45}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Resumen Quincenal en Tarjetas */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400 block font-medium">1ª Quincena (1-14)</span>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-emerald-400">+{formatCurrency(baseMonthData.incomeVsExpenseData[0].Ingresos)}</span>
                <span className="text-rose-400">-{formatCurrency(baseMonthData.incomeVsExpenseData[0].Gastos)}</span>
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400 block font-medium">2ª Quincena (15-Fin)</span>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-emerald-400">+{formatCurrency(baseMonthData.incomeVsExpenseData[1].Ingresos)}</span>
                <span className="text-rose-400">-{formatCurrency(baseMonthData.incomeVsExpenseData[1].Gastos)}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* FILA 2: COMPARADOR INTERACTIVO ENTRE MESES */}
      <div className="p-6 rounded-3xl glass-card border border-slate-800/90 shadow-2xl space-y-6">
        
        {/* Controles de Selección del Mes de Comparación */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-indigo-400" />
              <span>Comparación entre Períodos Mensuales</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Compara tus patrones de gasto entre <span className="text-emerald-400 font-semibold">{currentMonthName} {currentYear}</span> y otro mes elegido
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800 self-start sm:self-auto">
            <span className="text-xs font-semibold text-slate-400 pl-2">Comparar con:</span>
            <select
              value={compareMonth}
              onChange={(e) => setCompareMonth(e.target.value)}
              className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
            >
              {MONTHS.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <select
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
            >
              {availableYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Resumen de la Comparativa */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-emerald-500/30">
            <span className="text-[11px] font-semibold text-emerald-400 block mb-1">
              Gastos en {comparisonChartData.baseLabel}
            </span>
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {formatCurrency(baseMonthData.totalExpense)}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-indigo-500/30">
            <span className="text-[11px] font-semibold text-indigo-400 block mb-1">
              Gastos en {comparisonChartData.compareLabel}
            </span>
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {formatCurrency(compareMonthData.totalExpense)}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-700">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">
              Diferencia de Gastos
            </span>
            <div className="flex items-center gap-2">
              <span className={`text-lg sm:text-xl font-extrabold ${comparisonChartData.diffExpense <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {comparisonChartData.diffExpense <= 0 ? '-' : '+'}{formatCurrency(Math.abs(comparisonChartData.diffExpense))}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                comparisonChartData.diffExpense <= 0 
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}>
                {comparisonChartData.pctChange > 0 ? `+${comparisonChartData.pctChange}%` : `${comparisonChartData.pctChange}%`}
              </span>
            </div>
          </div>

        </div>

        {/* Gráfico de Barras Comparativo por Categorías */}
        {comparisonChartData.categoryComparison.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-500 space-y-2">
            <AlertCircle className="w-8 h-8 text-slate-600" />
            <p className="text-sm font-semibold">No hay suficientes datos para comparar ambos meses</p>
            <p className="text-xs text-slate-500">Registra gastos en ambos períodos para ver la comparativa por categoría.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-300">
              Gastos por Categoría: {comparisonChartData.baseLabel} vs {comparisonChartData.compareLabel}
            </h4>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonChartData.categoryComparison}
                  margin={{ top: 20, right: 10, left: 0, bottom: 40 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a3659" vertical={false} />
                  <XAxis
                    dataKey="category"
                    stroke="#9aa8c4"
                    fontSize={11}
                    tickLine={false}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis
                    stroke="#9aa8c4"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '12px', fontSize: '12px' }} />
                  <Bar
                    dataKey={comparisonChartData.baseLabel}
                    fill="#38bdf8"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    dataKey={comparisonChartData.compareLabel}
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

      </div>

    </div>
  )
}
