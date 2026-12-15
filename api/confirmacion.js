// Mercado Pago avisa aquí (webhook, servidor a servidor) cuando cambia una order.
// Se configura en Mercado Pago Developers → tu aplicación → Webhooks, con el evento "Order (Mercado Pago)".
// La consulta, la deja en el registro de Vercel (Logs) y, si quedó pagada, descuenta el stock en la planilla.
const { descontarStock, faltanClaves, mpGet, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  try{
    if(faltanClaves()) return res.status(200).end("ok");
    const b = await leerBody(req); const q = req.query || {};
    const tipo = String(b.type || q.type || b.topic || q.topic || "");
    const id = String((b.data && b.data.id) || q["data.id"] || q.id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
    if(tipo === "order" && id){
      const o = await mpGet("/v1/orders/" + id);
      console.log("confirmacion", JSON.stringify({ orden: o.external_reference, order: o.id, status: o.status, detalle: o.status_detail, monto: o.total_paid_amount || o.total_amount }));
      await descontarStock(o);
    }
  }catch(e){ console.error("confirmacion", e.message); }
  return res.status(200).end("ok");
};
