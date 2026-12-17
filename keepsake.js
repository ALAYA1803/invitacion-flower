"use strict";

// La imagen se compone en el navegador con los mismos dibujos de la invitación.
let keepsakeArtPromise;
function loadKeepsakeArt() {
  if (!keepsakeArtPromise) {
    const paths = {
      flags: "assets/papeleria/banderines.png",
      plaque: "assets/optimized/cartel-escarchado.png",
      marie: "assets/optimized/gatito-nuevo.png",
      balloons: "assets/optimized/balloons.png",
      flowers: "assets/optimized/flowers.png"
    };
    keepsakeArtPromise = Promise.all(Object.entries(paths).map(([key, src]) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve([key, image]);
      image.onerror = () => reject(new Error("No se pudo cargar la ilustración."));
      image.src = src;
    }))).then(entries => Object.fromEntries(entries)).catch(error => {
      keepsakeArtPromise = null;
      throw error;
    });
  }
  return keepsakeArtPromise;
}

function keepsakeRoundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function keepsakeImage(ctx, image, x, y, width, height) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

function keepsakeLines(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of String(text).trim().split(/\s+/)) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const character of Array.from(word)) {
      if (line && ctx.measureText(line + character).width > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function keepsakeText(ctx, text, x, y, width, height, size, minSize, font, color) {
  let lines;
  let current = size;
  do {
    ctx.font = current + "px " + font;
    lines = keepsakeLines(ctx, text, width);
    if (lines.length * current * 1.2 <= height || current <= minSize) break;
    current -= 2;
  } while (true);
  const maxLines = Math.max(1, Math.floor(height / (current * 1.2)));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(last + "…").width > width) last = Array.from(last).slice(0, -1).join("");
    lines[maxLines - 1] = last + "…";
  }
  ctx.fillStyle = color;
  const lineHeight = current * 1.2;
  lines.forEach((line, index) => {
    ctx.fillText(line, x, y + (index - (lines.length - 1) / 2) * lineHeight);
  });
}

async function createInvitationKeepsake({ recipient, host, date, time, venue, address }) {
  const [art] = await Promise.all([
    loadKeepsakeArt(),
    document.fonts ? document.fonts.load('64px "Lilita One"').catch(() => []) : Promise.resolve()
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear la imagen.");
  const berry = "#a83d76";
  const ink = "#713955";
  const display = '"Lilita One", "Trebuchet MS", sans-serif';
  const body = '"Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f8cde0";
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = "#f6c3db";
  ctx.lineWidth = 24;
  for (let x = -1350; x < 1080; x += 62) {
    ctx.beginPath();
    ctx.moveTo(x, 1350);
    ctx.lineTo(x + 1350, 0);
    ctx.stroke();
  }
  keepsakeRoundRect(ctx, 32, 32, 1016, 1286, 30);
  ctx.fillStyle = "#fff0f6";
  ctx.fill();
  ctx.strokeStyle = "#b85c8b";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.save();
  keepsakeRoundRect(ctx, 44, 44, 992, 1262, 22);
  ctx.clip();
  ctx.fillStyle = "#fff9fc";
  for (let y = 70; y < 1300; y += 48) {
    for (let x = 70 + (Math.round(y / 48) % 2) * 24; x < 1030; x += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  keepsakeRoundRect(ctx, 48, 48, 984, 1254, 20);
  ctx.strokeStyle = "#cf76a1";
  ctx.lineWidth = 3;
  ctx.stroke();
  keepsakeImage(ctx, art.flags, 130, 68, 820, 125);
  keepsakeText(ctx, "¡Te invito a festejar mi cumpleaños!", 540, 220, 870, 44, 34, 26, body, ink);

  keepsakeImage(ctx, art.plaque, 85, 262, 510, 260);
  keepsakeText(ctx, "Mis 30", 340, 341, 400, 83, 68, 56, display, berry);
  keepsakeText(ctx, "añitos", 340, 419, 400, 83, 68, 56, display, berry);
  keepsakeText(ctx, host, 340, 553, 420, 60, 48, 30, display, berry);
  keepsakeImage(ctx, art.balloons, 550, 244, 105, 150);
  keepsakeImage(ctx, art.marie, 642, 238, 326, 340);
  keepsakeImage(ctx, art.flowers, 875, 494, 92, 80);

  keepsakeRoundRect(ctx, 100, 614, 880, 195, 18);
  ctx.fillStyle = "#fff5f9";
  ctx.fill();
  ctx.strokeStyle = "#cb80a6";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
  keepsakeText(ctx, "INVITACIÓN PARA", 540, 649, 780, 35, 25, 22, body, berry);
  keepsakeText(ctx, recipient, 540, 734, 790, 126, 50, 30, display, ink);

  keepsakeRoundRect(ctx, 100, 840, 880, 349, 18);
  ctx.fillStyle = "#fff6dc";
  ctx.fill();
  ctx.strokeStyle = "#b85c8b";
  ctx.lineWidth = 4;
  ctx.stroke();
  keepsakeText(ctx, "Fecha", 320, 878, 390, 38, 27, 22, display, berry);
  keepsakeText(ctx, date, 320, 927, 395, 62, 32, 24, body, ink);
  keepsakeText(ctx, "Hora", 760, 878, 350, 38, 27, 22, display, berry);
  keepsakeText(ctx, time, 760, 927, 350, 62, 32, 24, body, ink);
  ctx.beginPath();
  ctx.moveTo(135, 972);
  ctx.lineTo(945, 972);
  ctx.strokeStyle = "#cf76a1";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  keepsakeText(ctx, venue || "Lugar", 540, 1009, 780, 43, 32, 24, display, berry);
  keepsakeText(ctx, address, 540, 1096, 770, 118, 32, 24, body, ink);
  keepsakeText(ctx, "Con cariño, " + host + " ♡", 540, 1250, 760, 68, 42, 30, display, berry);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se pudo guardar la imagen.")), "image/png");
  });
}
