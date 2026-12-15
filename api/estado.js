// La tienda consulta aquí el resultado del pago (la verdad la tiene Flow, no el navegador).
const { faltanClaves, flowGet, productos } = require("./_comun");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const token = String((req.query && req.query.token) || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  if(!token || faltanClaves()) return res.status(400).json({ error: "Falta información del pago." });
  try{
    const s = await flowGet("/payment/getStatus", { token });
    let o = {}; try{ o = JSON.parse(s.optional || "{}"); }catch(e){}
    const lista = await productos();
    const lineas = String(o.i || "").split(",").filter(Boolean).map(x => { const [id, q] = x.split(":"); const p = lista.get(id); return { nombre: p ? p.nombre : id, qty: Number(q) || 1 }; });
    return res.status(200).json({ estado: Number(s.status), orden: s.commerceOrder, flowOrder: s.flowOrder, monto: Number(s.amount), pedido: { nombre: o.n, modo: o.m, dir: o.d, comuna: o.c, region: o.r, envio: o.e, nota: o.o, lineas } });
  }catch(e){
    console.error("estado", e.message);
    return res.status(502).json({ error: "No pudimos consultar el pago." });
  }
};
