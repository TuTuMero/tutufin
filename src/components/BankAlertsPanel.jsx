import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useCreditCard } from '../context/CreditCardContext'
import { EXPENSE_CATEGORIES, TRANSFER_CATEGORIES, formatCurrency, formatDate, getCategoryLabel } from '../lib/constants'
import { Mail, Check, X, Loader2, KeyRound, Copy, CreditCard, Landmark, Undo2, ArrowLeftRight, Banknote } from 'lucide-react'

// Las más usadas, a un toque; el resto en "Más…"
const QUICK = [
  { id: 'hormiga', label: 'Hormiga' },
  { id: 'transporte', label: 'Transporte' },
  { id: 'alimentacion', label: 'Comida' },
  { id: 'ocio', label: 'Ocio' },
  { id: 'compras_online', label: 'En línea' },
  { id: 'suscripciones', label: 'Suscripción' }
]
const MORE = EXPENSE_CATEGORIES.filter((c) => !TRANSFER_CATEGORIES.includes(c.id) && !QUICK.some((q) => q.id === c.id))

const KIND_LABEL = { consumo: 'Consumo', retiro: 'Retiro de cajero', transferencia: 'Transferencia', reverso: 'Reverso' }
const SOURCE_LABEL = { qik: 'Qik', banreservas: 'Banreservas' }

export default function BankAlertsPanel({ userId, onChanged }) {
  const { refreshCardData } = useCreditCard()
  const [pending, setPending] = useState([])
  const [recent, setRecent] = useState([])
  const [cards, setCards] = useState([])
  const [routes, setRoutes] = useState({})
  const [tokenInfo, setTokenInfo] = useState(null)
  const [newToken, setNewToken] = useState(null)
  const [copied, setCopied] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [remember, setRemember] = useState({})
  const [missing, setMissing] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    if (!userId) return
    const [pend, rec, tok, set, seen] = await Promise.all([
      supabase.from('bank_alerts').select('*').eq('user_id', userId).or('status.eq.pendiente,needs_review.eq.true')
        .order('alert_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('bank_alerts').select('id, merchant, amount, alert_date, status, category, kind, route')
        .eq('user_id', userId).neq('status', 'pendiente').eq('needs_review', false).order('created_at', { ascending: false }).limit(5),
      supabase.from('ingest_tokens').select('created_at, last_used_at').eq('user_id', userId).maybeSingle(),
      supabase.from('user_settings').select('card_routes').eq('user_id', userId).maybeSingle(),
      supabase.from('bank_alerts').select('card_last4, source').eq('user_id', userId).not('card_last4', 'is', null).limit(200)
    ])
    if (pend.error) {
      setMissing(/bank_alerts|schema cache|does not exist/i.test(pend.error.message))
      setLoaded(true)
      return
    }
    setMissing(false)
    setPending(pend.data || [])
    setRecent(rec.data || [])
    setTokenInfo(tok.data || null)
    setRoutes(set.data?.card_routes || {})
    const unique = new Map()
    ;(seen.data || []).forEach((c) => unique.set(c.card_last4, c.source))
    setCards([...unique.entries()].map(([last4, source]) => ({ last4, source })))
    setLoaded(true)
  }, [userId])

  // Cargar, y volver a mirar al regresar a la app o cada minuto
  useEffect(() => {
    load()
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    const timer = setInterval(load, 60000)
    return () => { window.removeEventListener('focus', onFocus); clearInterval(timer) }
  }, [load])

  const afterChange = async () => {
    await load()
    onChanged?.()
    refreshCardData?.()
  }

  const handleConfirm = async (alert, category) => {
    setBusyId(alert.id)
    const { error } = await supabase.rpc('confirm_bank_alert', {
      p_alert_id: alert.id,
      p_category: category,
      p_remember: remember[alert.id] !== false
    })
    setBusyId(null)
    if (error) return window.alert('No se pudo registrar: ' + error.message)
    afterChange()
  }

  const handleIgnore = async (alert) => {
    setBusyId(alert.id)
    if (alert.status === 'registrado' && !window.confirm(`¿Quitar "${alert.merchant}" (${formatCurrency(alert.amount)}) de tus gastos?`)) {
      setBusyId(null)
      return
    }
    const { error } = await supabase.rpc('ignore_bank_alert', { p_alert_id: alert.id })
    setBusyId(null)
    if (error) return window.alert('No se pudo quitar: ' + error.message)
    afterChange()
  }

  const handleGenerateToken = async () => {
    if (tokenInfo && !window.confirm('Se creará una clave nueva y la anterior dejará de funcionar. ¿Seguir?')) return
    const { data, error } = await supabase.rpc('create_ingest_token')
    if (error) return window.alert('No se pudo generar la clave: ' + error.message)
    setNewToken(data)
    setCopied(false)
    load()
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(newToken)
      setCopied(true)
    } catch {
      window.prompt('Copia tu clave:', newToken)
    }
  }

  const handleRoute = async (last4, route) => {
    const next = { ...routes, [last4]: route }
    setRoutes(next)
    const { error } = await supabase.from('user_settings').upsert({ user_id: userId, card_routes: next })
    if (error) {
      window.alert('No se pudo guardar: ' + error.message)
      load()
    }
  }

  if (!loaded) return null

  if (missing) {
    return (
      <section className="rounded-3xl glass-card p-5 text-sm text-slate-400">
        <b className="text-white">Alertas del banco:</b> falta ejecutar <code className="text-cyan-300">migration_correos_4.sql</code> en Supabase.
      </section>
    )
  }

  const connected = Boolean(tokenInfo)

  return (
    <section className={`rounded-3xl glass-card p-5 sm:p-6 space-y-4 ${pending.length > 0 ? 'ring-1 ring-cyan-400/40' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-bold text-white">
          <Mail className="w-4 h-4 text-cyan-300" /> Alertas del banco
          {pending.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
              {pending.length} por revisar
            </span>
          )}
        </h3>
        <span className={`text-[11px] font-semibold ${connected ? 'text-emerald-300' : 'text-slate-400'}`}>
          {connected
            ? (tokenInfo.last_used_at ? `Conectado · último correo ${formatDate(tokenInfo.last_used_at.slice(0, 10))}` : 'Clave creada · esperando el primer correo')
            : 'Sin conectar'}
        </span>
      </div>

      {/* Clave recién creada: se muestra una sola vez */}
      {newToken && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 space-y-2 animate-fadeIn">
          <p className="text-xs text-emerald-100 font-semibold">Tu clave (cópiala ahora, no se vuelve a mostrar):</p>
          <div className="flex gap-2">
            <code className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950/80 text-[11px] text-cyan-200 break-all">{newToken}</code>
            <button onClick={handleCopy} className="px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copiada' : 'Copiar'}
            </button>
          </div>
          <p className="text-[11px] text-slate-300">
            Pégala en tu script de Google como <code className="text-cyan-300">TUTUFIN_TOKEN</code>. Los pasos están en <code className="text-cyan-300">correos/LEEME.md</code>.
          </p>
          <button onClick={() => setNewToken(null)} className="text-[11px] text-slate-400 hover:text-white">Ya la guardé</button>
        </div>
      )}

      {!connected && !newToken && (
        <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-3">
          <p className="text-sm text-slate-300">
            Conecta tu Gmail: cada consumo de tu débito Qik o Banreservas se anota solo. Si no conozco el comercio, lo anoto en Otros gastos y aquí le cambias la categoría con un toque.
          </p>
          <button onClick={handleGenerateToken} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600">
            <KeyRound className="w-4 h-4" /> Generar clave
          </button>
        </div>
      )}

      {/* Pendientes */}
      {pending.length > 0 && (
        <ul className="space-y-3">
          {pending.map((a) => (
            <li key={a.id} className="p-3.5 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{a.merchant}</div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                    {a.kind === 'transferencia' ? <ArrowLeftRight className="w-3 h-3" /> : a.kind === 'retiro' ? <Banknote className="w-3 h-3" /> : a.route === 'tarjeta' ? <CreditCard className="w-3 h-3" /> : <Landmark className="w-3 h-3" />}
                    <span>{KIND_LABEL[a.kind]} · {SOURCE_LABEL[a.source]}{a.card_last4 ? ` ••${a.card_last4}` : ''} · {formatDate(a.alert_date)}</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-bold text-rose-300">
                    {a.currency === 'DOP' ? formatCurrency(a.amount) : `${a.currency} ${Number(a.amount).toFixed(2)}`}
                  </div>
                  <button onClick={() => handleIgnore(a)} disabled={busyId === a.id} className="text-[11px] text-slate-500 hover:text-slate-200 inline-flex items-center gap-0.5">
                    <X className="w-3 h-3" /> {a.status === 'registrado' ? 'Quitar' : 'Ignorar'}
                  </button>
                </div>
              </div>

              {a.kind === 'reverso' ? (
                <p className="text-[11px] text-slate-400">
                  No encontré el gasto original de este reverso. Si ya lo habías anotado a mano, bórralo del historial y luego ignora esta alerta.
                </p>
              ) : (
                <>
                  {a.status === 'registrado' && (
                    <p className="text-[11px] text-cyan-200/80">Ya está anotado en <b>Otros gastos</b>. ¿Qué fue?</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK.map((c) => (
                      <button key={c.id} onClick={() => handleConfirm(a, c.id)} disabled={busyId === a.id}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-200 transition">
                        {c.label}
                      </button>
                    ))}
                    <select
                      defaultValue=""
                      onChange={(e) => e.target.value && handleConfirm(a, e.target.value)}
                      disabled={busyId === a.id}
                      className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 border-none focus:outline-none cursor-pointer"
                    >
                      <option value="" disabled>Más…</option>
                      {MORE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    {busyId === a.id && <Loader2 className="w-4 h-4 animate-spin text-cyan-300 self-center" />}
                  </div>
                  {a.kind === 'consumo' && (
                    <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={remember[a.id] !== false}
                        onChange={(e) => setRemember((r) => ({ ...r, [a.id]: e.target.checked }))}
                        className="accent-emerald-500"
                      />
                      Recordar para todo lo de <b className="text-slate-300">{a.merchant_key}</b>
                    </label>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {connected && pending.length === 0 && (
        <p className="text-sm text-slate-400">Todo al día: tus alertas ya están anotadas.</p>
      )}

      {/* Últimas procesadas */}
      {recent.length > 0 && (
        <div className="pt-3 border-t border-slate-800/80">
          <div className="text-[11px] uppercase tracking-wide text-slate-500 mb-1.5">Últimas</div>
          <ul className="space-y-1">
            {recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-300 truncate">
                  {r.status === 'reversado' ? <Undo2 className="w-3 h-3 inline mr-1 text-amber-300" /> : r.status === 'ignorado' ? <X className="w-3 h-3 inline mr-1 text-slate-500" /> : <Check className="w-3 h-3 inline mr-1 text-emerald-300" />}
                  {r.merchant}
                  <span className="text-slate-500"> · {r.status === 'registrado' ? getCategoryLabel(r.category) : r.status}{r.route === 'tarjeta' && r.status === 'registrado' ? ' · tarjeta' : ''}</span>
                </span>
                <span className={`flex-shrink-0 font-semibold ${r.status === 'registrado' ? 'text-white' : 'text-slate-500 line-through'}`}>{formatCurrency(r.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Débito o crédito por tarjeta */}
      {cards.length > 0 && (
        <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
          <div className="text-[11px] uppercase tracking-wide text-slate-500">Tus tarjetas</div>
          {cards.map((c) => {
            const route = routes[c.last4] || 'cuenta'
            return (
              <div key={c.last4} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{SOURCE_LABEL[c.source]} ••{c.last4}</span>
                <div className="flex p-0.5 bg-slate-950/70 rounded-lg border border-slate-800 font-semibold">
                  <button onClick={() => handleRoute(c.last4, 'cuenta')} className={`px-2 py-1 rounded-md ${route === 'cuenta' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>Débito</button>
                  <button onClick={() => handleRoute(c.last4, 'tarjeta')} className={`px-2 py-1 rounded-md ${route === 'tarjeta' ? 'bg-amber-600/80 text-white' : 'text-slate-400'}`}>Crédito</button>
                </div>
              </div>
            )
          })}
          <p className="text-[10px] text-slate-500">Aplica a los próximos consumos de esa tarjeta.</p>
        </div>
      )}

      {connected && !newToken && (
        <button onClick={handleGenerateToken} className="text-[11px] text-slate-500 hover:text-slate-300 inline-flex items-center gap-1">
          <KeyRound className="w-3 h-3" /> Generar clave nueva
        </button>
      )}
    </section>
  )
}
