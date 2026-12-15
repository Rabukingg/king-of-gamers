# Pago en línea con Mercado Pago (Checkout Pro)

La tienda usa funciones de Vercel (carpeta `api/`) para cobrar con Mercado Pago. El token **nunca** va en el repositorio.

## Variable de entorno (Vercel → Project → Settings → Environment Variables)

| Nombre | Valor |
|---|---|
| `MP_ACCESS_TOKEN` | Access Token de tu aplicación en Mercado Pago (tipo Secret). Para pruebas, el de las credenciales de prueba; para cobrar de verdad, el de producción. |
| `SITE_URL` | (opcional) `https://king-of-gamers-gamma.vercel.app` |

Después de cambiar variables hay que volver a desplegar (Deployments → Redeploy).

## Probar sin mostrar el botón a los clientes
Abre la tienda con `?pago_prueba=1` al final: `https://king-of-gamers-gamma.vercel.app/?pago_prueba=1`

## Activarlo para todos
En `index.html`, dentro de `CONFIG`, cambia `pagoEnLinea: false` por `pagoEnLinea: true` (y usa el token de producción).

## Cómo funciona
1. El carrito envía los productos y los datos del cliente a `/api/crear-pago`.
2. El servidor **recalcula el total con los precios de la planilla** (ignora lo que mande el navegador) y crea la preferencia de pago en Mercado Pago.
3. El cliente paga en Mercado Pago y vuelve a `/api/retorno`, que lo manda a la tienda.
4. La tienda consulta `/api/estado` (la verdad la tiene Mercado Pago) y muestra aprobado, pendiente o rechazado.
5. `/api/confirmacion` recibe el aviso (webhook) de Mercado Pago y lo deja en los Logs de Vercel.
