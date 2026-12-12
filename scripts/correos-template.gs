/**
 * TuTuFin — Alertas del banco (Qik / Banreservas) → TuTuFin
 * ------------------------------------------------------------
 * Corre dentro de TU cuenta de Google. Lee solo las alertas del banco que lleguen
 * DESPUÉS de ejecutar configurar(), y las manda a TuTuFin con tu clave personal.
 * Archivo generado con `npm run correos`: no lo edites a mano, cambia scripts/correos-template.gs.
 *
 * Pasos (ver correos/LEEME.md):
 *   1. En TuTuFin › Mi Quincena › Alertas del banco, toca "Generar clave" y cópiala.
 *   2. Aquí: ⚙ Configuración del proyecto › Propiedades del script › TUTUFIN_TOKEN = tu clave.
 *   3. Ejecuta probar()  → solo muestra en el registro lo que entendió (no envía nada).
 *   4. Ejecuta configurar() → autoriza y deja revisando tu correo cada 5 minutos.
 */

const SUPABASE_URL = '__SUPABASE_URL__';
const SUPABASE_ANON_KEY = '__SUPABASE_ANON_KEY__'; // clave pública (la misma que usa la página web)
const ZONA_HORARIA = 'America/Santo_Domingo';

const BUSQUEDA = 'subject:("Usaste tu tarjeta de débito" OR "Se reversó una transacción" OR "Notificaciones Banreservas" OR "Comprobante de transferencia" OR "Recibo de la transacción")';


function probar() {
  const mensajes = buscarMensajes_(BUSQUEDA + ' newer_than:30d', 0);
  Logger.log('Encontré ' + mensajes.length + ' alertas en los últimos 30 días (no se envía nada):');
  mensajes.slice(-25).forEach(function (msg) {
    const r = parseBankEmail_(msg.getSubject(), msg.getPlainBody());
    Logger.log(fecha_(msg) + ' | ' + msg.getSubject() + ' → ' +
      (r ? r.kind + ' ' + r.currency + ' ' + r.amount + ' en "' + r.merchant + '" [' + r.merchant_key + '] ' +
           (r.card_last4 ? '••' + r.card_last4 + ' ' : '') + (r.suggested_category ? '→ ' + r.suggested_category : '→ se anota en Otros gastos (revisar)') + (r.merchant_key === 'DESCONOCIDO' ? '\n      TEXTO: ' + msg.getPlainBody().replace(/\d{6,}/g, '••••').replace(/\s+/g, ' ').slice(0, 400) : '')
         : '(no es un gasto, se ignora)'));
  });
}

function verQik() {
  // Muestra el texto de tus 2 últimos correos de Qik (números de tarjeta tapados) para ajustar el lector
  const hilos = GmailApp.search('subject:("tarjeta de débito Qik")', 0, 2);
  hilos.forEach(function (hilo) {
    const msg = hilo.getMessages()[0];
    const texto = msg.getPlainBody().replace(/\d{6,}/g, '••••').replace(/\s+/g, ' ').slice(0, 700);
    Logger.log('ASUNTO: ' + msg.getSubject() + '\nTEXTO: ' + texto);
  });
}

function configurarDesdeHoy() {
  // Anota TODAS las alertas de hoy (desde las 12:00 a.m.) y deja el script activado cada 5 minutos
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TUTUFIN_TOKEN')) {
    throw new Error('Falta tu clave: ⚙ Configuración del proyecto › Propiedades del script › TUTUFIN_TOKEN');
  }
  const hoy = Utilities.formatDate(new Date(), ZONA_HORARIA, 'yyyy-MM-dd');
  props.setProperty('DESDE', String(new Date(hoy + 'T00:00:00-04:00').getTime() - 1));
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('revisarCorreos').timeBased().everyMinutes(5).create();
  Logger.log('Activado. Anotando las alertas de hoy (' + hoy + ')…');
  revisarCorreos();
  Logger.log('Listo. Desde ahora reviso tus alertas cada 5 minutos.');
}

function configurar() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TUTUFIN_TOKEN')) {
    throw new Error('Falta tu clave: ⚙ Configuración del proyecto › Propiedades del script › TUTUFIN_TOKEN');
  }
  // Solo correos desde ahora: lo anterior ya está en tu saldo inicial
  if (!props.getProperty('DESDE')) props.setProperty('DESDE', String(Date.now()));
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('revisarCorreos').timeBased().everyMinutes(5).create();
  Logger.log('Listo. Revisaré tus alertas cada 5 minutos desde ' + new Date(Number(props.getProperty('DESDE'))));
}

function detener() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  Logger.log('Detenido. Ya no se leerán más alertas.');
}

function revisarCorreos() {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty('TUTUFIN_TOKEN') || '').replace(/\s+/g, '');
  if (!token) throw new Error('Falta TUTUFIN_TOKEN en Propiedades del script.');
  const desde = Number(props.getProperty('DESDE') || Date.now());

  const mensajes = buscarMensajes_(BUSQUEDA + ' newer_than:3d', desde);
  Logger.log('Alertas nuevas desde ' + Utilities.formatDate(new Date(desde), ZONA_HORARIA, 'yyyy-MM-dd HH:mm') + ': ' + mensajes.length);
  let avance = desde;
  for (let i = 0; i < mensajes.length; i++) {
    const msg = mensajes[i];
    const r = parseBankEmail_(msg.getSubject(), msg.getPlainBody());
    if (r) {
      const ok = enviar_(token, msg, r);
      if (!ok) break; // reintentar este y los siguientes en la próxima vuelta
    }
    avance = msg.getDate().getTime();
  }
  if (avance > desde) props.setProperty('DESDE', String(avance));
}

function buscarMensajes_(query, desde) {
  const lista = [];
  GmailApp.search(query, 0, 100).forEach(function (hilo) {
    hilo.getMessages().forEach(function (msg) {
      if (msg.getDate().getTime() > desde) lista.push(msg);
    });
  });
  lista.sort(function (a, b) { return a.getDate().getTime() - b.getDate().getTime(); });
  return lista;
}

function fecha_(msg) {
  return Utilities.formatDate(msg.getDate(), ZONA_HORARIA, 'yyyy-MM-dd');
}

function enviar_(token, msg, r) {
  const res = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/ingest_bank_alert', {
    method: 'post',
    contentType: 'application/json',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY },
    muteHttpExceptions: true,
    payload: JSON.stringify({
      p_token: token,
      p_message_id: msg.getId(),
      p_source: r.source,
      p_kind: r.kind,
      p_card_last4: r.card_last4,
      p_amount: r.amount,
      p_currency: r.currency,
      p_merchant: r.merchant,
      p_merchant_key: r.merchant_key,
      p_date: fecha_(msg),
      p_suggested_category: r.suggested_category
    })
  });
  const code = res.getResponseCode();
  if (code >= 200 && code < 300) {
    Logger.log(fecha_(msg) + ' ' + r.merchant + ' RD$' + r.amount + ' → ' + res.getContentText());
    return true;
  }
  const texto = res.getContentText();
  if (/Clave inv/i.test(texto)) {
    throw new Error('Tu clave no coincide con la de TuTuFin. Genera una nueva en Mi Quincena › Alertas del banco y pégala en TUTUFIN_TOKEN (sin espacios).');
  }
  Logger.log('Error ' + code + ': ' + texto);
  return false;
}

// ── Lector (copiado de src/lib/bankParser.js) ─────────────────────────────────
__PARSER__
// ──────────────────────────────────────────────────────────────────────────────
