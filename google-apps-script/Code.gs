// Configura SHEET_ID en las propiedades del script antes de ejecutar setup.
const HEADERS = ["Fecha", "Nombre", "Asistencia", "Personas", "Mensajito", "ID de envío"];

function setup() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    getRsvpSheet();
  } finally {
    lock.releaseLock();
  }
}

function getRsvpSheet() {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty("SHEET_ID");
  if (!id) throw new Error("Falta SHEET_ID.");
  const book = SpreadsheetApp.openById(id);
  const name = properties.getProperty("SHEET_NAME") || "RSVP";
  const sheet = book.getSheetByName(name) || book.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    const existing = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (HEADERS.some((header, index) => existing[index] !== header)) {
      throw new Error("La hoja de destino tiene encabezados diferentes.");
    }
  }
  return sheet;
}

function safeCell(value) {
  // Evita que el texto de un invitado se interprete como fórmula.
  return /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
}

function respond(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

// Solo confirma si existe un ID aleatorio. Nunca devuelve datos de invitados.
function doGet(e) {
  const id = e && e.parameter && e.parameter.receipt;
  const callback = e && e.parameter && e.parameter.callback;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
      typeof callback !== "string" || !/^rsvpReceipt_[0-9a-f]{32}$/i.test(callback)) {
    return respond({ ok: false });
  }
  let found = false;
  try {
    const properties = PropertiesService.getScriptProperties();
    const book = SpreadsheetApp.openById(properties.getProperty("SHEET_ID"));
    const sheet = book.getSheetByName(properties.getProperty("SHEET_NAME") || "RSVP");
    const lastRow = sheet && sheet.getLastRow();
    found = Boolean(lastRow > 1 && sheet.getRange(2, 6, lastRow - 1, 1)
      .createTextFinder(id).matchEntireCell(true).findNext());
  } catch (error) {
    found = false;
  }
  return ContentService.createTextOutput(callback + "(" + JSON.stringify({ ok: found, id }) + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function doPost(e) {
  let data;
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (typeof raw !== "string" || raw.length > 3000) return respond({ ok: false });
    data = JSON.parse(raw);
  } catch (error) {
    return respond({ ok: false });
  }
  if (!data || typeof data.name !== "string" || typeof data.message !== "string" ||
      typeof data.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id)) {
    return respond({ ok: false });
  }
  const name = data.name.trim();
  const message = data.message.trim();
  const count = data.attendance === "yes" ? Number(data.count) : 0;
  if (!name || name.length > 100 || message.length > 300 ||
      !["yes", "no"].includes(data.attendance) ||
      (data.attendance === "yes" && (!Number.isInteger(count) || count < 1 || count > 5))) {
    return respond({ ok: false });
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return respond({ ok: false });
  try {
    const sheet = getRsvpSheet();
    const lastRow = sheet.getLastRow();
    const existing = lastRow > 1 && sheet.getRange(2, 6, lastRow - 1, 1)
      .createTextFinder(data.id).matchEntireCell(true).findNext();
    if (!existing) {
      sheet.getRange(lastRow + 1, 1, 1, HEADERS.length).setValues([[
        new Date(), safeCell(name), data.attendance === "yes" ? "Sí" : "No",
        count, safeCell(message), data.id
      ]]);
    }
    return respond({ ok: true, id: data.id });
  } catch (error) {
    return respond({ ok: false });
  } finally {
    lock.releaseLock();
  }
}
