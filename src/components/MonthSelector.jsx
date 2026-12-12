import React from 'react'
import { MONTHS } from '../lib/constants'
import { ChevronLeft, ChevronRight, Calendar, Filter } from 'lucide-react'

export default function MonthSelector({ 
  selectedYear, 
  setSelectedYear, 
  selectedMonth, 
  setSelectedMonth, 
  activeFortnightTab, 
  setActiveFortnightTab 
}) {
  const currentYear = new Date().getFullYear()
  const years = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1]

  const handlePrevMonth = () => {
    let m = parseInt(selectedMonth, 10) - 1
    if (m < 1) {
      setSelectedMonth('12')
      setSelectedYear(prev => prev - 1)
    } else {
      setSelectedMonth(m < 10 ? `0${m}` : `${m}`)
    }
  }

  const handleNextMonth = () => {
    let m = parseInt(selectedMonth, 10) + 1
    if (m > 12) {
      setSelectedMonth('01')
      setSelectedYear(prev => prev + 1)
    } else {
      setSelectedMonth(m < 10 ? `0${m}` : `${m}`)
    }
  }

  const handleCurrentMonth = () => {
    const now = new Date()
    const curM = now.getMonth() + 1
    setSelectedMonth(curM < 10 ? `0${curM}` : `${curM}`)
    setSelectedYear(now.getFullYear())
  }

  const currentMonthName = MONTHS.find(m => m.value === selectedMonth)?.label || 'Mes'

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-4 rounded-2xl glass-card border border-slate-800/80 bg-slate-900/60 shadow-xl">
      {/* Month & Year Controls */}
      <div className="flex items-center justify-between sm:justify-start gap-2">
        <button
          onClick={handlePrevMonth}
          title="Mes Anterior"
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          {/* Month Selector */}
          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 cursor-pointer"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value} className="bg-slate-900 text-white">
                  {m.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
              ▼
            </div>
          </div>

          {/* Year Selector */}
          <div className="relative">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="appearance-none pl-3 pr-8 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y} className="bg-slate-900 text-white">
                  {y}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
              ▼
            </div>
          </div>
        </div>

        <button
          onClick={handleNextMonth}
          title="Mes Siguiente"
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <button
          onClick={handleCurrentMonth}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Mes Actual</span>
        </button>
      </div>

      {/* Fortnight Filter Pills */}
      <div className="flex items-center p-1 bg-slate-950/70 rounded-xl border border-slate-800 text-xs font-medium">
        <button
          onClick={() => setActiveFortnightTab('all')}
          className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition-all duration-200 ${
            activeFortnightTab === 'all'
              ? 'bg-emerald-600 text-white font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Todo el Mes
        </button>

        <button
          onClick={() => setActiveFortnightTab('q1')}
          className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition-all duration-200 ${
            activeFortnightTab === 'q1'
              ? 'bg-emerald-600 text-white font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          1ª Qna (1-14)
        </button>

        <button
          onClick={() => setActiveFortnightTab('q2')}
          className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition-all duration-200 ${
            activeFortnightTab === 'q2'
              ? 'bg-emerald-600 text-white font-semibold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          2ª Qna (15-Fin)
        </button>
      </div>
    </div>
  )
}
