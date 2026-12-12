import { createClient } from '@supabase/supabase-js'

// La conexión sale SOLO del archivo .env (ver .env.example). Nunca se escribe en el código.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
if (!isSupabaseConfigured) {
  console.error('TuTuFin: falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el archivo .env (copia .env.example).')
}

// Si la sesión venció (PC suspendida, pestaña abierta días), renovarla y repetir la consulta una vez.
// Solo para la base de datos (/rest/v1/); las llamadas de login no pasan por aquí.
async function fetchWithSessionRefresh(input, init) {
  const res = await fetch(input, init)
  const url = typeof input === 'string' ? input : input.url
  if (res.status !== 401 || !url.includes('/rest/v1/')) return res
  const body = await res.clone().text()
  if (!/JWT expired|PGRST301|PGRST303/i.test(body)) return res

  const { data, error } = await supabase.auth.refreshSession()
  if (error || !data?.session) {
    // No se pudo renovar: cerrar sesión para mostrar la pantalla de entrada
    await supabase.auth.signOut()
    return res
  }
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${data.session.access_token}`)
  return fetch(input, { ...init, headers })
}

// Sin .env se crea un cliente de relleno para que la app muestre el aviso en vez de romperse
export const supabase = createClient(supabaseUrl || 'http://localhost:54321', supabaseAnonKey || 'sin-configurar', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  global: { fetch: fetchWithSessionRefresh },
})
