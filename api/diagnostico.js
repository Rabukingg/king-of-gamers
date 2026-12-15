// Prueba de conexión con Flow (sin claves, sin datos de clientes). Sirve para saber en qué región corre
// el servidor y qué responde Flow. Se puede borrar cuando el pago esté funcionando.
const UA = "Mozilla/5.0 (compatible; KingOfGamersTCG/1.0; +https://king-of-gamers-gamma.vercel.app)";

async function probar(nombre, url, opciones){
  try{
    const r = await fetch(url, { redirect: "manual", ...opciones });
    const txt = (await r.text()).replace(/\s+/g, " ").slice(0, 120);
    return { nombre, http: r.status, tipo: r.headers.get("content-type"), redirige: r.headers.get("location"), texto: txt };
  }catch(e){ return { nombre, error: String(e.message).slice(0, 120) }; }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const h = { "Accept": "application/json", "User-Agent": UA };
  const resultados = await Promise.all([
    probar("sandbox GET getStatus (con UA)", "https://sandbox.flow.cl/api/payment/getStatus?apiKey=x&token=x&s=x", { headers: h }),
    probar("sandbox GET getStatus (sin UA)", "https://sandbox.flow.cl/api/payment/getStatus?apiKey=x&token=x&s=x", {}),
    probar("sandbox POST create (con UA)", "https://sandbox.flow.cl/api/payment/create", { method: "POST", headers: { ...h, "Content-Type": "application/x-www-form-urlencoded" }, body: "apiKey=x&s=x" }),
    probar("produccion GET getStatus (con UA)", "https://www.flow.cl/api/payment/getStatus?apiKey=x&token=x&s=x", { headers: h }),
  ]);
  res.status(200).json({ region: process.env.VERCEL_REGION || null, entorno: process.env.FLOW_ENV || null, hayClaves: !!(process.env.FLOW_API_KEY && process.env.FLOW_SECRET_KEY), resultados });
};
