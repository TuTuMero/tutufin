// Genera correos/TuTuFinCorreos.gs a partir del lector probado (src/lib/bankParser.js)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env', 'utf8').split(/\r?\n/)
    .filter((l) => /^\s*VITE_[A-Z_]+=/.test(l))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] })
)
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env')

const parser = readFileSync('src/lib/bankParser.js', 'utf8')
  .replace(/^export\s+/gm, '')
  
// Ocultar las funciones internas del menú 'Ejecutar' de Google (las que terminan en _ no aparecen)
const names = [...parser.matchAll(/^function\s+(\w+)/gm)].map((m) => m[1])
let hidden = parser
for (const n of names) hidden = hidden.replace(new RegExp('\\b' + n + '\\b', 'g'), n + '_')

const out = readFileSync('scripts/correos-template.gs', 'utf8')
  .replace('__SUPABASE_URL__', env.VITE_SUPABASE_URL)
  .replace('__SUPABASE_ANON_KEY__', env.VITE_SUPABASE_ANON_KEY)
  .replace('__PARSER__', hidden.trim())

mkdirSync('correos', { recursive: true })
writeFileSync('correos/TuTuFinCorreos.gs', out)
console.log('Listo: correos/TuTuFinCorreos.gs')
