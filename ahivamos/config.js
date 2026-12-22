/* Ajustes de Ahí Vamos (versión con cuentas).
   Mientras "firebase" esté en null, la suite funciona como antes: todo se guarda solo en el aparato.
   Para activar las cuentas de usuario, pega aquí la configuración de tu proyecto de Firebase
   (Consola de Firebase → Configuración del proyecto → Tus apps → Web → firebaseConfig). */
window.AV_CONFIG = {
  firebase: {
    apiKey: "AIzaSyA5YTK9ePs660mvHmLvJ973a-8gV9xzSXk",
    authDomain: "ahi-vamos-a6aa3.firebaseapp.com",
    projectId: "ahi-vamos-a6aa3",
    storageBucket: "ahi-vamos-a6aa3.firebasestorage.app",
    messagingSenderId: "173336135635",
    appId: "1:173336135635:web:66286212263e78a8d15126"
  },
  /* Ejemplo:
  firebase: {
    apiKey: "…",
    authDomain: "ahivamos-xxxx.firebaseapp.com",
    projectId: "ahivamos-xxxx",
    storageBucket: "ahivamos-xxxx.firebasestorage.app",
    appId: "…"
  },
  */

  // Dirección del servicio de sugerencias (carpeta servidor/ del repo). Vacío = sin sugerencias.
  sugerencias: "",

  // Días de prueba gratis para cada cuenta nueva. Debe coincidir con DIAS_PRUEBA en firestore.rules.
  diasPrueba: 14,

  // true solo si activas Cloud Storage en Firebase (plan Blaze). Si no, fotos y videos quedan en el aparato.
  archivosEnNube: false,

  // Lo que ve una clienta cuando se le vence la prueba o el plan.
  pago: {
    precio: "",        // Ej: "B/. __ al mes" (lo decides tú)
    yappy: "",         // Ej: "Yappy al 6000-0000, a nombre de …"
    transferencia: "", // Ej: "Banco …, cuenta de ahorros …, a nombre de …"
    contacto: ""       // Ej: "https://wa.me/5076000000" o "@nanditax por DM"
  }
};
