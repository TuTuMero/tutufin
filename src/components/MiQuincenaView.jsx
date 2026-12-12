import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useCreditCard } from '../context/CreditCardContext'
import { CATEGORY_IDS, formatCurrency, formatDate, getLocalDateString, getLastExchangeRate } from '../lib/constants'
import { computeQuincenaSummary } from '../lib/quincena'
import RecurringManager from './RecurringManager'
import BankAlertsPanel from './BankAlertsPanel'
import {
  Wallet, Zap, Bug, Car, UtensilsCrossed, ShoppingBag, Film, MoreHorizontal,
  CreditCard, Landmark, Loader2, Check, CalendarClock, Repeat, Settings2,
  AlertTriangle, PiggyBank, ListChecks, Sparkles
} from 'lucide-react'

const QUICK_CATEGORIES = [
  { id: CATEGORY_IDS.HORMIGA, label: 'Hormiga', icon: Bug },
  { id: CATEGORY_IDS.TRANSPORT, label: 'Transporte', icon: Car },
  { id: CATEGORY_IDS.FOOD, label: 'Comida', icon: UtensilsCrossed },
  { id: CATEGORY_IDS.ONLINE, label: 'En línea', icon: ShoppingBag },
  { id: 'ocio', label: 'Ocio', icon: Film },
  { id: CATEGORY_IDS.OTHER_EXPENSE, label: 'Otro', icon: MoreHorizontal }
]

const LEVEL_STYLES = {
  green: { bar: 'from-emerald-500 to-teal-400', text: 'text-emerald-300', label: 'Vas bien' },
  yellow: { bar: 'from-amber-500 to-yellow-400', text: 'text-amber-300', label: 'Ojo, frena un poco' },
  red: { bar: 'from-rose-600 to-red-500', text: 'text-rose-300', label: 'Te pasaste del tope' }
}

const money = (n) => formatCurrency(Math.round(Number(n) || 0)).replace(/\.00$/, '')

export default function MiQuincenaView({ userId, transactions = [], availableBalance = 0, goals = [], onChanged }) {
  const { charges = [], addCharge, card } = useCreditCard()

  const [recurring, setRecurring] = useState([])
  const [settings, setSettings] = useState({ hormiga_cap: 1500, savings_per_fortnight: 0 })
  const [settingsDraft, setSettingsDraft] = useState({ hormiga_cap: '1500', savings_per_fortnight: '0' })
  const [loadError, setLoadError] = useState(null)
  const [showManager, setShowManager] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  // Gasto rápido
  const [qAmount, setQAmount] = useState('')
  const [qCategory, setQCategory] = useState(CATEGORY_IDS.HORMIGA)
  const [qMethod, setQMethod] = useState('cuenta')
  const [qNote, setQNote] = useState('')
  const [qSaving, setQSaving] = useState(false)
  const [qDone, setQDone] = useState(false)
  const [registeringId, setRegisteringId] = useState(null)

  const today = getLocalDateString()

  const loadData = useCallback(async () => {
    if (!userId) return
    const [recRes, setRes] = await Promise.all([
      supabase.from('recurring_expenses').select('*').eq('user_id', userId).order('day_of_month'),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle()
    ])
    if (recRes.error || setRes.error) {
      setLoadError((recRes.error || setRes.error).message)
      return
    }
    setLoadError(null)
    setRecurring(recRes.data || [])
    if (setRes.data) {
      setSettings(setRes.data)
      setSettingsDraft({
        hormiga_cap: String(setRes.data.hormiga_cap),
        savings_per_fortnight: String(setRes.data.savings_per_fortnight)
      })
    }
  }, [userId])

  useEffect(() => { loadData() }, [loadData])

  const s = useMemo(() => computeQuincenaSummary({
    today,
    transactions,
    cardCharges: charges,
    recurring,
    settings,
    availableBalance,
    getRate: getLastExchangeRate
  }), [today, transactions, charges, recurring, settings, availableBalance])

  const level = LEVEL_STYLES[s.hormigaLevel]
  const carGoal = goals.find((g) => /carro|auto|veh[ií]culo|corolla/i.test(g.name || ''))

  // ── Acciones ──────────────────────────────────────────────────────────────
  const handleQuickExpense = async (e) => {
    e.preventDefault()
    const amount = parseFloat(qAmount)
    if (!(amount > 0)) return
    setQSaving(true)
    const label = QUICK_CATEGORIES.find((c) => c.id === qCategory)?.label || 'Gasto'
    const description = qNote.trim() || label

    let error = null
    if (qMethod === 'tarjeta') {
      const res = await addCharge({ merchant: description, amount, category: qCategory, date: today, description })
      if (!res.success) error = res.error
    } else {
      const { error: err } = await supabase.from('transactions').insert([{
        user_id: userId, amount, type: 'expense', category: qCategory, date: today, description, currency: 'DOP'
      }])
      if (err) error = err.message
    }
    setQSaving(false)
    if (error) return window.alert('No se pudo guardar: ' + error)

    setQAmount('')
    setQNote('')
    setQDone(true)
    setTimeout(() => setQDone(false), 1800)
    onChanged?.()
  }

  const handleRegisterFixed = async (item) => {
    setRegisteringId(item.id)
    const date = item.dueDate <= today ? item.dueDate : today
    const isForeign = item.currency !== 'DOP'
    const rate = getLastExchangeRate(item.currency)
    const description = isForeign ? `${item.name} (${item.currency} ${Number(item.amount).toFixed(2)})` : item.name

    let error = null
    if (item.payment_method === 'tarjeta') {
      const res = await addCharge({
        merchant: item.name, amount: item.amountDop, category: item.category, date, description, recurringId: item.id
      })
      if (!res.success) error = res.error
    } else {
      const { error: err } = await supabase.from('transactions').insert([{
        user_id: userId,
        amount: item.amountDop,
        type: 'expense',
        category: item.category,
        date,
        description,
        recurring_id: item.id,
        currency: item.currency,
        original_amount: isForeign ? Number(item.amount) : null,
        exchange_rate: isForeign ? rate : null
      }])
      if (err) error = err.message
    }
    setRegisteringId(null)
    if (error) return window.alert('No se pudo registrar: ' + error)
    onChanged?.()
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    const next = {
      user_id: userId,
      hormiga_cap: Math.max(0, parseFloat(settingsDraft.hormiga_cap) || 0),
      savings_per_fortnight: Math.max(0, parseFloat(settingsDraft.savings_per_fortnight) || 0),
      updated_at: new Date().toISOString()
    }
    const { error } = await supabase.from('user_settings').upsert(next)
    if (error) return window.alert('No se pudieron guardar los ajustes: ' + error.message)
    setSettings(next)
    setShowSettings(false)
  }

  // ── Vista ─────────────────────────────────────────────────────────────────
  if (loadError) {
    const missingDb = /does not exist|schema cache|recurring_expenses|user_settings/i.test(loadError)
    return (
      <div className="rounded-3xl glass-card p-6 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
        {missingDb ? (
          <>
            <h3 className="font-bold text-white">Falta preparar la base de datos para "Mi Quincena"</h3>
            <p className="text-sm text-slate-400">Hay que ejecutar <code className="text-cyan-300">migration_mi_quincena_3.sql</code> en Supabase.</p>
          </>
        ) : (
          <>
            <h3 className="font-bold text-white">No se pudo cargar Mi Quincena</h3>
            <p className="text-sm text-slate-400">Puede ser la conexión o que tu sesión venció. Prueba otra vez; si sigue, cierra sesión y vuelve a entrar.</p>
            <button onClick={loadData} className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600">Reintentar</button>
          </>
        )}
        <p className="text-xs text-slate-500">{loadError}</p>
      </div>
    )
  }

  const subs = s.fixedItems.filter((r) => r.kind === 'suscripcion')
  const isNegative = s.free < 0

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Saldo libre diario */}
      <section className="relative overflow-hidden rounded-3xl glass-card p-5 sm:p-7">
        <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-cyan-400/10 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Wallet className="w-4 h-4" />
              {s.fortnight === 1 ? '1ª Quincena (1–14)' : '2ª Quincena (15–fin)'} · cobro el día {s.payday}
            </span>
            <p className="text-sm text-slate-300">Puedes gastar hoy</p>
            <div className={`font-display text-4xl sm:text-5xl font-bold tracking-tight ${isNegative ? 'text-rose-400' : 'text-white'}`}>
              {money(s.dailyFree)}<span className="text-lg sm:text-xl text-slate-400 font-sans font-semibold"> /día</span>
            </div>
            <p className="text-xs text-slate-400">
              {s.daysLeft === 1 ? 'Último día de la quincena' : `Por ${s.daysLeft} días, hasta el cierre del ${formatDate(s.end)}`}
              {' '}sin tocar tu ahorro{carGoal ? ` ni la meta "${carGoal.name}"` : ''}.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
            <div className="px-3 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Gastado hoy</div>
              <div className="text-sm sm:text-base font-bold text-rose-300">{money(s.spentToday)}</div>
            </div>
            <div className="px-3 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">En la quincena</div>
              <div className="text-sm sm:text-base font-bold text-white">{money(s.qSpent)}</div>
            </div>
            <div className="px-3 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Libre total</div>
              <div className={`text-sm sm:text-base font-bold ${isNegative ? 'text-rose-400' : 'text-emerald-300'}`}>{money(s.free)}</div>
            </div>
          </div>
        </div>

        {/* Cómo se calcula */}
        <div className="relative mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>Saldo <b className="text-slate-200">{money(s.availableBalance)}</b></span>
          <span>− fijos por pagar <b className="text-slate-200">{money(s.pendingFixedCash)}</b></span>
          <span>− ahorro por apartar <b className="text-slate-200">{money(s.savingsPending)}</b></span>
          <span>= libre <b className={isNegative ? 'text-rose-400' : 'text-emerald-300'}>{money(s.free)}</b></span>
          <button onClick={() => setShowSettings((v) => !v)} className="ml-auto inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-semibold">
            <Settings2 className="w-3.5 h-3.5" /> Ajustes
          </button>
        </div>

        {isNegative && (
          <p className="relative mt-3 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            Tus fijos y tu ahorro de esta quincena suman más que tu saldo. Evita gastos extra hasta el cobro del {s.payday}.
          </p>
        )}

        {showSettings && (
          <form onSubmit={handleSaveSettings} className="relative mt-4 grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end animate-fadeIn">
            <label className="text-xs text-slate-300 space-y-1">
              <span className="block font-semibold">Tope de gasto hormiga por quincena (RD$)</span>
              <input type="number" min="0" step="50" value={settingsDraft.hormiga_cap}
                onChange={(e) => setSettingsDraft((d) => ({ ...d, hormiga_cap: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40" />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span className="block font-semibold">Ahorro por quincena: fondo + carro (RD$)</span>
              <input type="number" min="0" step="100" value={settingsDraft.savings_per_fortnight}
                onChange={(e) => setSettingsDraft((d) => ({ ...d, savings_per_fortnight: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40" />
            </label>
            <button type="submit" className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600">
              Guardar
            </button>
          </form>
        )}
      </section>

      {/* Alertas del banco (Gmail) */}
      <BankAlertsPanel userId={userId} onChanged={onChanged} />

      <div className="grid lg:grid-cols-2 gap-5 sm:gap-6">
        {/* 2. Gasto rápido */}
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <h3 className="flex items-center gap-2 font-bold text-white"><Zap className="w-4 h-4 text-cyan-300" /> Gasto rápido</h3>
          <form onSubmit={handleQuickExpense} className="space-y-3">
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">RD$</span>
              <input
                type="number" inputMode="decimal" step="0.01" min="0.01" required
                value={qAmount} onChange={(e) => setQAmount(e.target.value)} placeholder="0"
                className="w-full pl-14 pr-4 py-3 bg-slate-950/70 border border-slate-700/80 rounded-2xl text-2xl font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_CATEGORIES.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => setQCategory(id)}
                  className={`flex flex-col items-center gap-1 py-2.5 rounded-2xl text-xs font-semibold border transition ${
                    qCategory === id
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-white'
                      : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}>
                  <Icon className="w-4 h-4" />{label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={qNote} onChange={(e) => setQNote(e.target.value)} placeholder="Nota (opcional): colmado, Uber…"
                className="flex-1 px-3 py-2 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40" />
              <div className="flex p-1 bg-slate-950/70 rounded-xl border border-slate-800 text-xs font-semibold">
                <button type="button" onClick={() => setQMethod('cuenta')} title="Sale de la cuenta"
                  className={`px-2.5 rounded-lg flex items-center gap-1 ${qMethod === 'cuenta' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>
                  <Landmark className="w-3.5 h-3.5" />Cuenta
                </button>
                <button type="button" onClick={() => setQMethod('tarjeta')} disabled={!card?.id} title="Con la tarjeta"
                  className={`px-2.5 rounded-lg flex items-center gap-1 ${qMethod === 'tarjeta' ? 'bg-amber-600/80 text-white' : 'text-slate-400'}`}>
                  <CreditCard className="w-3.5 h-3.5" />Tarjeta
                </button>
              </div>
            </div>
            <button type="submit" disabled={qSaving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500">
              {qSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : qDone ? <Check className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
              {qDone ? '¡Anotado!' : 'Anotar gasto de hoy'}
            </button>
          </form>
        </section>

        {/* 3. Semáforo de gasto hormiga */}
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white"><Bug className="w-4 h-4 text-orange-300" /> Gasto hormiga</h3>
            <span className={`text-xs font-bold ${level.text}`}>{level.label}</span>
          </div>
          <div>
            <div className="flex items-end justify-between mb-2">
              <span className="font-display text-3xl font-bold text-white">{s.hormigaPct}%</span>
              <span className="text-xs text-slate-400">{money(s.hormigaSpent)} de {money(s.hormigaCap)} · {s.hormigaCount} {s.hormigaCount === 1 ? 'compra' : 'compras'}</span>
            </div>
            <div className="h-3 rounded-full bg-slate-950/60 border border-slate-800 overflow-hidden">
              <div className={`h-full rounded-full bg-gradient-to-r ${level.bar} transition-all duration-700`} style={{ width: `${Math.min(100, s.hormigaPct)}%` }} />
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {s.hormigaCap <= 0
              ? 'Ponle un tope en Ajustes para activar el semáforo.'
              : s.hormigaSpent > s.hormigaCap
                ? `Te pasaste por ${money(s.hormigaSpent - s.hormigaCap)}. Ese dinero sale de tu ahorro: compénsalo saltándote los extras hasta el cobro del ${s.payday}.`
                : `Te quedan ${money(s.hormigaCap - s.hormigaSpent)} para antojos y colmado hasta el ${formatDate(s.end)}.`}
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-slate-800">
              <span className="text-slate-400 block">Compras en línea (quincena)</span>
              <b className="text-white">{money(s.onlineSpent)}</b>
            </div>
            <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-slate-800">
              <span className="text-slate-400 flex items-center gap-1"><PiggyBank className="w-3 h-3" /> Ahorrado (quincena)</span>
              <b className="text-white">{money(s.savedThisQ)}</b>{s.savingsTarget > 0 && <span className="text-slate-500"> / {money(s.savingsTarget)}</span>}
            </div>
          </div>
        </section>

        {/* 4. Gastos fijos de la quincena */}
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white"><ListChecks className="w-4 h-4 text-cyan-300" /> Fijos de esta quincena</h3>
            <button onClick={() => setShowManager(true)} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">Administrar</button>
          </div>
          {s.dueNow.length === 0 ? (
            <div className="text-center py-4 space-y-2">
              <p className="text-sm text-slate-400">No tienes fijos que venzan en esta quincena.</p>
              {recurring.length === 0 && (
                <button onClick={() => setShowManager(true)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  + Cargar universidad, aporte a la casa, Claude, Spotify…
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2">
              {s.dueNow.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-950/40 border border-slate-800">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <CalendarClock className="w-3 h-3" />
                      {item.paid ? 'Registrado' : item.overdue ? `Venció el ${formatDate(item.dueDate)}` : `Vence el ${formatDate(item.dueDate)}`}
                      {item.payment_method === 'tarjeta' && ' · tarjeta'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-sm font-bold text-white">{money(item.amountDop)}</span>
                    {item.paid ? (
                      <span className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300"><Check className="w-4 h-4" /></span>
                    ) : (
                      <button onClick={() => handleRegisterFixed(item)} disabled={registeringId === item.id}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${item.overdue ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>
                        {registeringId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Pagado'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {s.pendingFixedCard > 0 && (
            <p className="text-[11px] text-slate-400">
              {money(s.pendingFixedCard)} se cobran a la tarjeta: no bajan tu saldo hoy, pero suben lo que pagarás en el corte.
            </p>
          )}
        </section>

        {/* 5. Suscripciones y compras en línea */}
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white"><Repeat className="w-4 h-4 text-sky-300" /> Suscripciones</h3>
            <button onClick={() => setShowManager(true)} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">+ Agregar</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="px-3 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Al mes</div>
              <div className="font-bold text-white">{money(s.subsMonthly)}</div>
            </div>
            <div className="px-3 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800">
              <div className="text-[10px] uppercase tracking-wide text-slate-400">Al año</div>
              <div className="font-bold text-white">{money(s.subsYearly)}</div>
            </div>
          </div>
          {subs.length === 0 ? (
            <p className="text-sm text-slate-400">Agrega Claude, Spotify y lo que se cobre solo cada mes para ver cuánto te cuestan al año.</p>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {subs.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-200 truncate">
                    {sub.name}
                    <span className="text-[11px] text-slate-500"> · día {sub.day_of_month}{sub.payment_method === 'tarjeta' ? ' · tarjeta' : ''}</span>
                  </span>
                  <span className="font-semibold text-white flex-shrink-0">
                    {sub.currency !== 'DOP' && <span className="text-[11px] text-slate-500 mr-1">{sub.currency} {Number(sub.amount).toFixed(2)} ≈</span>}
                    {money(sub.amountDop)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {subs.some((x) => x.currency !== 'DOP') && (
            <p className="text-[11px] text-slate-500 flex items-start gap-1">
              <Sparkles className="w-3 h-3 mt-0.5 flex-shrink-0" />
              Los cobros en dólares usan la última tasa que escribiste ({formatCurrency(getLastExchangeRate('USD'))} por USD). Tu banco puede sumar un recargo por compra internacional.
            </p>
          )}
        </section>
      </div>

      {showManager && (
        <RecurringManager
          userId={userId}
          items={recurring}
          onChanged={loadData}
          onClose={() => setShowManager(false)}
        />
      )}
    </div>
  )
}
