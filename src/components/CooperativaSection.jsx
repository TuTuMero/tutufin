import React, { useState } from 'react'
import { Plus, ArrowDownRight, ArrowUpRight, Building2, Loader2, PiggyBank, Trash2 } from 'lucide-react'
import { useCooperativa } from '../context/CooperativaContext'

// ── formatCurrency local helper — Peso Dominicano ────────────────────────────
function fmt(n) {
  const formatted = new Intl.NumberFormat('es-DO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n) || 0)
  return `$${formatted}`
}

// ── Pill badge ───────────────────────────────────────────────────────────────
function Pill({ label }) {
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30">
      {label}
    </span>
  )
}

// ── Quick amount modal ────────────────────────────────────────────────────────
function AmountModal({ title, accent, onConfirm, onClose }) {
  const [amount, setAmount] = useState('')
  const isValid = parseFloat(amount) > 0

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!isValid) return
    onConfirm(parseFloat(amount))
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
      {/* Dialog */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-sm rounded-3xl p-6 bg-slate-900 border border-slate-700/80 shadow-2xl space-y-4 animate-fadeIn"
      >
        <h3 className="text-base font-bold text-white">{title}</h3>
        <input
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Monto (GTQ)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          className="w-full px-4 py-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        />
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-slate-800/60 text-slate-300 hover:bg-slate-700 transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!isValid}
            className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition disabled:opacity-40 disabled:cursor-not-allowed ${accent}`}
          >
            Confirmar
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Create Account Modal ──────────────────────────────────────────────────────
function CreateAccountModal({ onConfirm, onClose }) {
  const [name, setName] = useState('')
  const [balance, setBalance] = useState('')
  const [loading, setLoading] = useState(false)

  const suggestions = ['Ahorro Ordinario', 'Acciones', 'Fondo de Emergencia', 'Ahorro Voluntario']

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    await onConfirm(name.trim(), parseFloat(balance) || 0)
    setLoading(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-sm rounded-3xl p-6 bg-slate-900 border border-slate-700/80 shadow-2xl space-y-4 animate-fadeIn"
      >
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="w-4 h-4 text-violet-400" />
          <h3 className="text-base font-bold text-white">Nueva Cuenta Cooperativa</h3>
        </div>

        {/* Quick suggestions */}
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setName(s)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800/80 text-slate-300 hover:bg-violet-500/20 hover:text-violet-300 border border-slate-700 hover:border-violet-500/40 transition"
            >
              {s}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Nombre de la cuenta"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full px-4 py-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Saldo inicial (GTQ) — opcional"
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        />

        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-slate-800/60 text-slate-300 hover:bg-slate-700 transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!name.trim() || loading}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Crear Cuenta'}
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function CooperativaSection() {
  const { accounts, addAccount, updateBalance, deleteAccount } = useCooperativa()

  const [showCreate, setShowCreate] = useState(false)
  const [depositModal, setDepositModal] = useState(null)   // accountId or null
  const [withdrawModal, setWithdrawModal] = useState(null) // accountId or null

  const handleDelete = (acc) => {
    if (window.confirm(`¿Estás seguro de que deseas eliminar la cuenta "${acc.name}"? Esta acción no se puede deshacer.`)) {
      deleteAccount(acc.id)
    }
  }

  const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0)

  return (
    <div className="space-y-6 animate-fadeIn">

      {/* ── Header Banner ──────────────────────────────────────── */}
      <div className="relative rounded-3xl p-6 glass-card border border-violet-500/30 bg-slate-900/80 shadow-2xl overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-violet-500/10 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/8 rounded-full blur-3xl pointer-events-none -ml-12 -mb-12" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-semibold mb-2">
              <Building2 className="w-3.5 h-3.5" />
              <span>Módulo Cooperativa — Aislado del Balance Quincenal</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Activos en Cooperativa
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
              Gestiona tus cuentas de ahorro y acciones de forma independiente. Los movimientos aquí <strong className="text-violet-300">no afectan</strong> tu balance quincenal.
            </p>
          </div>

          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 shadow-xl shadow-violet-950/60 transition hover:scale-105 active:scale-95 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Nueva Cuenta</span>
          </button>
        </div>

        {/* Global stat */}
        <div className="relative z-10 mt-6 pt-4 border-t border-slate-800/60 flex items-center gap-6">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Total Activos Cooperativa</span>
            <span className="text-2xl font-extrabold text-white">{fmt(totalBalance)}</span>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">Cuentas Activas</span>
            <span className="text-2xl font-extrabold text-violet-400">{accounts.length}</span>
          </div>
        </div>
      </div>

      {/* ── Accounts Grid ──────────────────────────────────────── */}
      {accounts.length === 0 ? (
        <div className="p-10 rounded-3xl glass-card border border-dashed border-slate-800 bg-slate-900/40 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400">
            <PiggyBank className="w-8 h-8" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-white mb-1">No tienes cuentas registradas</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Crea tu primera cuenta (ej. "Ahorro Ordinario" o "Acciones") y registra tu saldo actual.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-950/50 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Crear primera cuenta</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {accounts.map((acc) => {
            const bal = Number(acc.balance) || 0
            const isPositive = bal >= 0
            return (
              <div
                key={acc.id}
                className="relative rounded-3xl p-5 glass-card border border-violet-500/20 hover:border-violet-500/40 bg-slate-900/60 flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:shadow-violet-950/30 hover:-translate-y-0.5 group"
              >
                {/* Glow */}
                <div className="absolute top-0 right-0 w-28 h-28 bg-violet-500/10 rounded-full blur-2xl pointer-events-none -mr-6 -mt-6" />

                <div className="relative z-10">
                  {/* Card header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 flex-shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white leading-tight group-hover:text-violet-300 transition">
                          {acc.name}
                        </h4>
                        <Pill label="Cooperativa" />
                      </div>
                    </div>
                    {/* Delete button */}
                    <button
                      onClick={() => handleDelete(acc)}
                      title="Eliminar cuenta"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Balance display */}
                  <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 mb-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Saldo Actual</span>
                    <span className={`text-2xl font-extrabold tracking-tight ${isPositive ? 'text-white' : 'text-rose-400'}`}>
                      {fmt(bal)}
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="relative z-10 flex gap-2">
                  <button
                    onClick={() => setDepositModal(acc.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 hover:border-emerald-500/50 transition-all hover:scale-105 active:scale-95"
                  >
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    Depositar
                  </button>
                  <button
                    onClick={() => setWithdrawModal(acc.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-500/50 transition-all hover:scale-105 active:scale-95"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Retirar
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Modals ────────────────────────────────────────────── */}
      {showCreate && (
        <CreateAccountModal
          onConfirm={addAccount}
          onClose={() => setShowCreate(false)}
        />
      )}

      {depositModal && (
        <AmountModal
          title="Depositar en cuenta"
          accent="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500"
          onConfirm={(amt) => updateBalance(depositModal, amt)}
          onClose={() => setDepositModal(null)}
        />
      )}

      {withdrawModal && (
        <AmountModal
          title="Retirar de cuenta"
          accent="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500"
          onConfirm={(amt) => updateBalance(withdrawModal, -Math.abs(amt))}
          onClose={() => setWithdrawModal(null)}
        />
      )}
    </div>
  )
}
