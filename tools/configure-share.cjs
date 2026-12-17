// Configure the static Open Graph tags after choosing the public Pages URL.
const fs = require("node:fs");
const path = require("node:path");
const { parseArgs } = require("node:util");
const root = path.resolve(__dirname, "..");
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    title: { type: "string" }, description: { type: "string" },
    image: { type: "string", default: "assets/papeleria/portada-social.png" },
    alt: { type: "string" }, "dry-run": { type: "boolean", default: false }
  }
});
if (positionals.length !== 1) {
  throw new Error("Uso: node tools/configure-share.cjs https://usuario.github.io/repositorio/ [--title texto] [--description texto] [--image archivo.png] [--alt texto]");
}
const url = new URL(positionals[0]);
if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
  throw new Error("Usa la URL HTTPS pública, sin parámetros ni fragmentos.");
}
if (!url.pathname.endsWith("/")) url.pathname += "/";
const imagePath = values.image.replace(/\\/g, "/");
const file = path.resolve(root, imagePath);
const relative = path.relative(root, file);
if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("La imagen debe estar en el proyecto.");
const png = fs.readFileSync(file);
if (png.length < 24 || png.toString("hex", 0, 8) !== "89504e470d0a1a0a") {
  throw new Error("La imagen debe ser un archivo PNG válido.");
}
const publicImage = new URL(relative.split(path.sep).map(encodeURIComponent).join("/"), url).href;
const escape = value => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;")
  .replace(/</g, "&lt;").replace(/>/g, "&gt;");
const htmlPath = path.join(root, "index.html");
let html = fs.readFileSync(htmlPath, "utf8");
function setMeta(property, value) {
  const pattern = new RegExp('<meta property="' + property + '"[^>]*>');
  const tag = '<meta property="' + property + '" content="' + escape(value) + '">';
  if (pattern.test(html)) html = html.replace(pattern, () => tag);
  else html = html.replace('<meta property="og:type" content="website">', match => match + "\n  " + tag);
}
setMeta("og:url", url.href);
setMeta("og:image", publicImage);
setMeta("og:image:type", "image/png");
setMeta("og:image:width", png.readUInt32BE(16));
setMeta("og:image:height", png.readUInt32BE(20));
if (values.title) setMeta("og:title", values.title);
if (values.description) setMeta("og:description", values.description);
if (values.alt) setMeta("og:image:alt", values.alt);
if (values["dry-run"]) console.log(html.match(/<head>[\s\S]*?<\/head>/)[0]);
else {
  fs.writeFileSync(htmlPath, html);
  console.log("Vista previa configurada para " + url.href);
}
