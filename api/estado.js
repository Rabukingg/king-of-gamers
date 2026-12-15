// La tienda consulta aquí el resultado del pago (la verdad la tiene Mercado Pago, no el navegador).
// Devuelve estado 2 = pagado, 1 = pendiente, 3 = rechazado o no completado.
const { faltanClaves, mpGet, productos } = require("./_comun");

const num = x => String(x || "").replace(/\D/g, "").slice(0, 20);
const ref = x => String(x || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const q = req.query || {};
  const pid = num(q.pid), orden = ref(q.ref);
  if(!orden || !orden.startsWith("KOG-") || faltanClaves()) return res.status(400).json({ error: "Falta información del pago." });
  try{
    let pago = null;
    if(pid){
      pago = await mpGet("/v1/payments/" + pid);
      if(pago.external_reference !== orden) pago = null;   // el pago debe corresponder a esa orden
    }
    if(!pago){
      const b = await mpGet("/v1/payments/search?sort=date_created&criteria=desc&external_reference=" + encodeURIComponent(orden));
      const lista = (b.results || []).filter(p => p.external_reference === orden);
      pago = lista.find(p => p.status === "approved") || lista[0] || null;
    }
    if(!pago) return res.status(200).json({ estado: 3, orden });
    const st = pago.status;
    const estado = st === "approved" ? 2 : (st === "pending" || st === "in_process" || st === "authorized" || st === "in_mediation") ? 1 : 3;
    const o = pago.metadata || {};
    const lista = await productos();
    const lineas = String(o.i || "").split(",").filter(Boolean).map(x => { const [id, n] = x.split(":"); const p = lista.get(id); return { nombre: p ? p.nombre : id, qty: Number(n) || 1 }; });
    return res.status(200).json({ estado, orden, pagoId: pago.id, monto: Number(pago.transaction_amount), pedido: { nombre: o.n, modo: o.m, dir: o.d, comuna: o.c, region: o.r, envio: o.e, nota: o.o, lineas } });
  }catch(e){
    console.error("estado", e.message);
    return res.status(502).json({ error: "No pudimos consultar el pago." });
  }
};
