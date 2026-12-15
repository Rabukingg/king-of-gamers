// Flow avisa aquí (servidor a servidor) cuando cambia el estado de un pago.
// Por ahora solo lo consulta y lo deja en el registro de Vercel (Logs). El descuento de stock automático es una etapa posterior.
const { faltanClaves, flowGet, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  try{
    if(faltanClaves()) return res.status(200).end("ok");
    const b = await leerBody(req);
    const token = String(b.token || req.query.token || "");
    if(token){
      const s = await flowGet("/payment/getStatus", { token });
      console.log("confirmacion", JSON.stringify({ orden: s.commerceOrder, flowOrder: s.flowOrder, status: s.status, monto: s.amount }));
    }
  }catch(e){ console.error("confirmacion", e.message); }
  return res.status(200).end("ok");
};
