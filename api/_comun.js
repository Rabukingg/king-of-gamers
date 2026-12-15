// Utilidades compartidas por las funciones de pago (Mercado Pago, Checkout Pro).
// El token NUNCA va aquí: se guarda como variable de entorno (MP_ACCESS_TOKEN) en Vercel.
const PRODUCTOS_RESPALDO = require("./_productos.json");

const CONFIG = {
  envioCosto: 5990,          // igual que en index.html
  envioGratisDesde: 75000,   // igual que en index.html
  planillaCSV: process.env.PLANILLA_CSV ||
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSY6M-_NTup830MWAQQMEY7b-6QuJ3TsDqjCfU5BASzJVASbNkNOSPcmO683Gmw3tkxNuczjYzA0eIe/pub?gid=1997515309&single=true&output=csv",
};

const mpBase = () => process.env.MP_BASE_URL || "https://api.mercadopago.com";
function faltanClaves(){ return !process.env.MP_ACCESS_TOKEN; }

// Llama a la API de Mercado Pago. Si no responde JSON o trae error, lanza un mensaje con lo que pasó.
async function mp(ruta, opciones){
  const o = opciones || {};
  const headers = { "Authorization": "Bearer " + process.env.MP_ACCESS_TOKEN, "Accept": "application/json" };
  if(o.body){ headers["Content-Type"] = "application/json"; headers["X-Idempotency-Key"] = o.clave || String(Date.now()) + Math.random().toString(36).slice(2); }
  const r = await fetch(mpBase() + ruta, { method: o.metodo || (o.body ? "POST" : "GET"), headers, body: o.body ? JSON.stringify(o.body) : undefined, redirect: "manual" });
  const txt = await r.text();
  let j = null; try{ j = JSON.parse(txt); }catch(e){}
  if(!j || !r.ok){
    throw new Error(`MercadoPago ${ruta} -> HTTP ${r.status} (${r.headers.get("content-type") || "sin tipo"}): ` + (j ? JSON.stringify(j) : txt.replace(/\s+/g, " ").slice(0, 160)));
  }
  return j;
}
const mpPost = (ruta, body) => mp(ruta, { body });
const mpGet = ruta => mp(ruta);

function leerCSV(t){
  const filas = []; let f = [], c = "", q = false;
  for(let i = 0; i < t.length; i++){
    const ch = t[i];
    if(q){ if(ch === '"'){ if(t[i+1] === '"'){ c += '"'; i++; } else q = false; } else c += ch; }
    else if(ch === '"') q = true;
    else if(ch === ","){ f.push(c); c = ""; }
    else if(ch === "\n"){ f.push(c); filas.push(f); f = []; c = ""; }
    else if(ch !== "\r") c += ch;
  }
  if(c !== "" || f.length){ f.push(c); filas.push(f); }
  return filas;
}
const norm = x => String(x).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Productos con precio y stock reales: parte de la lista de respaldo y la planilla manda.
let cache = { t: 0, lista: null };
async function productos(){
  if(cache.lista && Date.now() - cache.t < 60000) return cache.lista;
  const lista = new Map(PRODUCTOS_RESPALDO.map(p => [p.id, { ...p }]));
  try{
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(CONFIG.planillaCSV, { signal: ctl.signal }); clearTimeout(to);
    if(r.ok){
      const filas = leerCSV(await r.text()); const cab = filas[0].map(norm);
      const iId = cab.findIndex(h => h.startsWith("id")), iPr = cab.findIndex(h => h.startsWith("precio")), iCa = cab.findIndex(h => h.startsWith("cantidad"));
      if(iId >= 0) filas.slice(1).forEach(f => {
        const p = lista.get(String(f[iId] || "").trim()); if(!p) return;
        if(iPr >= 0){ const v = parseInt(String(f[iPr] || "").replace(/\D/g, ""), 10); if(v > 0 && v < 10000000) p.precio = v; }
        if(iCa >= 0){ const c = String(f[iCa] || "").trim(); if(c === "") delete p.stock; else if(/^\d+$/.test(c)) p.stock = parseInt(c, 10); }
      });
    }
  }catch(e){ /* se queda con la lista de respaldo */ }
  cache = { t: Date.now(), lista };
  return lista;
}

// Código corto (máx. 30 caracteres, límite de Mercado Pago) que identifica un producto por su id.
const codigo = id => "P" + require("crypto").createHash("sha1").update(String(id)).digest("hex").slice(0, 12);

const sitio = req => process.env.SITE_URL || ("https://" + (req.headers["x-forwarded-host"] || req.headers.host));
const limpiar = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

async function leerBody(req){
  if(req.body && typeof req.body === "object") return req.body;
  const txt = typeof req.body === "string" ? req.body : await new Promise(res => { let d = ""; req.on("data", c => d += c); req.on("end", () => res(d)); });
  const tipo = String(req.headers["content-type"] || "");
  if(tipo.includes("json")){ try{ return JSON.parse(txt); }catch(e){ return {}; } }
  return Object.fromEntries(new URLSearchParams(txt));
}

// Descuenta stock en la planilla (vía Apps Script) cuando una order de Mercado Pago quedó pagada.
// El script anota cada orden para no descontarla dos veces, así que se puede llamar más de una vez sin problema.
async function descontarStock(o){
  const url = process.env.STOCK_SCRIPT_URL, clave = process.env.STOCK_CLAVE;
  if(!url || !clave || !o || o.status !== "processed" || !o.external_reference) return null;
  const lista = await productos();
  const porCodigo = new Map([...lista.values()].map(p => [codigo(p.id), p]));
  const items = (o.items || []).map(i => { const p = porCodigo.get(String(i.external_code)); return p ? { id: p.id, qty: Number(i.quantity) || 1 } : null; }).filter(Boolean);
  if(!items.length) return null;
  try{
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ clave, orden: o.external_reference, items }), signal: ctl.signal });
    clearTimeout(to);
    const t = await r.text(); console.log("stock", o.external_reference, t.slice(0, 300)); return t;
  }catch(e){ console.error("stock", e.message); return null; }
}

module.exports = { descontarStock, codigo, CONFIG, faltanClaves, mpPost, mpGet, productos, sitio, limpiar, leerBody };
