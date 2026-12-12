# Alertas del banco → TuTuFin

Un script de Google corre **dentro de tu propia cuenta de Gmail**. Cada 5 minutos busca las alertas nuevas de Qik y Banreservas, las lee y se las manda a TuTuFin con tu clave personal. Tus correos no pasan por ningún otro servicio.

- **Comercio conocido** (Uber, Claude, Spotify, o cualquiera al que ya le diste categoría): se registra solo.
- **Comercio nuevo**: aparece en **Mi Quincena › Alertas del banco**. Le das un toque a la categoría y TuTuFin la recuerda para siempre.
- **Transferencias y retiros de cajero**: siempre te pregunta.
- **Reversos de Qik**: anulan solos el gasto original.
- **Consumos rechazados**: se ignoran.
- **Recibos de Uber y AZUL**: se ignoran, porque duplicarían el cobro del banco.

Solo se leen los correos que lleguen **después** de activarlo. Lo anterior ya está en tu saldo inicial.

## Instalación (una sola vez, ~5 minutos)

1. **Genera tu clave:** en TuTuFin, ve a **Mi Quincena › Alertas del banco › Generar clave** y cópiala. Solo se muestra una vez.
2. Entra a <https://script.google.com> con tu cuenta de Gmail y crea un **Nuevo proyecto**. Ponle de nombre `TuTuFin Correos`.
3. Borra lo que trae el editor y pega todo el contenido de [`TuTuFinCorreos.gs`](TuTuFinCorreos.gs). Guarda con `Ctrl + S`.
4. En el menú izquierdo, abre ⚙ **Configuración del proyecto › Propiedades del script › Agregar propiedad**:
   - Propiedad: `TUTUFIN_TOKEN`
   - Valor: la clave que copiaste.
5. Vuelve al editor (`< >`). Elige la función **`probar`** arriba y dale **Ejecutar**.
   - Google te pedirá permiso para leer tu Gmail y conectarse a internet: es tu propio script. Si sale "Google no verificó esta app", entra en **Configuración avanzada › Ir a TuTuFin Correos**.
   - En el **Registro de ejecución** verás lo que entendió de tus últimas alertas. Esto **no envía nada**.
6. Si se ve bien, elige **`configurar`** y dale **Ejecutar**. Desde ese momento revisa tus alertas cada 5 minutos.

Para apagarlo, ejecuta **`detener`**.

## Débito o crédito

Por defecto, todo cuenta como **gasto de tu cuenta**. Si una de tus tarjetas es **de crédito**, márcala en **Mi Quincena › Alertas del banco** y sus consumos irán a la sección Tarjeta.

## Seguridad

- La clave solo sirve para **agregar alertas** a tu TuTuFin. No permite leer tus datos.
- Si la pierdes o la compartes por error, genera otra en la app. La anterior deja de funcionar al instante.
- El archivo `.gs` contiene la clave **pública** de Supabase (la misma que usa la página web), nunca tu clave personal.

## Si cambias algo del lector

El lector está en `src/lib/bankParser.js` y tiene pruebas (`npm test`). Después de cambiarlo, corre `npm run correos` para regenerar el `.gs` y vuelve a pegarlo en Google.
