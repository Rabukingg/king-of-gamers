# Pago en línea con Mercado Pago (Checkout Pro, API de Orders)

La tienda usa funciones de Vercel (carpeta `api/`) para cobrar con Mercado Pago. El token **nunca** va en el repositorio.

## Variable de entorno (Vercel → Project → Settings → Environment Variables)

| Nombre | Valor |
|---|---|
| `MP_ACCESS_TOKEN` | Access Token de tu aplicación en Mercado Pago (tipo Secret). Para pruebas, el de las credenciales de prueba; para cobrar de verdad, el de producción. |
| `SITE_URL` | (opcional) `https://king-of-gamers-gamma.vercel.app` |

Después de cambiar variables hay que volver a desplegar (Deployments → Redeploy).

## Aplicación en Mercado Pago
Checkout Pro con **API de Orders** (la de Preferencias será descontinuada). El token de prueba está en *Pruebas → Credenciales de prueba*.

## Probar sin mostrar el botón a los clientes
Abre la tienda en incógnito con `?pago_prueba=1` al final: `https://king-of-gamers-gamma.vercel.app/?pago_prueba=1`
- En modo prueba, el correo del comprador **debe terminar en `@testuser.com`** (por ejemplo `prueba@testuser.com`).
- Tarjeta de prueba Chile: Mastercard 5416 7526 0258 2580, CVV 123, vence 11/30. Titular `APRO` = aprobado, `OTHE` = rechazado, `CONT` = pendiente.

## Avisos automáticos (webhook, opcional)
En Mercado Pago Developers → tu aplicación → Webhooks: URL `https://king-of-gamers-gamma.vercel.app/api/confirmacion`, evento **Order (Mercado Pago)**.

## Activarlo para todos
En `index.html`, dentro de `CONFIG`, cambia `pagoEnLinea: false` por `pagoEnLinea: true` (y usa el token de producción).

## Cómo funciona
1. El carrito envía los productos y los datos del cliente a `/api/crear-pago`.
2. El servidor **recalcula el total con los precios de la planilla** (ignora lo que mande el navegador) y crea la order en Mercado Pago (`/v1/orders`).
3. El cliente paga en Mercado Pago y vuelve a `/api/retorno`, que lo manda a la tienda.
4. La tienda consulta `/api/estado` (la verdad la tiene Mercado Pago) y muestra aprobado, pendiente o rechazado.
5. `/api/confirmacion` recibe el aviso (webhook) de Mercado Pago y lo deja en los Logs de Vercel.
6. Los datos de entrega (dirección, comuna, nota) se guardan en el navegador del cliente para armar el aviso por WhatsApp; no se envían a Mercado Pago.

## Descuento automático de stock
Cuando un pago en línea queda aprobado, la tienda resta las unidades en la planilla (columna **Cantidad**). Si la Cantidad está vacía (sin límite), no se toca.
1. En la planilla: **Extensiones → Apps Script**, pega `planilla/descontar-stock.gs`, cambia `CLAVE` y publica como **Aplicación web** (ejecutar como: yo; acceso: cualquier persona).
2. En Vercel agrega `STOCK_SCRIPT_URL` (la URL de la aplicación web, termina en `/exec`) y `STOCK_CLAVE` (la misma clave), y redespliega.
3. Cada orden descontada queda anotada en la pestaña **Pagos procesados** (solo número de orden y fecha), para no descontarla dos veces.
Los pedidos por WhatsApp se siguen descontando a mano.
