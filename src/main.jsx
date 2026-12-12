import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { isSupabaseConfigured } from './lib/supabaseClient'
import './index.css'

// Sin .env no hay base de datos: se explica cómo configurarla en vez de mostrar una app rota
function SetupNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-slate-200">
      <div className="max-w-lg rounded-3xl glass-card p-8 space-y-4">
        <h1 className="text-2xl font-bold text-white">TuTuFin necesita una base de datos</h1>
        <p className="text-sm text-slate-300">
          Crea un archivo <code className="text-cyan-300">.env</code> en la raíz del proyecto (copia <code className="text-cyan-300">.env.example</code>)
          con la URL y la clave <b>anon</b> de tu proyecto de Supabase, y vuelve a ejecutar <code className="text-cyan-300">npm run dev</code>.
        </p>
        <p className="text-sm text-slate-400">Los pasos completos están en el README.</p>
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  isSupabaseConfigured ? (
    <AuthProvider>
      <App />
    </AuthProvider>
  ) : (
    <SetupNotice />
  ),
)
