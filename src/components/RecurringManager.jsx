import React, { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { EXPENSE_CATEGORIES, TRANSFER_CATEGORIES, formatCurrency, getCategoryLabel } from '../lib/constants'
import { Plus, Trash2, Loader2, CreditCard, Landmark, Power, X } from 'lucide-react'

// Atajos para no escribir todo desde cero (el monto y el día los pones tú)
const PRESETS = [
  { name: 'Claude', currency: 'USD', kind: 'suscripcion', category: 'suscripciones', payment_method: 'tarjeta' },
  { name: 'Spotify', currency: 'DOP', kind: 'suscripcion', category: 'suscripciones', payment_method: 'tarjeta' },
  { name: 'Universidad', currency: 'DOP', kind: 'fijo', category: 'educacion', payment_method: 'cuenta' },
  { name: 'Aporte a la casa', currency: 'DOP', kind: 'fijo', category: 'vivienda', payment_method: 'cuenta' },
  { name: 'Transporte base', currency: 'DOP', kind: 'fijo', category: 'transporte', payment_method: 'cuenta' }
]

const EMPTY = { name: '', amount: '', currency: 'DOP', day_of_month: '', kind: 'fijo', category: 'otros_gastos', payment_method: 'cuenta' }
const SELECTABLE = EXPENSE_CATEGORIES.filter((c) => !TRANSFER_CATEGORIES.includes(c.id))

const inputCls = 'w-full px-3 py-2 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40'

export default function RecurringManager({ userId, items, onChanged, onClose }) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSave = async (e) => {
    e.preventDefault()
    setError(null)
    const amount = parseFloat(form.amount)
    const day = parseInt(form.day_of_month, 10)
    if (!form.name.trim()) return setError('Ponle un nombre (ej. Claude, Universidad).')
    if (!(amount > 0)) return setError('Escribe un monto mayor a 0.')
    if (!(day >= 1 && day <= 31)) return setError('El día de cobro va del 1 al 31.')

    setSaving(true)
    const { error: err } = await supabase.from('recurring_expenses').insert([{
      user_id: userId,
      name: form.name.trim(),
      amount,
      currency: form.currency,
      day_of_month: day,
      kind: form.kind,
      category: form.category,
      payment_method: form.payment_method
    }])
    setSaving(false)
    if (err) return setError(err.message)
    setForm(EMPTY)
    onChanged()
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.name}" de tus gastos fijos? Los movimientos ya registrados se quedan.`)) return
    const { error: err } = await supabase.from('recurring_expenses').delete().eq('id', item.id).eq('user_id', userId)
    if (err) return window.alert('No se pudo eliminar: ' + err.message)
    onChanged()
  }

  const handleToggle = async (item) => {
    const { error: err } = await supabase.from('recurring_expenses')
      .update({ is_active: !item.is_active }).eq('id', item.id).eq('user_id', userId)
    if (err) return window.alert('No se pudo actualizar: ' + err.message)
    onChanged()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn" onClick={onClose}>
      <div
        className="relative w-full max-w-xl max-h-[92vh] flex flex-col bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl glass-panel overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-white">Gastos fijos y suscripciones</h3>
            <p className="text-xs text-slate-400">Universidad, aporte a la casa, Claude, Spotify… Se descuentan solos de tu saldo libre.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Lista actual */}
          {items.length > 0 ? (
            <ul className="space-y-2">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl border ${item.is_active ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-950/20 border-slate-800/50 opacity-60'}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white truncate">{item.name}</span>
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${item.kind === 'suscripcion' ? 'bg-sky-500/15 text-sky-300' : 'bg-slate-700/60 text-slate-300'}`}>
                        {item.kind === 'suscripcion' ? 'Suscripción' : 'Fijo'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      {item.payment_method === 'tarjeta' ? <CreditCard className="w-3 h-3" /> : <Landmark className="w-3 h-3" />}
                      <span>Día {item.day_of_month} · {getCategoryLabel(item.category)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-sm font-bold text-white">
                      {item.currency === 'DOP' ? formatCurrency(item.amount) : `${item.currency} ${Number(item.amount).toFixed(2)}`}
                    </span>
                    <button onClick={() => handleToggle(item)} title={item.is_active ? 'Pausar' : 'Activar'} className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800">
                      <Power className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(item)} title="Eliminar" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400 text-center py-2">Todavía no tienes gastos fijos. Empieza con un atajo:</p>
          )}

          {/* Formulario */}
          <form onSubmit={handleSave} className="space-y-3 p-4 rounded-2xl bg-slate-950/40 border border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, ...p }))}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  + {p.name}
                </button>
              ))}
            </div>

            {error && <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>}

            <div className="grid grid-cols-2 gap-2">
              <input className={`${inputCls} col-span-2`} placeholder="Nombre (ej. Claude Pro)" value={form.name} onChange={(e) => set('name', e.target.value)} />
              <div className="flex gap-2 col-span-2 sm:col-span-1">
                <input className={inputCls} type="number" step="0.01" min="0.01" placeholder="Monto" value={form.amount} onChange={(e) => set('amount', e.target.value)} />
                <select className={`${inputCls} w-24`} value={form.currency} onChange={(e) => set('currency', e.target.value)}>
                  <option value="DOP">DOP</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <input className={`${inputCls} col-span-2 sm:col-span-1`} type="number" min="1" max="31" placeholder="Día de cobro (1-31)" value={form.day_of_month} onChange={(e) => set('day_of_month', e.target.value)} />
              <select className={inputCls} value={form.kind} onChange={(e) => set('kind', e.target.value)}>
                <option value="fijo">Gasto fijo</option>
                <option value="suscripcion">Suscripción</option>
              </select>
              <select className={inputCls} value={form.payment_method} onChange={(e) => set('payment_method', e.target.value)}>
                <option value="cuenta">Sale de la cuenta</option>
                <option value="tarjeta">Se cobra a la tarjeta</option>
              </select>
              <select className={`${inputCls} col-span-2`} value={form.category} onChange={(e) => set('category', e.target.value)}>
                {SELECTABLE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Agregar</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
