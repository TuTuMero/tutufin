import React, { useState, useEffect } from 'react'
import {
  X,
  Sparkles,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Scale,
  Target,
  ArrowLeftRight,
  Layers,
  CreditCard,
  Building2,
  Wallet,
  Clock,
  Zap,
  ChevronRight,
  Palette,
  Coins,
  PieChart,
  Lock,
  Gauge,
  Bug,
  Repeat,
  Mail
} from 'lucide-react'

const CURRENT_CHANGELOG_VERSION = 'v3.2'
const STORAGE_KEY = 'tutufin_changelog_seen_version'

export function useChangelogStatus() {
  const [hasUnread, setHasUnread] = useState(false)

  useEffect(() => {
    try {
      const seenVersion = localStorage.getItem(STORAGE_KEY)
      if (seenVersion !== CURRENT_CHANGELOG_VERSION) {
        setHasUnread(true)
      }
    } catch (e) {
      // localStorage fallback
    }
  }, [])

  const markAsRead = () => {
    try {
      localStorage.setItem(STORAGE_KEY, CURRENT_CHANGELOG_VERSION)
      setHasUnread(false)
    } catch (e) {
      // ignore
    }
  }

  return { hasUnread, markAsRead }
}

export default function ChangelogModal({ isOpen, onClose }) {
  const { markAsRead } = useChangelogStatus()
  const [activeTab, setActiveTab] = useState('all')

  useEffect(() => {
    if (isOpen) {
      markAsRead()
    }
  }, [isOpen])

  if (!isOpen) return null

  const releases = [
    {
      version: 'v3.2',
      date: '9 de diciembre de 2026',
      badge: 'Automático',
      title: 'Tus gastos se anotan solos desde el correo',
      summary: 'Conecta tu Gmail y cada alerta de tu débito Qik o de Banreservas se convierte en un gasto en TuTuFin, sin escribir nada.',
      features: [
        {
          icon: Mail,
          color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
          title: 'Alertas del banco',
          description: 'Un script de Google en tu propio Gmail lee consumos, retiros, transferencias y reversos de Qik y Banreservas cada 5 minutos.'
        },
        {
          icon: Zap,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          title: 'Se anota todo, revisas después',
          description: 'Todo se anota solo. Lo que no reconozco entra en Otros gastos y, con un toque, le cambias la categoría: TuTuFin la recuerda para ese comercio.'
        },
        {
          icon: Repeat,
          color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
          title: 'Reversos y duplicados',
          description: 'Un reverso de Qik anula solo el gasto original, y un mismo correo nunca se anota dos veces.'
        }
      ]
    },
    {
      version: 'v3.1',
      date: '9 de diciembre de 2026',
      badge: 'Nuevo Panel',
      title: 'Mi Quincena: cuánto puedes gastar hoy',
      summary: 'Un panel nuevo para el día a día: tu saldo libre diario hasta el cierre de la quincena, el semáforo del gasto hormiga, tus fijos y tus suscripciones en un solo lugar.',
      features: [
        {
          icon: Gauge,
          color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
          title: 'Saldo libre diario',
          description: 'Tu saldo menos los fijos por pagar y el ahorro por apartar, dividido entre los días que quedan hasta el 14 o el fin de mes.'
        },
        {
          icon: Zap,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          title: 'Gasto rápido',
          description: 'Anota un gasto en dos toques: monto y categoría (hormiga, transporte, comida, en línea…), de la cuenta o con la tarjeta.'
        },
        {
          icon: Bug,
          color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
          title: 'Semáforo del gasto hormiga',
          description: 'Pones un tope por quincena para colmado y antojos, y ves en verde, amarillo o rojo cuánto llevas antes de que se coma tu ahorro.'
        },
        {
          icon: Repeat,
          color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
          title: 'Fijos, suscripciones y compras en línea',
          description: 'Carga universidad, aporte a la casa, Claude o Spotify (en RD$ o USD, de la cuenta o la tarjeta). Ves qué vence en la quincena, lo marcas pagado con un toque y sabes cuánto te cuestan al año.'
        }
      ]
    },
    {
      version: 'v3.0',
      date: '9 de diciembre de 2026',
      badge: 'Nueva Imagen + Auditoría',
      title: 'TuTuFin by TuTu Tec: nuevo diseño, cuentas exactas y cero datos perdidos',
      summary: 'Rediseño completo con la marca TuTu Tec y una auditoría a fondo: operaciones de dinero que ya no quedan a medias, seguridad reforzada y análisis que muestra en qué se te va el dinero, también con la tarjeta.',
      features: [
        {
          icon: Palette,
          color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
          title: 'Nueva imagen TuTu Tec',
          description: 'Tema azul marino con acentos azul y cian, tipografía Orbitron, logo de TuTu Tec y animaciones suaves (se apagan si tu equipo pide reducir movimiento).'
        },
        {
          icon: ShieldCheck,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          title: 'Operaciones atómicas y seguridad',
          description: 'Aportar a metas, aportes a cooperativa, pagar la tarjeta y borrar movimientos ligados se hacen en una sola operación: o se guarda todo o nada. Datos protegidos por usuario y registro de cuentas nuevas cerrado.'
        },
        {
          icon: PieChart,
          color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
          title: 'La tarjeta, por categoría',
          description: 'Estadísticas ahora cuenta cada consumo de tarjeta en su categoría real (comida, transporte…) en vez de un solo "Tarjetas y Deudas", sin contar el pago doble.'
        },
        {
          icon: ArrowLeftRight,
          color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
          title: 'Mover de quincena sin cambiar la fecha',
          description: 'Un movimiento puede contar en la otra quincena conservando su fecha real. Se marca como "movido".'
        },
        {
          icon: Coins,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          title: 'Tasa de cambio real en USD/EUR',
          description: 'Escribes la tasa del día de tu banco (recuerda la última) y se guarda el monto original, la moneda y la tasa usada.'
        },
        {
          icon: Lock,
          color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
          title: 'Correcciones importantes',
          description: 'Montos en RD$, fechas siempre en hora local de RD, deuda de tarjeta bien calculada con abonos parciales, sin tarjetas duplicadas y sin datos "fantasma" guardados solo en el navegador.'
        }
      ]
    },
    {
      version: 'v2.1',
      date: 'Octubre 2026',
      badge: 'Actualización Integral',
      title: 'Quincenas Precisas, Conciliación y Blindaje de Metas',
      summary: 'Optimizamos el motor de fechas quincenales, aseguramos la integridad de tus ahorros y agregamos herramientas para conciliar centavos con tu banco.',
      features: [
        {
          icon: Layers,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          title: 'Regla Estricta de Quincenas (1-14 y 15 en adelante)',
          description: 'La 1ª Quincena ahora abarca con exactitud del día 1 al 14. A partir del día 15, los movimientos y nóminas pertenecen automáticamente a la 2ª Quincena.'
        },
        {
          icon: Target,
          color: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
          title: 'Protección Total de Fondos en Metas',
          description: 'Al eliminar una meta de ahorro que acumulaba saldo, ese dinero ya no se "evapora"; se devuelve de inmediato a tu balance disponible general.'
        },
        {
          icon: Clock,
          color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
          title: 'Aportes a Metas Alineados a la Quincena Actual',
          description: 'Corrección de zona horaria y cálculo local: las transferencias a metas se asientan en la fecha y quincena activa sin saltar al periodo siguiente.'
        },
        {
          icon: Scale,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          title: 'Ajuste de Conciliación Bancaria y Descuadre Manual',
          description: 'Registra cobros fantasma, comisiones o diferencias de céntimos en una categoría especial sin distorsionar tus gastos cotidianos.'
        },
        {
          icon: ArrowLeftRight,
          color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
          title: 'Reasignación Rápida de Quincena por Días Feriados',
          description: 'Si un pago cayó en fin de semana o feriado y el banco lo procesó con desfase, puedes alternarlo entre quincenas con un solo clic desde la lista.'
        }
      ]
    },
    {
      version: 'v2.0',
      date: 'Septiembre 2026',
      badge: 'Expansión de Módulos',
      title: 'Tarjetas de Crédito y Cooperativas de Ahorro',
      summary: 'Integración completa para usuarios que manejan líneas de crédito y cuentas de aportaciones cooperativas.',
      features: [
        {
          icon: CreditCard,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          title: 'Gestión de Tarjetas de Crédito',
          description: 'Seguimiento de compras en cuotas, fechas de corte y pagos con impacto en el balance disponible.'
        },
        {
          icon: Building2,
          color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
          title: 'Aportaciones a Cooperativas',
          description: 'Crea subcuentas cooperativas y realiza transferencias que se descuentan del flujo quincenal.'
        }
      ]
    },
    {
      version: 'v1.5',
      date: 'Agosto 2026',
      badge: 'Cálculo Automático',
      title: 'Arrastre Inteligente de Saldo Acumulado',
      summary: 'El remanente positivo o déficit de la primera quincena fluye automáticamente como saldo inicial de la segunda.',
      features: [
        {
          icon: Wallet,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          title: 'Arrastre Entre Quincenas y Meses',
          description: 'Conoce con certeza tu disponibilidad real de dinero considerando el acumulado histórico sin tener que calcularlo a mano.'
        }
      ]
    }
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-2xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow de fondo */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        {/* Modal Header */}
        <div className="relative z-10 flex items-center justify-between p-5 sm:p-6 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 p-0.5 shadow-lg shadow-emerald-950/50">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-emerald-400">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Novedades de TuTuFin
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {CURRENT_CHANGELOG_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Muro de mejoras implementadas para tu control financiero quincenal
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Changelog List */}
        <div className="relative z-10 flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {releases.map((rel, relIdx) => (
            <div
              key={rel.version}
              className={`space-y-4 ${relIdx > 0 ? 'pt-6 border-t border-slate-800/80' : ''}`}
            >
              {/* Release Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-extrabold px-2.5 py-1 rounded-xl bg-slate-800 text-white border border-slate-700">
                    {rel.version}
                  </span>
                  <span className="text-xs font-bold text-emerald-400">
                    {rel.badge}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{rel.date}</span>
                </div>
              </div>

              <div>
                <h4 className="text-base sm:text-lg font-bold text-white">
                  {rel.title}
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  {rel.summary}
                </p>
              </div>

              {/* Feature Cards Grid */}
              <div className="grid grid-cols-1 gap-2.5">
                {rel.features.map((feat, fIdx) => {
                  const Icon = feat.icon
                  return (
                    <div
                      key={fIdx}
                      className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition flex items-start gap-3 group"
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border ${feat.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h5 className="text-xs sm:text-sm font-bold text-slate-200 group-hover:text-emerald-300 transition">
                          {feat.title}
                        </h5>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {feat.description}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Modal Footer */}
        <div className="relative z-10 p-4 sm:p-5 border-t border-slate-800/80 bg-slate-950/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Actualizaciones continuas para ti y tus finanzas</span>
          </div>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-emerald-600 hover:bg-emerald-500 transition shadow-lg shadow-emerald-950/50"
          >
            ¡Entendido, gracias!
          </button>
        </div>
      </div>
    </div>
  )
}
