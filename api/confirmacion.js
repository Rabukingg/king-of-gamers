// Mercado Pago avisa aquí (servidor a servidor) cuando cambia el estado de un pago.
// Por ahora solo lo consulta y lo deja en el registro de Vercel (Logs). El descuento de stock automático es una etapa posterior.
const { faltanClaves, mpGet, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  try{
    if(faltanClaves()) return res.status(200).end("ok");
    const b = await leerBody(req); const q = req.query || {};
    const tipo = String(b.type || b.topic || q.type || q.topic || "");
    const id = String((b.data && b.data.id) || q["data.id"] || q.id || b.id || "").replace(/\D/g, "").slice(0, 20);
    if(tipo === "payment" && id){
      const p = await mpGet("/v1/payments/" + id);
      console.log("confirmacion", JSON.stringify({ orden: p.external_reference, pago: p.id, status: p.status, monto: p.transaction_amount }));
    }
  }catch(e){ console.error("confirmacion", e.message); }
  return res.status(200).end("ok");
};
