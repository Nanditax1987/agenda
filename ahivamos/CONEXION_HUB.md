# Conexión Pace Hub → Ahí Vamos

Al aprobar un pago de Ahí Vamos, el Hub escribe UN documento por clienta en Firestore (proyecto `ahi-vamos-a6aa3`).

## Dónde
Colección `accesos`, id del documento = correo de la clienta **en minúsculas y sin espacios**.
`projects/ahi-vamos-a6aa3/databases/(default)/documents/accesos/{correo}`

## Campos
| campo        | tipo      | obligatorio | qué es |
|--------------|-----------|-------------|--------|
| `hasta`      | timestamp | sí          | Fecha y hora en que vence el acceso. Es lo único que mira la app. |
| `correo`     | string    | sí          | El mismo correo del id (minúsculas). |
| `producto`   | string    | sí          | Siempre `"ahivamos"`. |
| `compra`     | string    | sí          | Número de compra/lead del Hub (se ve en el panel Clientas). |
| `nombre`     | string    | no          | Nombre de la clienta (se ve en el panel si aún no creó su cuenta). |
| `actualizado`| timestamp | no          | Cuándo lo escribió el Hub. |

`hasta` tiene que ir como **timestamp** (en REST: `timestampValue`), no como texto.

## Cómo calcula el Hub `hasta`
`hasta = max(hoy, hasta actual si el documento ya existe y no venció) + MESES_POR_COMPRA`.
`MESES_POR_COMPRA` es un ajuste del Hub (todavía sin definir; Nandita lo decide). Si compra otra vez, se suma al vencimiento actual.
Para quitar un acceso: poner `hasta` en una fecha pasada (o borrar el documento).

## Ejemplo (REST, Apps Script)
```js
const correo = email.trim().toLowerCase();
const url = 'https://firestore.googleapis.com/v1/projects/ahi-vamos-a6aa3/databases/(default)/documents/accesos/'
  + encodeURIComponent(correo);
UrlFetchApp.fetch(url, {
  method: 'patch',
  contentType: 'application/json',
  headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
  payload: JSON.stringify({ fields: {
    correo:      { stringValue: correo },
    producto:    { stringValue: 'ahivamos' },
    compra:      { stringValue: String(numeroCompra) },
    nombre:      { stringValue: nombre || '' },
    hasta:       { timestampValue: hasta.toISOString() },
    actualizado: { timestampValue: new Date().toISOString() }
  }})
});
```
Para leer el `hasta` actual antes de sumar: `GET` a la misma URL (404 = no existe).

## Permisos (lo hace Nandita una sola vez)
- El Hub escribe con la cuenta de Google que corre el Apps Script. Esa cuenta necesita el rol **Cloud Datastore User** en el proyecto `ahi-vamos-a6aa3`
  (console.cloud.google.com → IAM → Conceder acceso). Si es la misma cuenta "W" dueña del proyecto, no hace falta.
- En `appsscript.json` del Hub, agregar los alcances
  `https://www.googleapis.com/auth/datastore` y `https://www.googleapis.com/auth/script.external_request`.
- Escribir con esa cuenta no pasa por las reglas de Firebase; ninguna clienta puede escribir en `accesos` (probado).

## Qué hace Ahí Vamos (ya construido y probado con emuladores)
- La clienta crea su cuenta con el mismo correo (antes o después de pagar). Le llega un correo para confirmarlo.
- Con correo confirmado y `hasta` vigente, entra aunque se le haya vencido la prueba.
- "En pausa" en el panel Clientas sigue mandando por encima de la compra.
- El panel Clientas muestra la compra (n.º y vencimiento) y las compras de quienes aún no crearon cuenta.
- El enlace de acceso no cambia: https://nanditax1987.github.io/agenda/ahivamos/ → "Crear cuenta" con el correo de la compra.

Para el correo de bienvenida del Hub: "Entra a https://nanditax1987.github.io/agenda/ahivamos/, toca Crear cuenta con este mismo correo y confirma el enlace que te llega."

## Pestaña Estudio (estudio + suite en un solo producto)
- La clienta ve su plan, pide trabajo al estudio (abre el brief del Hub) y revisa sus entregas: Aprobar o Pedir un cambio.
- Enlace del brief: `brief: "https://…"` en config.js (si está vacío, el botón dice "Muy pronto podrás pedirlo desde aquí").
  Se abre en pestaña nueva como `<dirección /exec>?p=brief&servicio=edicion|diseno|estrategia&correo=<correo>` (agrega p=brief si falta; correo solo si hay sesión).
- Las entregas las hace la dueña desde Clientas → Entregar (título, tipo, fecha, enlace, nota). Se guardan en `entregas/{uid}/items/{id}`.
  Si tienen fecha, aparecen solas en el Calendario de la clienta.
