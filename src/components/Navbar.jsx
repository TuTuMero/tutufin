import React, { useState, useEffect } from 'react'
import { useChangelogStatus } from './ChangelogModal'
import {
  LogOut,
  User,
  ShieldCheck,
  Plus,
  Sparkles,
  Target,
  Layers,
  Gauge,
  Building2,
  BarChart3,
  CreditCard,
  Menu,
  X,
  ChevronRight
} from 'lucide-react'

export default function Navbar({ 
  user, 
  activeTab = 'quincenas',
  setActiveTab,
  goalsCount = 0,
  onOpenAuth, 
  onOpenProfile, 
  onOpenNewTransaction,
  onOpenChangelog,
  onLogout 
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { hasUnread } = useChangelogStatus()

  // Bloquear el scroll del fondo cuando el menú lateral móvil esté abierto
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [mobileMenuOpen])

  // Cerrar el drawer al presionar la tecla Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleTabClick = (tab) => {
    if (setActiveTab) {
      setActiveTab(tab)
    }
    setMobileMenuOpen(false)
  }

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 glass-panel backdrop-blur-xl bg-slate-950/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            
            {/* Logo & Brand Identity */}
            <div className="flex items-center gap-3">
              <div
                className="relative group cursor-pointer"
                onClick={() => handleTabClick('quincenas')}
              >
                <img
                  src="/tututec-mark.svg"
                  alt="TuTu Tec"
                  className="tutu-logo relative h-9 w-9 sm:h-10 sm:w-10"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    onClick={() => handleTabClick('quincenas')}
                    className="font-display text-lg sm:text-xl font-bold tracking-wide text-white cursor-pointer"
                  >
                    TuTu<span className="tutu-gradient-text">Fin</span>
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium hidden sm:block tracking-wide">
                  by <span className="text-slate-300 font-semibold">TuTu Tec</span> · Finanzas quincenales
                </p>
              </div>
            </div>

            {/* Desktop Center Navigation Tabs (Visible únicamente en pantallas grandes lg+) */}
            {user && (
              <nav className="hidden lg:flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-xs font-semibold">
                {/* Mi Quincena */}
                <button
                  type="button"
                  onClick={() => handleTabClick('mi-quincena')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'mi-quincena'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span>Mi Quincena</span>
                </button>

                {/* Quincenas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('quincenas')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'quincenas'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Quincenas</span>
                </button>

                {/* Metas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('goals')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'goals'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>Metas</span>
                  {goalsCount > 0 && (
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      activeTab === 'goals' ? 'bg-white text-emerald-700' : 'bg-emerald-500/20 text-emerald-400'
                    }`}>
                      {goalsCount}
                    </span>
                  )}
                </button>

                {/* Estadísticas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('analytics')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'analytics'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Estadísticas</span>
                </button>

                {/* Cooperativa */}
                <button
                  type="button"
                  onClick={() => handleTabClick('cooperativa')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'cooperativa'
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Cooperativa</span>
                </button>

                {/* Tarjeta de Crédito */}
                <button
                  type="button"
                  onClick={() => handleTabClick('credit-card')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap transition-all duration-200 ${
                    activeTab === 'credit-card'
                      ? 'bg-amber-600 text-white shadow-md shadow-amber-950/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Tarjeta</span>
                </button>
              </nav>
            )}

            {/* Right Action Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Novedades Button (Visible en Desktop lg+) */}
              <button
                type="button"
                onClick={onOpenChangelog}
                title="Muro de Novedades y Mejoras de TuTuFin"
                className="hidden lg:flex relative items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 hover:border-emerald-500/50 shadow-sm transition group"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 group-hover:rotate-12 transition-transform duration-300" />
                <span>Novedades</span>
                {hasUnread && (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border border-slate-950"></span>
                  </span>
                )}
              </button>

              {user ? (
                <>
                  {/* New Transaction Button (Compacto y accesible) */}
                  <button
                    onClick={() => onOpenNewTransaction()}
                    className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-lg shadow-emerald-900/30 hover:shadow-emerald-700/40 active:scale-95 transition-all duration-200"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span className="hidden sm:inline">Nuevo Registro</span>
                    <span className="sm:hidden font-bold">Nuevo</span>
                  </button>

                  {/* Profile Button (Desktop lg+) */}
                  <button
                    onClick={onOpenProfile}
                    title="Mi Perfil y Cambiar Contraseña"
                    className="hidden lg:flex items-center gap-2 p-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 hover:border-slate-600 text-slate-200 transition-all duration-200 group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20 transition">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-semibold text-slate-200 max-w-[130px] truncate">
                        {user.email?.replace('@tutufin.local', '')}
                      </div>
                      <div className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        <span>Autenticado</span>
                      </div>
                    </div>
                  </button>

                  {/* Logout Button (Desktop lg+) */}
                  <button
                    onClick={onLogout}
                    title="Cerrar Sesión"
                    className="hidden lg:flex p-2 px-3 py-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-200"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>

                  {/* Mobile Hamburger Button (Visible en pantallas < lg) */}
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(prev => !prev)}
                    className="lg:hidden p-2.5 rounded-xl text-slate-300 hover:text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 active:scale-95 transition flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-500/40 relative"
                    aria-label={mobileMenuOpen ? "Cerrar menú lateral" : "Abrir menú de navegación"}
                  >
                    {mobileMenuOpen ? (
                      <X className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <>
                        <Menu className="w-5 h-5 text-slate-200" />
                        {hasUnread && (
                          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border border-slate-950"></span>
                          </span>
                        )}
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenAuth('login')}
                    className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-md shadow-emerald-900/30 transition-all duration-200"
                  >
                    <User className="w-4 h-4" />
                    <span className="hidden xs:inline">Ingresar / Registro</span>
                    <span className="xs:hidden">Entrar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(prev => !prev)}
                    className="lg:hidden p-2.5 rounded-xl text-slate-300 hover:text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 active:scale-95 transition flex items-center justify-center"
                    aria-label="Abrir menú"
                  >
                    {mobileMenuOpen ? <X className="w-5 h-5 text-emerald-400" /> : <Menu className="w-5 h-5 text-slate-200" />}
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </header>

      {/* ── Mobile Sidebar Drawer (Slide-Over Panel Deslizante) ─────────── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden animate-fadeIn">
          {/* Backdrop con desenfoque de fondo */}
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Contenedor del Drawer deslizante desde la derecha */}
          <aside className="fixed inset-y-0 right-0 w-[300px] sm:w-[340px] max-w-[85vw] bg-slate-950/95 backdrop-blur-2xl border-l border-slate-800/90 shadow-2xl z-50 flex flex-col justify-between p-5 overflow-y-auto animate-slide-in-right">
            
            {/* Cabecera y Navegación Principal */}
            <div className="space-y-5">
              {/* Encabezado del Drawer con Botón de Cerrar */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/tututec-mark.svg"
                    alt="TuTu Tec"
                    className="tutu-logo w-9 h-9"
                  />
                  <div>
                    <span className="font-display font-bold text-base text-white tracking-wide block">TuTu<span className="tutu-gradient-text">Fin</span></span>
                    <span className="text-[10px] text-slate-400 block font-medium">by TuTu Tec</span>
                  </div>
                </div>

                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition active:scale-95"
                  aria-label="Cerrar menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tarjeta de Usuario Activo en el Drawer */}
              {user ? (
                <div 
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onOpenProfile()
                  }}
                  className="p-3.5 rounded-2xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800 flex items-center gap-3 cursor-pointer transition group"
                  title="Ver Mi Perfil"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">
                      {user.email?.replace('@tutufin.local', '')}
                    </div>
                    <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Sesión Activa • Perfil</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition" />
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <p className="text-xs text-slate-300">Inicia sesión para gestionar tus quincenas y metas.</p>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false)
                      onOpenAuth('login')
                    }}
                    className="w-full py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition"
                  >
                    Ingresar
                  </button>
                </div>
              )}

              {/* Botón de Acción Rápida: Nuevo Registro */}
              {user && (
                <div>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false)
                      onOpenNewTransaction()
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-xs text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-xl shadow-emerald-950/60 active:scale-95 transition"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>+ Nuevo Registro Quincenal</span>
                  </button>
                </div>
              )}

              {/* Lista de Secciones Principales */}
              <nav className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">
                  Secciones de TuTuFin
                </div>

                {/* Mi Quincena */}
                <button
                  type="button"
                  onClick={() => handleTabClick('mi-quincena')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'mi-quincena'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Gauge className="w-4 h-4" />
                    <span>Mi Quincena</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    activeTab === 'mi-quincena' ? 'bg-white/20 text-white' : 'text-slate-400'
                  }`}>
                    Saldo diario
                  </span>
                </button>

                {/* Quincenas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('quincenas')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'quincenas'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Layers className="w-4 h-4" />
                    <span>Quincenas</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    activeTab === 'quincenas' ? 'bg-white/20 text-white' : 'text-slate-400'
                  }`}>
                    Presupuesto
                  </span>
                </button>

                {/* Metas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('goals')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'goals'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Target className="w-4 h-4" />
                    <span>Metas</span>
                  </div>
                  {goalsCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {goalsCount} activas
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-normal">Ahorro</span>
                  )}
                </button>

                {/* Estadísticas */}
                <button
                  type="button"
                  onClick={() => handleTabClick('analytics')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'analytics'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-4 h-4" />
                    <span>Estadísticas</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    activeTab === 'analytics' ? 'bg-white/20 text-white' : 'text-slate-400'
                  }`}>
                    Gráficas
                  </span>
                </button>

                {/* Cooperativa */}
                <button
                  type="button"
                  onClick={() => handleTabClick('cooperativa')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'cooperativa'
                      ? 'bg-violet-600 text-white shadow-lg shadow-violet-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Building2 className="w-4 h-4 text-violet-400" />
                    <span>Cooperativa</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                    Aportes
                  </span>
                </button>

                {/* Tarjeta de Crédito */}
                <button
                  type="button"
                  onClick={() => handleTabClick('credit-card')}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 ${
                    activeTab === 'credit-card'
                      ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/50'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-amber-400" />
                    <span>Tarjeta</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    RD$10k
                  </span>
                </button>
              </nav>
            </div>

            {/* Opciones Inferiores: Novedades, Perfil y Cerrar Sesión */}
            <div className="pt-6 border-t border-slate-800/80 space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5">
                Cuenta y Soporte
              </div>

              {/* Novedades */}
              <button
                onClick={() => {
                  setMobileMenuOpen(false)
                  onOpenChangelog && onOpenChangelog()
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition group"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-emerald-400 group-hover:rotate-12 transition-transform duration-300" />
                  <span>Novedades</span>
                </div>
                {hasUnread ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-slate-950 shadow-sm animate-pulse">
                    Nuevo
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 font-medium">
                    Mejoras
                  </span>
                )}
              </button>

              {/* Perfil */}
              {user && (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onOpenProfile()
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-900/80 transition"
                >
                  <User className="w-4 h-4 text-emerald-400" />
                  <span>Perfil</span>
                </button>
              )}

              {/* Cerrar Sesión */}
              {user && (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onLogout()
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </button>
              )}
            </div>

          </aside>
        </div>
      )}
    </>
  )
}

