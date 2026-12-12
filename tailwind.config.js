import colors from 'tailwindcss/colors'

/**
 * TEMA "TuTu Tec" — azul marino intermedio (ni blanco ni negro) con acentos
 * azul #2563EB y cian #38BDF8 de la marca TuTu Tec.
 *
 * Los componentes usan clases slate / emerald / teal escritas para un tema oscuro.
 * En lugar de reescribir miles de clases, se re-mapea la paleta:
 *   - slate  -> escala azul marino de TuTu Tec (950 = fondo, 900 = tarjetas,
 *               800/700 = bordes, 400/300 = texto secundario).
 *   - emerald (color principal de la app) -> azul/cian de la marca.
 *   - teal    -> cian (los degradados emerald→teal quedan azul→cian).
 * Los gastos siguen en rose (rojo) y los avisos en amber.
 */

const tutuBlue = {
  50: '#eff8ff',
  100: '#dbeefe',
  200: '#bae4fd',
  300: '#7dd3fc',
  400: '#38bdf8',   // cian TuTu Tec
  500: '#3b8cf6',
  600: '#2563eb',   // azul TuTu Tec
  700: '#1d4ed8',
  800: '#1e40af',
  900: '#1e3a8a',
  950: '#0b1a44',
}

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#f8fafc',
          100: '#eef2f9',
          200: '#dde4f0',
          300: '#c3cde0',
          400: '#9aa8c4',
          500: '#71809f',
          600: '#4d5b7d',
          700: '#36436a',
          800: '#2a3659',
          900: '#1d2742',
          950: '#151d33',
        },
        emerald: tutuBlue,
        teal: colors.cyan,
        brand: tutuBlue,
        tutu: {
          ink: '#060B14',
          navy: '#0F172A',
          blue: '#2563EB',
          cyan: '#38BDF8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Orbitron', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        'glow': '0 0 30px -8px rgba(56, 189, 248, 0.45)',
        'glow-indigo': '0 0 30px -8px rgba(37, 99, 235, 0.45)',
      }
    },
  },
  plugins: [],
}
