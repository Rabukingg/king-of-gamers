// Script de la planilla "Stock King of Gamers" (Extensiones → Apps Script).
// Recibe desde la tienda los productos de un pago aprobado y resta la Cantidad.
// Anota cada orden en la pestaña "Pagos procesados" (solo el número de orden y la fecha) para no descontar dos veces.

const CLAVE = "PEGA_AQUI_TU_CLAVE";   // la misma que STOCK_CLAVE en Vercel

function doPost(e){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const d = JSON.parse(e.postData.contents);
    if(d.clave !== CLAVE) return salida({ ok: false, error: "clave incorrecta" });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let reg = ss.getSheetByName("Pagos procesados");
    if(!reg){ reg = ss.insertSheet("Pagos procesados"); reg.appendRow(["Orden", "Fecha"]); }
    const ordenes = reg.getRange(1, 1, reg.getLastRow(), 1).getValues().map(f => String(f[0]));
    if(ordenes.indexOf(String(d.orden)) >= 0) return salida({ ok: true, repetido: true });

    const hoja = ss.getSheets().filter(s => s.getSheetId() === 1997515309)[0] || ss.getSheetByName("Stock");
    const datos = hoja.getDataRange().getValues();
    const cab = datos[0].map(h => String(h).toLowerCase().trim());
    const iId = cab.findIndex(h => h.indexOf("id") === 0);
    const iCa = cab.findIndex(h => h.indexOf("cantidad") === 0);
    const cambios = [];
    (d.items || []).forEach(it => {
      for(let r = 1; r < datos.length; r++){
        if(String(datos[r][iId]).trim() !== String(it.id)) continue;
        const actual = datos[r][iCa];
        if(actual === "" || actual === null){ cambios.push(it.id + ": sin límite"); break; }
        const nuevo = Math.max(0, Number(actual) - Number(it.qty));
        hoja.getRange(r + 1, iCa + 1).setValue(nuevo);
        cambios.push(it.id + ": " + actual + " → " + nuevo);
        break;
      }
    });
    reg.appendRow([d.orden, new Date()]);
    return salida({ ok: true, cambios });
  }catch(err){
    return salida({ ok: false, error: String(err) });
  }finally{
    lock.releaseLock();
  }
}

function salida(o){
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
