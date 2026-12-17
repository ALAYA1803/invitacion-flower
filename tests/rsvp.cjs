const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const rows = [];
let sheetExists = false;
let locked = false;
const sheet = {
  getLastRow: () => rows.length,
  setFrozenRows: count => assert.equal(count, 1),
  getRange(row, col, height, width) {
    return {
      setValues(values) {
        assert.equal(values.length, height);
        assert.equal(values[0].length, width);
        for (let i = 0; i < height; i++) {
          rows[row - 1 + i] = rows[row - 1 + i] || [];
          for (let j = 0; j < width; j++) rows[row - 1 + i][col - 1 + j] = values[i][j];
        }
      },
      getValues: () => rows.slice(row - 1, row - 1 + height).map(r => r.slice(col - 1, col - 1 + width)),
      createTextFinder(value) {
        return {
          matchEntireCell() { return this; },
          findNext: () => rows.slice(row - 1, row - 1 + height).some(r => r[col - 1] === value) ? {} : null
        };
      }
    };
  }
};
const context = vm.createContext({
  Date,
  PropertiesService: { getScriptProperties: () => ({ getProperty: key => key === "SHEET_ID" ? "test" : null }) },
  SpreadsheetApp: { openById: () => ({
    getSheetByName: () => sheetExists ? sheet : null,
    insertSheet: () => { sheetExists = true; return sheet; }
  }) },
  LockService: { getScriptLock: () => ({
    waitLock: () => { assert.equal(locked, false); locked = true; },
    tryLock: () => { if (locked) return false; locked = true; return true; },
    releaseLock: () => { assert.equal(locked, true); locked = false; }
  }) },
  ContentService: {
    MimeType: { JSON: "json" },
    createTextOutput: value => ({ value, setMimeType() { return this; } })
  }
});
vm.runInContext(fs.readFileSync("google-apps-script/Code.gs", "utf8"), context);
const send = data => JSON.parse(context.doPost({ parameter: { payload: JSON.stringify(data) } }).value);
const payload = { id: "12345678-1234-4123-8123-123456789abc", name: "=SUM(1,2)", attendance: "yes", count: 2, message: "@hola" };
context.setup();
assert.equal(rows.length, 1);
assert.equal(send(payload).ok, true);
assert.equal(rows.length, 2);
const receipt = context.doGet({ parameter: { receipt: payload.id, callback: "rsvpReceipt_" + payload.id.replace(/-/g, "") } }).value;
assert(receipt.includes('"ok":true'));
assert(!receipt.includes(payload.name));
assert.equal(context.doGet({ parameter: { receipt: payload.id, callback: "alert(1)" } }).value, '{"ok":false}');
assert.equal(rows[1][1], "'=SUM(1,2)");
assert.equal(rows[1][4], "'@hola");
assert.equal(rows[1][3], 2);
assert.equal(send(payload).ok, true);
assert.equal(rows.length, 2);
assert.equal(send({ ...payload, count: 6 }).ok, false);
assert.equal(send({ ...payload, name: "" }).ok, false);
assert.equal(send({ ...payload, attendance: "maybe" }).ok, false);
assert.equal(send({ ...payload, id: "bad" }).ok, false);
assert.equal(context.doPost({ parameter: { payload: "{" } }).value, '{"ok":false}');
assert.equal(locked, false);
console.log("OK: validación, protección de celdas y reintentos.");
