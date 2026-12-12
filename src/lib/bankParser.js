// Lector de alertas bancarias (Qik y Banreservas).
// Este archivo se usa en dos lugares:
//   1. En las pruebas (npm test).
//   2. Dentro del script de Google que corre en tu Gmail (npm run correos lo copia ahí).
// Por eso no importa nada: solo funciones de JavaScript puro.

const BANK_STOPWORDS = ['THE', 'LOS', 'LAS', 'DEL', 'WWW', 'COM', 'PENDING', 'RIDES', 'SUB', 'INC', 'LLC', 'SRL']

// Comercios que ya sabemos categorizar sin preguntarte
const BANK_KNOWN_CATEGORIES = [
  [/UBER\s*EATS|EATS\.UBER/, 'alimentacion'],
  [/PEDIDOS\s*YA|PEDIDOSYA/, 'alimentacion'],
  [/UBER/, 'transporte'],
  [/ANTHROPIC|CLAUDE/, 'suscripciones'],
  [/SPOTIFY/, 'suscripciones'],
  [/NETFLIX/, 'suscripciones']
]

function bankParseAmount(text) {
  const n = parseFloat(String(text).replace(/,/g, ''))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
}

function bankCurrency(token) {
  const t = String(token || '').toUpperCase()
  if (t.includes('US') || t === 'USD') return 'USD'
  if (t.includes('EUR') || t === '€') return 'EUR'
  return 'DOP'
}

function bankClean(text) {
  // NFC: algunos correos traen la tilde como carácter aparte (e + ´); \u00a0 = espacio duro
  return String(text || '').normalize('NFC').replace(/[\s\u00a0]+/g, ' ').trim()
}

/** Primer grupo de palabras en MAYÚSCULAS después del monto: así escriben los bancos el comercio (UBR* PENDING.UBER.COM). */
function upperRun(rest) {
  const tokens = rest.slice(0, 240).split(' ')
  const isUpper = (w) => /^[A-Z0-9ÑÁÉÍÓÚ*.&'\/#()\-]+$/.test(w) && /[A-ZÑ]{2,}/.test(w) && !/^(RD\$?|DOP|USD|US\$|QIK)$/.test(w)
  const start = tokens.findIndex(isUpper)
  if (start < 0) return ''
  const run = []
  for (let i = start; i < tokens.length && run.length < 6 && isUpper(tokens[i]); i++) run.push(tokens[i])
  return run.join(' ')
}

/**
 * Qik: busca el primer monto del correo (RD$ 129.15, RD $129.15, DOP 129.15…) y el comercio
 * que viene después ("… en UBR* PENDING.UBER.COM con tu …") o en un campo "Comercio:".
 */
function qikFields(text) {
  const money = /(RD\s*\$|US\s*\$|USD|DOP)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(text)
  if (!money) return null
  const amount = bankParseAmount(money[2])
  if (!amount) return null
  const rest = text.slice(money.index + money[0].length)
  const after = rest.match(/^\s*(?:en el comercio|en)\s*:?\s+(.+?)(?:\s+con tu\b|\s+el d[ií]a\b|\s+(?:Fecha|Hora|Ciudad|Tarjeta|Monto)\b|\.\s|$)/i)
  const field = text.match(/Comercio\s*:?\s*(.+?)(?:\s+(?:Fecha|Hora|Monto|Tarjeta|Estado|Ciudad)\b|\.\s|$)/i)
  const merchant = (after ? after[1] : field ? field[1] : upperRun(rest)).slice(0, 60)
  return { amount, currency: bankCurrency(money[1]), merchant: merchant || '', unknownMerchant: !merchant }
}

/** Clave corta del comercio para recordar su categoría: "DLO*UBER*RIDES" → "UBER", "KFC JARDINES" → "KFC". */
export function merchantKey(merchant) {
  const up = bankClean(merchant).toUpperCase()
  if (!up) return 'DESCONOCIDO'
  if (/UBER\s*EATS|EATS\.UBER/.test(up)) return 'UBER EATS'
  if (/UBER/.test(up)) return 'UBER'
  if (up === 'TRANSFERENCIA') return 'TRANSFERENCIA'
  // Quitar prefijos de procesadores de pago: DLO*, UBR*, PAYPAL *, SQ *, PP*
  const withoutPrefix = up.replace(/^(DLO|UBR|PAYPAL|SQ|PP|MP)\s*[*(]\s*/, '').replace(/^PAYPAL\s+/, '')
  const words = withoutPrefix
    .replace(/[^A-ZÁÉÍÓÚÑ0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !BANK_STOPWORDS.includes(w))
  return words[0] || 'DESCONOCIDO'
}

export function suggestCategory(merchant) {
  const up = bankClean(merchant).toUpperCase()
  for (const [re, category] of BANK_KNOWN_CATEGORIES) {
    if (re.test(up)) return category
  }
  return null
}

function bankLast4(text) {
  const m = text.match(/(?:[*•·]{2,}|\bterminada en\s*)\s*(\d{4})\b/i)
  return m ? m[1] : null
}

function bankResult(fields) {
  const merchant = bankClean(fields.merchant).slice(0, 120) || (fields.source === 'qik' ? 'Consumo Qik' : 'Sin comercio')
  const isTransfer = fields.kind === 'transferencia'
  const isAtm = fields.kind === 'retiro'
  const { unknownMerchant, ...rest } = fields
  return {
    ...rest,
    merchant,
    // Sin comercio: DESCONOCIDO nunca se recuerda, así cada uno se confirma aparte
    merchant_key: isTransfer ? 'TRANSFERENCIA' : isAtm ? 'CAJERO' : fields.unknownMerchant ? 'DESCONOCIDO' : merchantKey(merchant),
    // Transferencias y retiros siempre se confirman a mano
    suggested_category: isTransfer || isAtm ? null : suggestCategory(merchant)
  }
}

/**
 * Lee un correo de alerta y devuelve { source, kind, card_last4, amount, currency, merchant,
 * merchant_key, suggested_category } o null si no es una alerta de gasto (o no fue aprobada).
 */
export function parseBankEmail(subject, body) {
  const s = bankClean(subject)
  const text = bankClean(`${subject || ''} ${body || ''}`)

  // ── Qik: reverso ─────────────────────────────────────────────────────────
  if (/revers/i.test(s)) {
    const q = qikFields(text)
    if (!q) return null
    return bankResult({ source: 'qik', kind: 'reverso', card_last4: bankLast4(text), ...q })
  }

  // ── Qik: consumo con débito ──────────────────────────────────────────────
  if (/tarjeta de d[eé]bito/i.test(s) || /Se hizo una transacci[oó]n de/i.test(text)) {
    const q = qikFields(text)
    if (q) return bankResult({ source: 'qik', kind: 'consumo', card_last4: bankLast4(text), ...q })
  }

  // ── Banreservas: consumo o retiro con tarjeta ────────────────────────────
  if (/Notificaci[oó]n de Consumo|presenta un (consumo|retiro)/i.test(text)) {
    const estado = text.match(/Estado:\s*([A-ZÁÉÍÓÚ]+)/i)
    if (estado && !/APROBAD/i.test(estado[1])) return null // rechazada: no salió dinero
    const monto = text.match(/Monto:\s*(RD\$|US\$|USD|DOP|EUR)\s*([\d,]+(?:\.\d+)?)/i)
    if (!monto) return null
    const amount = bankParseAmount(monto[2])
    if (!amount) return null
    const isAtm = /retiro de cajero/i.test(text)
    const comercio = text.match(/Comercio:\s*(.+?)(?:\s+(?:Fecha|Hora|Ciudad|Pa[ií]s|Referencia|Autorizaci[oó]n)\b|\s{2,}|$)/i)
    return bankResult({
      source: 'banreservas',
      kind: isAtm ? 'retiro' : 'consumo',
      card_last4: bankLast4(text),
      amount,
      currency: bankCurrency(monto[1]),
      merchant: isAtm ? 'Retiro de cajero' : (comercio ? comercio[1] : 'Consumo Banreservas')
    })
  }

  // ── Banreservas: transferencia desde la app ─────────────────────────────
  if (/transferencia|Recibo de la transacci[oó]n|Transacci[oó]n realizada/i.test(text)) {
    const monto = text.match(/Monto:\s*(RD\$|US\$|USD|DOP|EUR)\s*([\d,]+(?:\.\d+)?)/i)
    if (!monto) return null
    const amount = bankParseAmount(monto[2])
    if (!amount) return null
    const concepto = text.match(/(?:Concepto|Beneficiario|Destino|Nombre del beneficiario):\s*(.+?)(?:\s+(?:Fecha|Hora|Monto|Cuenta|Referencia|N[uú]mero)\b|\s{2,}|$)/i)
    const merchant = concepto && !/#concept#/i.test(concepto[1]) ? concepto[1] : 'Transferencia'
    return bankResult({ source: 'banreservas', kind: 'transferencia', card_last4: null, amount, currency: bankCurrency(monto[1]), merchant })
  }

  return null
}
