# Servicio de sugerencias de Ahí Vamos

Hace que "Sugerir mi semana", "Crear guion", "Adaptar", "Analizar" y la lectura de capturas funcionen dentro de la página.
Corre en Firebase (Cloud Functions, proyecto `ahi-vamos-a6aa3`) y llama a la API de Anthropic con una clave guardada en Secret Manager.

Qué revisa en cada pedido: que la persona haya iniciado sesión, que su cuenta tenga acceso (prueba vigente, plan activo o dueña)
y que no pase de 150 pedidos al día (`LIMITE_DIARIO` en `functions/index.js`).

## Poner en marcha (una vez)
1. Firebase → plan **Blaze** (pago por uso). Conviene una alerta de presupuesto en Google Cloud → Facturación → Presupuestos.
2. Clave de Anthropic: https://console.anthropic.com → Billing (cargar saldo) → API Keys → Create Key.
3. Guardar la clave: Google Cloud Console → Security → **Secret Manager** (proyecto ahi-vamos-a6aa3) → Create secret,
   nombre `ANTHROPIC_API_KEY`, valor = la clave.
4. Desplegar desde esta carpeta: `npm --prefix functions install` y `firebase deploy --only functions`.
5. En `ahivamos/config.js`: `sugerencias: "https://us-central1-ahi-vamos-a6aa3.cloudfunctions.net/sugerir"`.
