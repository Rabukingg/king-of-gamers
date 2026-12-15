// Utilidades compartidas por las funciones de pago (Flow).
// Las claves NUNCA van aquí: se guardan como variables de entorno en Vercel.
const crypto = require("crypto");
const PRODUCTOS_RESPALDO = require("./_productos.json");

const CONFIG = {
  envioCosto: 5990,          // igual que en index.html
  envioGratisDesde: 75000,   // igual que en index.html
  planillaCSV: process.env.PLANILLA_CSV ||
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSY6M-_NTup830MWAQQMEY7b-6QuJ3TsDqjCfU5BASzJVASbNkNOSPcmO683Gmw3tkxNuczjYzA0eIe/pub?gid=1997515309&single=true&output=csv",
};

const UA = "Mozilla/5.0 (compatible; KingOfGamersTCG/1.0; +https://king-of-gamers-gamma.vercel.app)";
const flowBase = () => process.env.FLOW_BASE_URL ||
  (process.env.FLOW_ENV === "production" ? "https://www.flow.cl/api" : "https://sandbox.flow.cl/api");

function firmar(params){
  const texto = Object.keys(params).sort().map(k => k + params[k]).join("");
  return crypto.createHmac("sha256", process.env.FLOW_SECRET_KEY || "").update(texto).digest("hex");
}
function faltanClaves(){ return !process.env.FLOW_API_KEY || !process.env.FLOW_SECRET_KEY; }

// Lee la respuesta de Flow. Si no es JSON o trae error, lanza un mensaje con lo que pasó (estado, tipo y un trozo del texto).
async function leerRespuesta(r, ruta){
  const txt = await r.text();
  let j = null; try{ j = JSON.parse(txt); }catch(e){}
  if(!j || !r.ok){
    const loc = r.headers.get("location");
    throw new Error(`Flow ${ruta} -> HTTP ${r.status}${loc ? " redirige a " + loc : ""} (${r.headers.get("content-type") || "sin tipo"}) en ${flowBase()}: ` + (j ? JSON.stringify(j) : txt.replace(/\s+/g, " ").slice(0, 160)));
  }
  return j;
}

async function flowPost(ruta, params){
  const p = { apiKey: process.env.FLOW_API_KEY, ...params };
  p.s = firmar(p);
  const r = await fetch(flowBase() + ruta, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json", "User-Agent": UA }, body: new URLSearchParams(p).toString() });
  return leerRespuesta(r, ruta);
}
async function flowGet(ruta, params){
  const p = { apiKey: process.env.FLOW_API_KEY, ...params };
  p.s = firmar(p);
  const r = await fetch(flowBase() + ruta + "?" + new URLSearchParams(p).toString(), { redirect: "manual", headers: { "Accept": "application/json", "User-Agent": UA } });
  return leerRespuesta(r, ruta);
}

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

const sitio = req => process.env.SITE_URL || ("https://" + (req.headers["x-forwarded-host"] || req.headers.host));
const limpiar = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

async function leerBody(req){
  if(req.body && typeof req.body === "object") return req.body;
  const txt = typeof req.body === "string" ? req.body : await new Promise(res => { let d = ""; req.on("data", c => d += c); req.on("end", () => res(d)); });
  const tipo = String(req.headers["content-type"] || "");
  if(tipo.includes("json")){ try{ return JSON.parse(txt); }catch(e){ return {}; } }
  return Object.fromEntries(new URLSearchParams(txt));
}

module.exports = { CONFIG, firmar, faltanClaves, flowPost, flowGet, productos, sitio, limpiar, leerBody };
