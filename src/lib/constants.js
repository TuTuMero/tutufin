export const EXPENSE_CATEGORIES = [
  { id: 'vivienda', label: 'Vivienda y Alquiler', icon: 'Home', color: 'from-amber-500 to-orange-600' },
  { id: 'alimentacion', label: 'Alimentación y Supermercado', icon: 'ShoppingCart', color: 'from-emerald-500 to-teal-600' },
  { id: 'servicios', label: 'Servicios (Luz, Agua, Internet)', icon: 'Zap', color: 'from-blue-500 to-cyan-600' },
  { id: 'transporte', label: 'Transporte y Gasolina', icon: 'Car', color: 'from-indigo-500 to-violet-600' },
  { id: 'salud', label: 'Salud y Farmacia', icon: 'HeartPulse', color: 'from-rose-500 to-pink-600' },
  { id: 'deudas', label: 'Tarjetas y Deudas', icon: 'CreditCard', color: 'from-red-500 to-rose-700' },
  { id: 'educacion', label: 'Educación y Cursos', icon: 'GraduationCap', color: 'from-purple-500 to-fuchsia-600' },
  { id: 'ocio', label: 'Entretenimiento y Ocio', icon: 'Film', color: 'from-pink-500 to-rose-500' },
  { id: 'coop_transfer', label: 'Aporte / Transferencia a Cooperativa', icon: 'Building2', color: 'from-violet-500 to-purple-600' },
  { id: 'ahorro', label: 'Ahorro e Inversión', icon: 'PiggyBank', color: 'from-teal-500 to-emerald-600' },
  { id: 'ajuste_saldo', label: 'Ajuste de Saldo / Conciliación', icon: 'Scale', color: 'from-amber-600 to-yellow-600' },
  { id: 'hormiga', label: 'Gasto Hormiga (colmado, antojos)', icon: 'Bug', color: 'from-orange-500 to-amber-600' },
  { id: 'suscripciones', label: 'Suscripciones (Claude, Spotify…)', icon: 'Repeat', color: 'from-sky-500 to-blue-600' },
  { id: 'compras_online', label: 'Compras en Línea', icon: 'ShoppingBag', color: 'from-fuchsia-500 to-pink-600' },
  { id: 'otros_gastos', label: 'Otros Gastos', icon: 'MoreHorizontal', color: 'from-slate-500 to-gray-600' }
];

export const INCOME_CATEGORIES = [
  { id: 'salario', label: 'Salario / Nómina Quincenal', icon: 'Briefcase', color: 'from-emerald-500 to-green-600' },
  { id: 'bonos', label: 'Bonos y Comisiones', icon: 'Award', color: 'from-amber-500 to-yellow-600' },
  { id: 'freelance', label: 'Honorarios / Freelance', icon: 'Laptop', color: 'from-cyan-500 to-blue-600' },
  { id: 'inversiones', label: 'Rendimientos / Dividendos', icon: 'TrendingUp', color: 'from-indigo-500 to-purple-600' },
  { id: 'ventas', label: 'Ventas de productos', icon: 'Store', color: 'from-violet-500 to-fuchsia-600' },
  { id: 'ajuste_saldo', label: 'Ajuste de Saldo / Conciliación', icon: 'Scale', color: 'from-amber-600 to-yellow-600' },
  { id: 'otros_ingresos', label: 'Otros Ingresos', icon: 'PlusCircle', color: 'from-teal-500 to-emerald-600' }
];

// En la BD se guarda el id (ej. 'transporte'); el texto visible sale de aquí.
// Así renombrar una categoría no parte la analítica en dos.
export const CATEGORY_IDS = {
  COOP: 'coop_transfer',
  ADJUSTMENT: 'ajuste_saldo',
  SAVINGS: 'ahorro',
  DEBT: 'deudas',
  OTHER_EXPENSE: 'otros_gastos',
  OTHER_INCOME: 'otros_ingresos',
  HORMIGA: 'hormiga',
  SUBSCRIPTIONS: 'suscripciones',
  ONLINE: 'compras_online',
  TRANSPORT: 'transporte',
  FOOD: 'alimentacion'
}

// Movimientos que no son "gasto" sino mover dinero (ahorro, cooperativa, pago de tarjeta, ajustes)
export const TRANSFER_CATEGORIES = ['ahorro', 'coop_transfer', 'deudas', 'ajuste_saldo']

const CATEGORY_BY_ID = Object.fromEntries(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map(c => [c.id, c])
)

export function getCategoryLabel(id) {
  return CATEGORY_BY_ID[id]?.label || id || 'Otros Gastos'
}

// Tasas por defecto (editables en el formulario de cada movimiento)
export const DEFAULT_EXCHANGE_RATES = { DOP: 1, USD: 60, EUR: 65 }
export const RATE_STORAGE_KEY = 'tutufin_last_rates'

// Última tasa que escribiste para esa moneda (o la de por defecto)
export function getLastExchangeRate(currency) {
  if (!currency || currency === 'DOP') return 1
  try {
    const saved = JSON.parse(localStorage.getItem(RATE_STORAGE_KEY) || '{}')
    return Number(saved[currency]) || DEFAULT_EXCHANGE_RATES[currency] || 1
  } catch {
    return DEFAULT_EXCHANGE_RATES[currency] || 1
  }
}

export const MONTHS = [
  { value: '01', label: 'Enero' },
  { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' },
  { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' }
];

/**
 * Fecha local en formato YYYY-MM-DD. Nunca usar toISOString() para fechas de
 * movimientos: en RD (UTC-4) después de las 8 pm devuelve el día siguiente.
 */
export function getLocalDateString(d = new Date()) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns 1 if date is 1-14, 2 if date is 15-31
 * 1ª Quincena: Días 1 al 14
 * 2ª Quincena: Días 15 en adelante (30 o 31)
 */
export function getFortnightFromDate(dateStr) {
  if (!dateStr) return 1;
  const parts = dateStr.split('-');
  const day = parseInt(parts[2], 10);
  return day <= 14 ? 1 : 2;
}

/**
 * Quincena en la que cuenta un movimiento: la elegida a mano (fortnight_override)
 * o, si no hay, la que corresponde a su fecha real.
 */
export function getEffectiveFortnight(tx) {
  if (tx?.fortnight_override === 1 || tx?.fortnight_override === 2) return tx.fortnight_override
  return getFortnightFromDate(tx?.date)
}

/**
 * Formato de moneda (por defecto RD$)
 */
export function formatCurrency(amount, currency = 'DOP') {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('es-DO', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

/**
 * Format date nicely (e.g. 15 Oct, 2026)
 */
export function formatDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const monthIdx = parseInt(month, 10) - 1;
  return `${parseInt(day, 10)} ${months[monthIdx] || ''} ${year}`;
}
