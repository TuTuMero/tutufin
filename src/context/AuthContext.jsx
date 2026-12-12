import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)

const STORAGE_KEY = 'tutufin_user'

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}

export const formatUsernameToEmail = (raw) => {
  if (!raw) return ''
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '')
  return `${clean}@tutufin.local`
}

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  // ── On mount: restore session from localStorage (no Supabase listener) ──
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (parsed && parsed.id) {
          setUser(parsed)
        } else {
          localStorage.removeItem(STORAGE_KEY)
        }
      }
    } catch (e) {
      console.error('[Auth] Error leyendo localStorage:', e)
      localStorage.removeItem(STORAGE_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (username, password) => {
    const emailToUse = formatUsernameToEmail(username)

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password,
    })

    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('Usuario o contraseña incorrectos. Verifica tus datos o regístrate.')
      }
      throw error
    }

    if (!data?.user) {
      throw new Error('No se pudo obtener el usuario. Intenta de nuevo.')
    }

    // Persist manually — this is the ONLY source of truth
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user))
    setUser(data.user)

    return data
  }, [])

  // ── Register ──────────────────────────────────────────────────────────────
  const register = useCallback(async (username, password) => {
    const cleanUser  = username.trim()
    const emailToUse = formatUsernameToEmail(cleanUser)

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: emailToUse,
      password,
      options: {
        data: { username: cleanUser, display_name: cleanUser, app_name: 'TuTuFin' }
      }
    })

    if (signUpError) {
      if (
        signUpError.message.includes('User already registered') ||
        signUpError.message.includes('already exists')
      ) {
        throw new Error('Este usuario ya está registrado. Por favor elige otro o inicia sesión.')
      }
      throw signUpError
    }

    // Auto-login after registration
    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password,
    })

    if (loginError) throw loginError

    if (!loginData?.user) {
      throw new Error('Registro exitoso, pero no se pudo iniciar sesión automáticamente.')
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(loginData.user))
    setUser(loginData.user)

    return loginData
  }, [])

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try { await supabase.auth.signOut() } catch (e) { /* ignore network errors */ }
    localStorage.removeItem(STORAGE_KEY)
    setUser(null)
  }, [])

  // ── Update password ───────────────────────────────────────────────────────
  const updatePassword = useCallback(async (newPassword) => {
    const { data, error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
    return data
  }, [])

  const value = useMemo(() => ({
    user,
    session: user ? { user } : null,   // compat shim for any code reading session
    loading,
    login,
    register,
    logout,
    updatePassword,
  }), [user, loading, login, register, logout, updatePassword])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
