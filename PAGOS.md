# Pago en línea con Flow

La tienda usa funciones de Vercel (carpeta `api/`) para cobrar con Flow. Las claves **nunca** van en el repositorio.

## Variables de entorno (Vercel → Project → Settings → Environment Variables)

| Nombre | Valor |
|---|---|
| `FLOW_API_KEY` | ApiKey de Flow (sandbox para pruebas, producción para cobrar de verdad) |
| `FLOW_SECRET_KEY` | SecretKey de Flow |
| `FLOW_ENV` | `sandbox` (pruebas) o `production` (cobros reales) |
| `SITE_URL` | (opcional) `https://king-of-gamers-gamma.vercel.app` |

Después de cambiar variables hay que volver a desplegar (Deployments → Redeploy).

## Probar sin mostrar el botón a los clientes
Abre la tienda con `?pago_prueba=1` al final: `https://king-of-gamers-gamma.vercel.app/?pago_prueba=1`

## Activarlo para todos
En `index.html`, dentro de `CONFIG`, cambia `pagoEnLinea: false` por `pagoEnLinea: true`.

## Cómo funciona
1. El carrito envía los productos y los datos del cliente a `/api/crear-pago`.
2. El servidor **recalcula el total con los precios de la planilla** (ignora lo que mande el navegador) y crea el cobro en Flow.
3. El cliente paga en Flow y vuelve a `/api/retorno`, que lo manda a la tienda.
4. La tienda consulta `/api/estado` (la verdad la tiene Flow) y muestra aprobado, pendiente o rechazado.
5. `/api/confirmacion` recibe el aviso de Flow y lo deja en los Logs de Vercel.
