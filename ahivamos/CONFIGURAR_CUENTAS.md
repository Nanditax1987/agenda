# Activar las cuentas de usuario de Ahí Vamos

Mientras `config.js` tenga `firebase: null`, la suite funciona como siempre (todo se guarda en el aparato).
Para que cada persona tenga su cuenta y sus datos en la nube, haz esto una sola vez (unos 15 minutos):

1. Entra a https://console.firebase.google.com con tu cuenta de Google y toca **Crear un proyecto**. Nombre: `ahivamos`. Google Analytics no hace falta.
2. **Authentication** → Comenzar → **Correo electrónico/contraseña** → Habilitar → Guardar.
3. **Authentication → Configuración → Dominios autorizados** → Agregar dominio: `nanditax1987.github.io`.
4. **Firestore Database** → Crear base de datos → modo producción → una ubicación en EE. UU.
5. En Firestore → pestaña **Reglas**: borra lo que hay, pega todo el archivo `firestore.rules` y toca **Publicar**.
6. Engranaje ⚙️ → **Configuración del proyecto** → Tus apps → ícono web `</>` → nombre "Ahí Vamos" → Registrar.
   Copia el bloque `firebaseConfig` y pásaselo a Claude (no es una clave secreta), o pégalo en `config.js` en lugar de `null`.
7. Abre la suite, **crea tu cuenta primero** y toca **"Sí, soy la dueña"**. Desde ahí ves el botón **Clientas** arriba.

## Cómo funciona el cobro
- Cada cuenta nueva tiene días de prueba gratis (`diasPrueba` en `config.js` y `diasPrueba()` en `firestore.rules`; si cambias uno, cambia el otro).
- Cuando vence, la clienta ve tus datos de pago (sección `pago` de `config.js`). Sus datos no se borran.
- Cuando te paga por Yappy o transferencia: **Clientas** → medio, monto, referencia, meses → **Registrar pago**. Entra de nuevo al instante.
- **Pausar** corta el acceso sin borrar nada.
- Solo la dueña puede cambiar planes; las reglas lo impiden para cualquier otra persona.

## Fotos y videos en la nube (opcional)
Con el plan gratuito de Firebase, los archivos (logos, fotos, videos) quedan en el aparato de cada persona.
Para guardarlos en la nube hay que activar **Storage**, que pide pasar el proyecto al plan Blaze (pago por uso, con tarjeta).
Luego: pegar `storage.rules` en Storage → Reglas y poner `archivosEnNube: true` en `config.js`.
