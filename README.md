# TuTuFin — by TuTu Tec

**Finanzas personales por quincena**, pensadas para República Dominicana: moneda base RD$, cobro los días 15 y 30, y gastos puntuales en USD o EUR.

La idea original era una app pública para cualquiera que cobre por quincena. Al final se quedó como herramienta personal, pero el código está aquí para quien quiera usarlo, adaptarlo o montar su propia copia.

> **Estado:** uso personal. El registro de usuarios nuevos está desactivado en la instancia original. Para usarlo, monta tu propia copia (ver [Montar tu copia](#montar-tu-copia)).

---

## ¿Qué problema resuelve?

Quien cobra por quincena vive en ciclos de 15 días, pero la mayoría de las apps de finanzas piensan en meses. TuTuFin responde a lo que de verdad importa en el día a día:

- **¿Cuánto puedo gastar hoy** sin tocar el ahorro ni quedarme corto antes del próximo cobro?
- **¿Dónde se me va el dinero?** Sobre todo el *gasto hormiga*: colmado, antojos, transporte no planificado.
- **¿Voy bien con mis metas?** Fondo de emergencia, un vehículo, lo que sea.

## Funciones

| Módulo | Qué hace |
|---|---|
| **Mi Quincena** | Saldo libre diario: tu saldo menos los fijos por pagar y el ahorro por apartar, dividido entre los días que faltan para el cierre. Incluye gasto rápido en dos toques. |
| **Semáforo hormiga** | Pones un tope por quincena para gastos pequeños y ves en verde, amarillo o rojo cuánto llevas. |
| **Fijos y suscripciones** | Universidad, aporte a la casa, Spotify, etc. Ves qué vence en la quincena, lo marcas pagado con un toque y sabes cuánto te cuestan al año. |
| **Quincenas** | Cada mes dividido en Q1 y Q2 con balances independientes. El sobrante se arrastra a la siguiente. |
| **Metas** | Ahorro por objetivo, con aportes que salen del balance de la quincena. |
| **Tarjeta de crédito** | Consumos, corte, fecha de pago y deuda, separados del dinero de la cuenta. |
| **Cooperativa** | Cuentas de ahorro en cooperativa con aportes y retiros. |
| **Estadísticas** | Gasto por categoría, Q1 contra Q2, y la tarjeta contada por categoría. |
| **Alertas del banco** | *(opcional)* Los consumos que te llegan por correo se anotan solos. Ver [Alertas del banco desde Gmail](#alertas-del-banco-desde-gmail). |

## Reglas de negocio

- **Q1:** días 1 al 14 (cobro el 15). **Q2:** del 15 al último día del mes (cobro el 30).
- Los balances de Q1 y Q2 se calculan por separado, para que el cobro del 30 no cree un déficit falso en Q1.
- Las fechas siempre son locales `YYYY-MM-DD` (`getLocalDateString()` en `src/lib/constants.js`), nunca `toISOString()`: en RD, después de las 8 p.m., devolvería el día siguiente.
- Un movimiento se puede **contar en otra quincena sin cambiar su fecha real** (`fortnight_override`).
- Las categorías se guardan por **id** (`transporte`, `hormiga`…); el texto visible sale de `constants.js`.
- Los montos en USD o EUR se guardan convertidos a RD$, junto con la moneda, el monto original y la tasa usada.

## Cómo está hecho

```
Navegador (React + Vite + Tailwind)
   │  supabase-js con la clave pública (anon)
   ▼
Supabase
   ├─ Auth: inicio de sesión
   ├─ Postgres con RLS: cada usuario solo ve sus filas
   └─ Funciones RPC: operaciones que tocan varias tablas a la vez (nunca quedan a medias)
```

- **Frontend:** React 18, Vite 6 y Tailwind 3. El tema TuTu Tec está en `tailwind.config.js` y `src/index.css`.
- **Backend:** Supabase (Postgres, Row Level Security, Auth y funciones `SECURITY DEFINER` con validación de usuario).
- **Hosting:** cualquier hosting estático. Se usó Netlify (`netlify.toml` y `public/_redirects`).
- **Pruebas:** Vitest, para quincenas, fechas, categorías, deuda de tarjeta, el lector de correos y la renovación de sesión.

```
src/
  components/   pantallas y modales (MiQuincenaView, BankAlertsPanel, …)
  context/      estado de sesión, tarjeta y cooperativa
  lib/          lógica pura y probada: quincena.js, constants.js, bankParser.js
scripts/        generador del script de Gmail
correos/        guía de instalación del script de Gmail
*.sql           esquema y migraciones de la base de datos
```

## Montar tu copia

### 1. Base de datos (Supabase)

Crea un proyecto gratis en [supabase.com](https://supabase.com) y ejecuta estos archivos en el **SQL Editor**, en este orden:

1. `supabase-schema.sql`: transacciones y metas
2. `coop_accounts_schema.sql`: cuentas de cooperativa
3. `credit_cards_schema.sql`: tarjeta, consumos y pagos
4. `migration_fixes_criticos.sql`: seguridad (RLS, vistas), enlaces y funciones atómicas
5. `migration_auditoria_2.sql`: moneda y tasa, quincena manual, categorías por id
6. `migration_mi_quincena_3.sql`: fijos, suscripciones y ajustes de Mi Quincena
7. `migration_correos_4.sql` y `migration_correos_5.sql`: alertas del banco (solo si las vas a usar)

Si la app es solo para ti, crea tu usuario y después desactiva **Allow new users to sign up** en la configuración de Authentication.

### 2. App

```bash
git clone https://github.com/<tu-usuario>/tutufin.git
cd tutufin
npm install
cp .env.example .env   # y pon la URL y la clave anon de TU proyecto
npm run dev            # http://localhost:5173
```

El archivo `.env` necesita solo dos datos, que salen de **Project Settings › API** en Supabase:

```
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
```

> La clave **anon** es pública por diseño: la seguridad la ponen las políticas RLS de la base de datos. **Nunca** pongas la clave `service_role` en este proyecto.

No abras `index.html` directo en el navegador, porque se queda en blanco. Usa `npm run dev`.

### 3. Publicar

```bash
npm test
npm run build   # genera dist/
```

Sube **solo la carpeta `dist/`** a tu hosting estático (Netlify, Vercel, Cloudflare Pages…). En Netlify también puedes conectar el repo y definir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como variables de entorno.

## Alertas del banco desde Gmail

Función opcional: tus alertas bancarias se convierten en gastos sin escribir nada.

```
Te llega una alerta del banco a Gmail
      ↓  cada 5 minutos
Un script de Google Apps Script, en TU cuenta, la lee
(monto, moneda, comercio, tarjeta, fecha local)
      ↓  con una clave personal
Supabase: ingest_bank_alert()
      ↓
Comercio conocido     → se anota con su categoría
Comercio desconocido  → se anota en "Otros gastos" y en Mi Quincena le cambias la categoría
                        con un toque (y la recuerda para ese comercio)
Reverso               → anula el gasto original
Correo repetido       → se ignora
```

- **Privacidad:** tus correos no pasan por ningún servidor externo; el script corre dentro de tu cuenta de Google.
- **La clave personal** solo permite *agregar* alertas a tu cuenta, no leer tus datos. En la base solo se guarda su huella SHA-256.
- **El lector** (`src/lib/bankParser.js`) entiende el formato de las alertas de **Qik** y **Banreservas**. Para otro banco, agrega sus patrones y sus pruebas en `bankParser.test.js`.

Instalación paso a paso: [`correos/LEEME.md`](correos/LEEME.md). El script se genera con `npm run correos`, que lo crea con los datos de tu `.env`. Ese archivo generado está en `.gitignore` porque lleva la dirección de tu proyecto.

## Seguridad

- Todas las tablas tienen RLS: cada usuario solo lee y escribe sus propias filas.
- Las funciones que mueven dinero entre tablas validan `auth.uid()` y corren en una sola transacción.
- Nada de este repositorio contiene credenciales: la conexión sale del `.env`, que nunca se sube.

## Licencia

Todavía no tiene una licencia definida. Si quieres reutilizar el código, abre un issue.
