// Browser checks and screenshots using the installed Edge or Chrome.
// Set BROWSER_PATH to use another Chromium browser.
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { strict: assert } = require("node:assert");
const { createServer } = require("../tools/serve.cjs");
const root = path.resolve(__dirname, "..");
const screenshots = path.join(__dirname, "screenshots");
const candidates = [
  process.env.BROWSER_PATH, process.env.CHROMIUM_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
  "/usr/bin/chromium", "/usr/bin/google-chrome"
];
const browserPath = candidates.find(p => p && fs.existsSync(p));
if (!browserPath) throw new Error("Define BROWSER_PATH con la ruta de Edge, Chrome o Chromium.");
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function pngAssets(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? pngAssets(full) : entry.name.endsWith(".png") ? [full] : [];
  });
}
async function until(fn, label, timeout = 15000) {
  const limit = Date.now() + timeout;
  while (Date.now() < limit) {
    try { const result = await fn(); if (result) return result; } catch {}
    await delay(100);
  }
  throw new Error("Tiempo agotado: " + label);
}
async function main() {
  fs.mkdirSync(screenshots, { recursive: true });
  const profile = fs.mkdtempSync(path.join(__dirname, ".browser-profile-"));
  const server = createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  let browser, socket;
  try {
    browser = spawn(browserPath, [
      "--headless=new", "--disable-background-networking", "--disable-component-update",
      "--disable-sync", "--no-first-run", "--no-default-browser-check",
      "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"
    ], { windowsHide: true, stdio: "ignore" });
    const port = await until(() => {
      const file = path.join(profile, "DevToolsActivePort");
      return fs.existsSync(file) && Number(fs.readFileSync(file, "utf8").split("\n")[0]);
    }, "inicio del navegador");
    const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
    socket = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let next = 0;
    const pending = new Map(), errors = [];
    socket.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id) {
        const task = pending.get(msg.id);
        if (!task) return;
        pending.delete(msg.id);
        if (msg.error) task.reject(new Error(msg.error.message)); else task.resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        errors.push(msg.params.args.map(arg => arg.value || arg.description).join(" "));
      }
    };
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
      return result.result.value;
    }
    async function navigate(url) {
      await send("Page.navigate", { url });
      await until(() => evaluate("location.href === " + JSON.stringify(url) + " && document.readyState === 'complete'"), url);
      await evaluate("document.fonts.ready.then(() => true)");
    }
    async function screenshot(name, width, height) {
      const result = await send("Page.captureScreenshot", {
        format: "png", captureBeyondViewport: true, fromSurface: true,
        clip: { x: 0, y: 0, width, height, scale: 1 }
      });
      fs.writeFileSync(path.join(screenshots, name + ".png"), Buffer.from(result.data, "base64"));
    }
    async function clickElement(id) {
      const rect = await evaluate(`(() => {
        const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", ...rect, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...rect, button: "left", clickCount: 1 });
    }
    await send("Page.enable");
    await send("Runtime.enable");
    // Las pruebas del diseño nunca deben enviar datos a la hoja real.
    const offlineConfig = await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      let offlineConfig;
      Object.defineProperty(window, "EVENT_CONFIG", { configurable: true,
        get() { return offlineConfig; },
        set(value) { offlineConfig = { ...value, rsvpEndpoint: "" }; }
      });` });
    for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
      const height = width <= 640 ? 844 : 900;
      await send("Emulation.setDeviceMetricsOverride", {
        width, height, deviceScaleFactor: 1, mobile: width <= 640
      });
      await navigate(base + "/");
      assert(await evaluate("!document.getElementById('opening').hidden"));
      assert(await evaluate("document.querySelector('.opening-copy h1').textContent.includes('¡Tienes una invitación')"));
      assert(await evaluate("!document.querySelector('.opening-copy .print-label')"));
      assert(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
      const label = width === 390 ? "movil" : width === 1440 ? "escritorio" : "";
      if (label) await screenshot("sobre-" + label, width, height);
      await clickElement("envelopeButton");
      if (width === 1440) {
        await delay(850);
        await screenshot("sobre-abriendose-escritorio", width, height);
      }
      await until(() => evaluate("document.getElementById('opening').hidden"), "apertura");
      await until(() => evaluate("!document.querySelector('.confetti')"), "fin del confeti");
      assert(await evaluate("!document.getElementById('invitation').hidden"));
      assert(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
      assert(await evaluate("document.querySelector('.closing-marie').getBoundingClientRect().width <= 155"));
      assert.equal(await evaluate("document.querySelector('.celebrant').textContent"), "Flor");
      assert(await evaluate("document.querySelector('.stage-marie').getAttribute('src').includes('gatito-nuevo.png')"));
      assert(await evaluate("document.querySelector('.memory-copy').textContent.includes('Porque crecer es inevitable, pero nunca dejamos de llevar un niño dentro. 🎈💕')"));
      assert(await evaluate("document.getElementById('days').textContent !== '--'"));
      assert(await evaluate("document.querySelector('[data-event=time]').textContent.includes('4:00') && document.querySelector('[data-event=time]').textContent.includes('p')"));
      assert(await evaluate("document.getElementById('calendarLink').href.includes('20261219T210000Z')"));
      assert.equal(await evaluate("document.querySelector('.address-line').textContent"), "Mercedes Gallagher de Parks 377, San Miguel 15087");
      assert.equal(await evaluate("document.getElementById('mapLink').href"), "https://maps.app.goo.gl/rHdzSXd5c4XNAt5H8");
      assert(await evaluate(`(() => {
        const section = document.querySelector('.location').getBoundingClientRect();
        const card = document.querySelector('.address-paper').getBoundingClientRect();
        const cat = document.querySelector('.location-marie').getBoundingClientRect();
        const center = r => r.left + r.width / 2;
        return Math.abs(center(section) - center(card)) < 1 && Math.abs(center(section) - center(cat)) < 1;
      })()`));
      if (width > 640) {
        assert(await evaluate("document.querySelector('.memory-bow').getBoundingClientRect().top >= document.querySelector('.memory-marie').getBoundingClientRect().bottom"));
        assert(await evaluate("document.querySelector('.memory .scene-flags').getBoundingClientRect().bottom <= document.querySelector('.memory h2').getBoundingClientRect().top"));
      }
      const broken = await evaluate("Array.from(document.images).filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth).map(i => i.src)");
      assert.deepEqual(broken, []);
      if (label) {
        await screenshot("tarjeta-" + label, width, height);
        await evaluate("Promise.all(Array.from(document.images, i => { i.loading='eager'; return i.decode().catch(() => {}); })).then(() => true)");
        const size = await send("Page.getLayoutMetrics");
        await screenshot("invitacion-" + label, width, Math.ceil(size.cssContentSize.height));
        const location = await evaluate("(() => { const r = document.querySelector('.location').getBoundingClientRect(); return { y: r.top + scrollY, height: r.height }; })()");
        const crop = await send("Page.captureScreenshot", {
          format: "png", captureBeyondViewport: true, fromSurface: true,
          clip: { x: 0, y: Math.max(0, Math.floor(location.y) - 12), width, height: Math.ceil(location.height) + 24, scale: 1 }
        });
        fs.writeFileSync(path.join(screenshots, "ubicacion-" + label + ".png"), Buffer.from(crop.data, "base64"));
      }
      await evaluate(`document.getElementById('guestName').value='Invitado de prueba';
        document.querySelector('[name=attendance][value=yes]').click();
        document.getElementById('rsvpForm').requestSubmit(); true`);
      assert(await evaluate("document.getElementById('replyDialog').open"));
      assert(await evaluate("document.getElementById('replyExplanation').textContent.includes('no se ha enviado')"));
      await evaluate("document.getElementById('replyDialog').close(); document.getElementById('replayButton').click(); true");
      assert(await evaluate("!document.getElementById('opening').hidden"));
    }
    const transparent = pngAssets(path.join(root, "assets"))
      .filter(file => !["papel-lunares.png", "borde-impreso.png", "portada-social.png"].includes(path.basename(file)))
      .map(file => "/" + path.relative(root, file).split(path.sep).join("/"));
    const invalid = await evaluate(`(async () => {
      const invalid = [];
      for (const src of ${JSON.stringify(transparent)}) {
        const image = new Image(); image.src = src;
        try {
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const context = canvas.getContext("2d"); context.drawImage(image, 0, 0);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let clear = false, visible = false;
          for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] === 0) clear = true;
            if (pixels[i] > 0) visible = true;
            if (clear && visible) break;
          }
          if (!clear || !visible) invalid.push(src);
        } catch { invalid.push(src); }
      }
      return invalid;
    })()`);
    assert.deepEqual(invalid, []);
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: offlineConfig.identifier });
    const override = await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      let testConfig;
      Object.defineProperty(window, "EVENT_CONFIG", { configurable: true,
        get() { return testConfig; },
        set(value) { testConfig = { ...value, dateTime: "2030-01-16T16:00:00-05:00",
          endDateTime: "2030-01-16T18:00:00-05:00", venue: "Lugar de prueba",
          address: "Dirección de prueba", mapUrl: "https://www.google.com/maps/search/?api=1&query=Prueba", whatsapp: "51900000000",
          rsvpEndpoint: location.search.includes("sheet-test") ? "https://script.google.com/macros/s/test/exec" : "" }; }
      });
      window.rsvpTestPayloads = [];
      const originalFetch = window.fetch.bind(window);
      window.fetch = (url, options) => {
        if (url !== "https://script.google.com/macros/s/test/exec") return originalFetch(url, options);
        const data = JSON.parse(options.body.get("payload"));
        window.rsvpTestPayloads.push(data);
        if (location.search.includes("receipt-test")) return Promise.reject(new TypeError("CORS simulado"));
        if (window.rsvpTestPayloads.length === 1 && !location.search.includes("no-test")) return Promise.reject(new Error("Fallo simulado"));
        return Promise.resolve(new Response(JSON.stringify({ ok: true, id: data.id }), { status: 200 }));
      };
      const append = Element.prototype.append;
      Element.prototype.append = function(...nodes) {
        const node = nodes[0];
        if (this.tagName === "HEAD" && node && node.tagName === "SCRIPT" && node.src.startsWith("https://script.google.com/")) {
          const url = new URL(node.src);
          queueMicrotask(() => window[url.searchParams.get("callback")]({ ok: true, id: url.searchParams.get("receipt") }));
          return;
        }
        append.apply(this, nodes);
      };` });
    await navigate(base + "/?configured-test");
    assert((await evaluate("document.getElementById('days').textContent")) !== "--");
    assert((await evaluate("document.getElementById('mapLink').href")).includes("google.com/maps"));
    assert((await evaluate("document.getElementById('calendarLink').href")).includes("20300116T210000Z"));
    await evaluate(`document.getElementById('guestName').value='Invitado de prueba';
      document.querySelector('[name=attendance][value=yes]').click();
      document.getElementById('rsvpForm').requestSubmit(); true`);
    assert((await evaluate("document.getElementById('sendWhatsApp').href")).startsWith("https://wa.me/51900000000?"));
    assert(await evaluate("document.getElementById('replyDialog').open"));
    await navigate(base + "/?sheet-test");
    await evaluate(`document.getElementById('guestName').value='Invitado de prueba';
      document.querySelector('[name=attendance][value=yes]').click();
      document.getElementById('rsvpForm').requestSubmit(); true`);
    await delay(150);
    assert((await evaluate("document.getElementById('formStatus').textContent")).includes("No pudimos verificar"));
    await evaluate("document.getElementById('rsvpForm').requestSubmit(); true");
    await delay(150);
    assert(await evaluate("document.getElementById('replyDialog').open"));
    assert.equal(await evaluate("document.getElementById('replyTitle').textContent"), "¡Nos vemos en la fiesta, Invitado!");
    assert(await evaluate("!document.getElementById('calendarActions').hidden"));
    assert(await evaluate("!document.getElementById('downloadIcs')"));
    assert(await evaluate("window.rsvpTestPayloads.length === 2 && window.rsvpTestPayloads[0].id === window.rsvpTestPayloads[1].id"));
    await evaluate("document.getElementById('saveInvitation').click(); true");
    await until(() => evaluate("document.getElementById('keepsakeDialog').open"), "imagen personalizada");
    assert.equal(await evaluate("document.getElementById('downloadInvitation').download"), "invitacion-flor-invitado-de-prueba.png");
    assert(await evaluate("document.getElementById('keepsakePreview').alt.includes('Invitado de prueba')"));
    await evaluate("document.getElementById('keepsakePreview').decode().then(() => true)");
    assert(await evaluate("document.getElementById('keepsakePreview').naturalWidth === 1080 && document.getElementById('keepsakePreview').naturalHeight === 1350"));
    const imageData = await evaluate("fetch(document.getElementById('downloadInvitation').href).then(r => r.blob()).then(blob => new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(blob); }))");
    const imageBytes = Buffer.from(imageData, "base64");
    assert.equal(imageBytes.toString("hex", 0, 8), "89504e470d0a1a0a");
    fs.writeFileSync(path.join(screenshots, "recuerdo-personalizado.png"), imageBytes);
    await evaluate("document.getElementById('closeKeepsake').click(); true");
    assert(await evaluate("document.getElementById('replyDialog').open && !document.getElementById('keepsakeDialog').open"));
    await navigate(base + "/?sheet-test&no-test");
    await evaluate("document.getElementById('guestName').value='Rodrigo Pérez'; document.querySelector('[name=attendance][value=no]').click(); document.getElementById('guestMessage').value='Un abrazo'; document.getElementById('rsvpForm').requestSubmit(); true");
    await delay(150);
    assert(await evaluate("document.getElementById('replyDialog').open"));
    assert.equal(await evaluate("document.getElementById('replyTitle').textContent"), "¡Gracias por avisarme, Rodrigo!");
    assert(await evaluate("document.getElementById('replyExplanation').textContent.includes('no puedas acompañarme')"));
    assert(await evaluate("document.getElementById('calendarActions').hidden && !document.querySelector('.confetti')"));
    assert(await evaluate("window.rsvpTestPayloads[0].attendance === 'no' && window.rsvpTestPayloads[0].count === 0"));
    await evaluate("document.getElementById('saveInvitation').click(); true");
    await until(() => evaluate("document.getElementById('keepsakeDialog').open"), "recuerdo sin asistencia");
    assert.equal(await evaluate("document.getElementById('downloadInvitation').download"), "invitacion-flor-rodrigo-perez.png");
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await evaluate("document.getElementById('keepsakePreview').decode().then(() => true)");
    assert(await evaluate("document.getElementById('keepsakeDialog').getBoundingClientRect().width <= innerWidth"));
    await screenshot("recuerdo-vista-movil", 390, 844);
    await evaluate("document.getElementById('closeKeepsake').click(); true");
    await navigate(base + "/?sheet-test&receipt-test");
    await evaluate(`document.getElementById('guestName').value='Invitado de prueba';
      document.querySelector('[name=attendance][value=yes]').click();
      document.getElementById('rsvpForm').requestSubmit(); true`);
    await delay(150);
    assert(await evaluate("document.getElementById('replyDialog').open"));
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: override.identifier });
    // Solo se ejecuta con autorización explícita. Crea una fila real de prueba.
    if (process.env.LIVE_RSVP_TEST === "1") {
      const id = require("node:crypto").randomUUID();
      console.log("ID de la fila de prueba real:", id);
      await navigate(base + "/?live-rsvp-test");
      await evaluate(`Object.defineProperty(crypto, "randomUUID", { value: () => "${id}", configurable: true });
        document.getElementById("guestName").value = "Prueba técnica navegador Codex";
        document.querySelector("[name=attendance][value=no]").click();
        document.getElementById("guestMessage").value = "Prueba de conexión, se puede borrar.";
        document.getElementById("rsvpForm").requestSubmit(); true`);
      await until(() => evaluate("document.getElementById('replyDialog').open || document.getElementById('formStatus').textContent.includes('No pudimos verificar')"), "envío real", 45000);
      assert.equal(await evaluate("document.getElementById('replyTitle').textContent"), "¡Gracias por avisarme, Prueba!");
      console.log("OK: envío real confirmado por el navegador. Retirar la fila de prueba por ID.");
    }
    await send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
    await navigate(base + "/tools/social-preview.html");
    const preview = await send("Page.captureScreenshot", {
      format: "png", fromSurface: true, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 }
    });
    fs.writeFileSync(path.join(root, "assets/papeleria/portada-social.png"), Buffer.from(preview.data, "base64"));
    assert.deepEqual(errors, []);
    console.log("OK: 7 anchos, apertura, imágenes, formulario, calendario, mapa, repetición y capturas.");
    await send("Browser.close").catch(() => {});
  } catch (error) {
    console.error("Falló una comprobación del navegador.", error);
    throw error;
  } finally {
    if (socket) socket.close();
    if (browser && !browser.killed) browser.kill();
    await new Promise(resolve => server.close(resolve));
    // Only remove the temporary profile created directly beneath this test directory.
    const target = path.resolve(profile);
    assert(path.dirname(target) === path.resolve(__dirname) && path.basename(target).startsWith(".browser-profile-"));
    await delay(400);
    try {
      fs.rmSync(target, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
    } catch (error) {
      console.warn("No se pudo retirar el perfil temporal del navegador:", error.message);
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
