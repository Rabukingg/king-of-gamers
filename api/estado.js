// La tienda consulta aquí el resultado del pago (la verdad la tiene Mercado Pago, no el navegador).
// Devuelve estado 2 = pagado, 1 = pendiente, 3 = rechazado o no completado.
const { descontarStock, codigo, faltanClaves, mpGet, productos } = require("./_comun");

const num = x => String(x || "").replace(/\D/g, "").slice(0, 20);
const ref = x => String(x || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
const oidOk = x => String(x || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const q = req.query || {};
  const pid = num(q.pid), orden = ref(q.ref), oid = oidOk(q.oid);
  if(!orden || !orden.startsWith("KOG-") || faltanClaves()) return res.status(400).json({ error: "Falta información del pago." });
  try{
    const lista = await productos();
    const porCodigo = new Map([...lista.values()].map(p => [codigo(p.id), p]));
    // 1) Camino normal: consultar la order de Mercado Pago.
    if(oid){
      const o = await mpGet("/v1/orders/" + oid);
      if(o.external_reference !== orden) return res.status(200).json({ estado: 3, orden });   // la order debe ser de esa compra
      const st = o.status, det = o.status_detail;
      const estado = st === "processed" ? 2 : (st === "processing" || st === "action_required" || det === "waiting_payment" || det === "in_process") ? 1 : 3;
      if(estado === 2) await descontarStock(o);   // respaldo por si el webhook no llega
      const pagos = (o.transactions && o.transactions.payments) || [];
      const pago = pagos.find(p => p.status === "processed") || pagos[0] || {};
      const items = (o.items || []).filter(i => i.external_code !== "envio");
      const envio = (o.items || []).filter(i => i.external_code === "envio").reduce((a, i) => a + Number(i.unit_price) * (i.quantity || 1), 0);
      const lineas = items.map(i => { const p = porCodigo.get(String(i.external_code)); return { nombre: p ? p.nombre : i.title, qty: Number(i.quantity) || 1 }; });
      const pagoId = (pago.reference && pago.reference.id) || pid || o.id;
      return res.status(200).json({ estado, orden, pagoId, monto: Number(o.total_paid_amount) || Number(o.total_amount), envio, lineas });
    }
    // 2) Respaldo: si no llegó el id de la order, buscar el pago por su número.
    if(pid){
      const p = await mpGet("/v1/payments/" + pid);
      if(p.external_reference !== orden) return res.status(200).json({ estado: 3, orden });
      const st = p.status;
      const estado = st === "approved" ? 2 : (st === "pending" || st === "in_process" || st === "authorized") ? 1 : 3;
      return res.status(200).json({ estado, orden, pagoId: p.id, monto: Number(p.transaction_amount), lineas: [] });
    }
    return res.status(200).json({ estado: 3, orden });
  }catch(e){
    console.error("estado", e.message);
    return res.status(502).json({ error: "No pudimos consultar el pago." });
  }
};
