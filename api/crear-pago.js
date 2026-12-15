// Crea el cobro en Flow. El total se recalcula AQUÍ con los precios de la planilla:
// lo que mande el navegador (precios o total) se ignora.
const { CONFIG, faltanClaves, flowPost, productos, sitio, limpiar, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if(req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  if(faltanClaves()) return res.status(503).json({ error: "El pago en línea todavía no está configurado." });
  let debug = false;
  try{
    const b = await leerBody(req); debug = b.debug === true;
    const lista = await productos();
    const items = Array.isArray(b.items) ? b.items.slice(0, 40) : [];
    let sub = 0; const partes = [];
    for(const it of items){
      const p = lista.get(String(it.id)); const q = Math.floor(Number(it.qty));
      if(!p || !(q >= 1) || q > 99) return res.status(400).json({ error: "Hay un producto inválido en el carrito." });
      if(p.stock !== undefined && q > p.stock) return res.status(409).json({ error: `Ya no hay stock suficiente de “${p.nombre}”.` });
      sub += p.precio * q; partes.push(p.id + ":" + q);
    }
    if(!partes.length) return res.status(400).json({ error: "Tu carrito está vacío." });

    const nombre = limpiar(b.nombre, 80), email = limpiar(b.email, 120);
    if(!nombre) return res.status(400).json({ error: "Falta tu nombre." });
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Escribe un correo válido." });
    const envia = b.modo === "envio";
    let dir = "", comuna = "", region = "";
    if(envia){
      dir = limpiar(b.dir, 100); comuna = limpiar(b.comuna, 60); region = limpiar(b.region, 60);
      if(!dir || !comuna || !region) return res.status(400).json({ error: "Faltan los datos de envío." });
    }
    const envio = envia && sub < CONFIG.envioGratisDesde ? CONFIG.envioCosto : 0;
    const total = sub + envio;

    const orden = "KOG-" + Date.now().toString(36).toUpperCase();
    const optional = JSON.stringify({ n: nombre, m: envia ? "envio" : "retiro", d: dir, c: comuna, r: region, i: partes.join(","), e: envio, o: limpiar(b.nota, 120) });
    const base = sitio(req);
    const r = await flowPost("/payment/create", {
      commerceOrder: orden, subject: "Pedido King of Gamers TCG", currency: "CLP", amount: String(total),
      email, optional, urlConfirmation: base + "/api/confirmacion", urlReturn: base + "/api/retorno",
    });
    if(!r.url || !r.token){
      console.error("crear-pago: respuesta sin url/token", JSON.stringify(r).slice(0, 400));
      return res.status(502).json({ error: "No se pudo iniciar el pago. Intenta de nuevo.", detalle: b.debug === true ? JSON.stringify(r).slice(0, 300) : undefined });
    }
    return res.status(200).json({ url: r.url + "?token=" + r.token, orden, total });
  }catch(e){
    console.error("crear-pago", e.message);
    return res.status(502).json({ error: "No se pudo iniciar el pago. Intenta de nuevo o paga por WhatsApp.", detalle: debug ? String(e.message).slice(0, 300) : undefined });
  }
};
