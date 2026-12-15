// Crea el cobro en Mercado Pago (Checkout Pro, API de Orders). El total se recalcula AQUÍ con los precios de la planilla:
// lo que mande el navegador (precios o total) se ignora.
const { codigo, CONFIG, faltanClaves, mpPost, productos, sitio, limpiar, leerBody } = require("./_comun");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if(req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  if(faltanClaves()) return res.status(503).json({ error: "El pago en línea todavía no está configurado." });
  let debug = false;
  try{
    const b = await leerBody(req); debug = b.debug === true;
    const lista = await productos();
    const items = Array.isArray(b.items) ? b.items.slice(0, 40) : [];
    let sub = 0; const partes = []; const lineasMP = [];
    for(const it of items){
      const p = lista.get(String(it.id)); const q = Math.floor(Number(it.qty));
      if(!p || !(q >= 1) || q > 99) return res.status(400).json({ error: "Hay un producto inválido en el carrito." });
      if(p.stock !== undefined && q > p.stock) return res.status(409).json({ error: `Ya no hay stock suficiente de “${p.nombre}”.` });
      sub += p.precio * q; partes.push(p.id + ":" + q);
      lineasMP.push({ external_code: codigo(p.id), title: String(p.nombre).slice(0, 120), quantity: q, unit_price: String(p.precio) });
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

    if(envio) lineasMP.push({ external_code: "envio", title: "Envío a domicilio", quantity: 1, unit_price: String(envio) });

    const orden = "KOG-" + Date.now().toString(36).toUpperCase();
    const base = sitio(req);
    // API de Orders (reemplaza a la de Preferencias, que Mercado Pago va a descontinuar).
    const r = await mpPost("/v1/orders", {
      type: "online", processing_mode: "manual", total_amount: String(total), external_reference: orden,
      description: "Pedido " + orden + " - King of Gamers",
      payer: { email, first_name: nombre },
      items: lineasMP,
      config: { online: { success_url: base + "/api/retorno", failure_url: base + "/api/retorno", pending_url: base + "/api/retorno", auto_return: "approved" } },
    });
    if(!r.checkout_url){
      console.error("crear-pago: respuesta sin checkout_url", JSON.stringify(r).slice(0, 400));
      return res.status(502).json({ error: "No se pudo iniciar el pago. Intenta de nuevo.", detalle: debug ? JSON.stringify(r).slice(0, 300) : undefined });
    }
    // Los datos de entrega no viajan a Mercado Pago: la tienda los guarda en el navegador del cliente para armar el aviso por WhatsApp.
    return res.status(200).json({ url: r.checkout_url, orden, orderId: r.id, total, pedido: { nombre, modo: envia ? "envio" : "retiro", dir, comuna, region, nota: limpiar(b.nota, 120) } });
  }catch(e){
    console.error("crear-pago", e.message);
    return res.status(502).json({ error: "No se pudo iniciar el pago. Intenta de nuevo o paga por WhatsApp.", detalle: debug ? String(e.message).slice(0, 300) : undefined });
  }
};
