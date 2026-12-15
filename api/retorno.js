// Flow devuelve al cliente aquí (con el token). Lo mandamos de vuelta a la tienda.
const { sitio, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  let token = "";
  try{ const b = await leerBody(req); token = String(b.token || (req.query && req.query.token) || ""); }catch(e){}
  token = token.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = 303;
  res.setHeader("Location", sitio(req) + "/?pago=1" + (token ? "&token=" + token : ""));
  res.end();
};
