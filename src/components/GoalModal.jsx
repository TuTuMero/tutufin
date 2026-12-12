import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { X, Target, DollarSign, Calendar, Palette, Loader2, AlertCircle, Check } from 'lucide-react'

export default function GoalModal({
  isOpen,
  onClose,
  goalToEdit = null,
  onSuccess
}) {
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [deadline, setDeadline] = useState('')
  const [color, setColor] = useState('emerald')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  useEffect(() => {
    if (goalToEdit) {
      setName(goalToEdit.name || '')
      setTargetAmount(goalToEdit.target_amount ? String(goalToEdit.target_amount) : '')
      setDeadline(goalToEdit.deadline || '')
      setColor(goalToEdit.color || 'emerald')
    } else {
      setName('')
      setTargetAmount('')
      setDeadline('')
      setColor('emerald')
    }
    setErrorMessage(null)
  }, [isOpen, goalToEdit])

  if (!isOpen) return null

  const colorOptions = [
    { id: 'emerald', label: 'Esmeralda', bg: 'bg-emerald-500' },
    { id: 'teal', label: 'Turquesa', bg: 'bg-teal-500' },
    { id: 'cyan', label: 'Cian', bg: 'bg-cyan-500' },
    { id: 'indigo', label: 'Índigo', bg: 'bg-indigo-500' },
    { id: 'purple', label: 'Púrpura', bg: 'bg-purple-500' },
    { id: 'amber', label: 'Ámbar', bg: 'bg-amber-500' },
    { id: 'rose', label: 'Rosa', bg: 'bg-rose-500' },
  ]

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage(null)

    const cleanName = name.trim()
    if (!cleanName) {
      setErrorMessage('Por favor introduce un nombre para la meta.')
      return
    }

    const numTarget = parseFloat(targetAmount)
    if (isNaN(numTarget) || numTarget <= 0) {
      setErrorMessage('Por favor introduce una cantidad objetivo válida mayor a 0.')
      return
    }

    if (!user) {
      setErrorMessage('Debes iniciar sesión para guardar metas.')
      return
    }

    setLoading(true)

    try {
      if (goalToEdit) {
        const { error } = await supabase
          .from('goals')
          .update({
            name: cleanName,
            target_amount: numTarget,
            deadline: deadline || null,
            color,
            updated_at: new Date().toISOString()
          })
          .eq('id', goalToEdit.id)
          .eq('user_id', user.id)

        if (error) throw error
      } else {
        const { error } = await supabase
          .from('goals')
          .insert([
            {
              user_id: user.id,
              name: cleanName,
              target_amount: numTarget,
              current_amount: 0,
              deadline: deadline || null,
              color
            }
          ])

        if (error) throw error
      }

      onSuccess && onSuccess()
      onClose()
    } catch (err) {
      console.error('Error al guardar meta:', err.message || err)
      if (err.message?.includes('relation "public.goals" does not exist') || err.code === '42P01') {
        setErrorMessage('La tabla "goals" no existe en Supabase. Ejecuta el script SQL actualizado en tu dashboard de Supabase.')
      } else {
        setErrorMessage(err.message || 'Error al guardar la meta.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">
                {goalToEdit ? 'Editar Meta de Ahorro' : 'Nueva Meta de Ahorro'}
              </h3>
              <p className="text-xs text-slate-400">Define tu objetivo financiero</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Nombre de la Meta
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Comprar Moto, Fondo de Emergencia, Vacaciones"
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
            />
          </div>

          {/* Target Amount */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Cantidad Objetivo ($)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-lg font-bold text-slate-400">$</span>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-lg font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition"
              />
            </div>
          </div>

          {/* Deadline */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Fecha Límite Estimada (Opcional)</span>
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/70 border border-slate-700/80 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition cursor-pointer"
            />
          </div>

          {/* Color theme */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-slate-400" />
              <span>Color de Identificación</span>
            </label>
            <div className="flex items-center gap-2 pt-1">
              {colorOptions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  title={c.label}
                  className={`w-7 h-7 rounded-full ${c.bg} transition-all duration-200 flex items-center justify-center ${
                    color === c.id ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {color === c.id && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                </button>
              ))}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:bg-slate-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-lg shadow-emerald-950/50 transition-all duration-200 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{goalToEdit ? 'Actualizar Meta' : 'Crear Meta'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
