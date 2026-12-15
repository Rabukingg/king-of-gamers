// Mercado Pago devuelve al cliente aquí. Lo mandamos de vuelta a la tienda con la orden y los id de Mercado Pago.
const { sitio } = require("./_comun");

module.exports = async (req, res) => {
  const q = req.query || {};
  const pid = String(q.payment_id || q.collection_id || "").replace(/\D/g, "").slice(0, 20);
  const oid = String(q.order_id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  const ref = String(q.external_reference || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = 303;
  res.setHeader("Location", sitio(req) + "/?pago=1" + (ref ? "&ref=" + ref : "") + (oid ? "&oid=" + oid : "") + (pid ? "&pid=" + pid : ""));
  res.end();
};
