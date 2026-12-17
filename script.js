"use strict";
const cfg = window.EVENT_CONFIG || {};
const $ = id => document.getElementById(id);
const parseDate = value => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};
const start = parseDate(cfg.dateTime);
const endCandidate = parseDate(cfg.endDateTime);
const end = start && endCandidate && endCandidate > start ? endCandidate : null;
const dateFormat = new Intl.DateTimeFormat("es-PE", {
  day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima"
});
const timeFormat = new Intl.DateTimeFormat("es-PE", {
  hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Lima"
});
const event = {
  date: cfg.dateLabel || (start ? dateFormat.format(start) : "Por confirmar"),
  time: cfg.timeLabel || (start ? timeFormat.format(start) : "Por confirmar"),
  venue: cfg.venue || "Por confirmar",
  address: cfg.address || "La dirección se compartirá pronto."
};
document.querySelectorAll("[data-event]").forEach(el => { el.textContent = event[el.dataset.event]; });
if (cfg.dressCode) {
  $("dressCode").hidden = false;
  $("dressCode").textContent = "Vestimenta: " + cfg.dressCode;
}
const mapTarget = cfg.mapUrl || (cfg.address
  ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(cfg.address) : "");
if (mapTarget) {
  try {
    const url = new URL(mapTarget);
    if (url.protocol === "https:") {
      $("mapLink").href = url.href;
      $("mapLink").hidden = false;
    }
  } catch {}
}
if (cfg.address) {
  $("copyAddress").hidden = false;
  $("copyAddress").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cfg.address);
      $("copyFeedback").textContent = "¡Dirección copiada!";
    } catch {
      $("copyFeedback").textContent = "Copia esta dirección: " + cfg.address;
    }
  });
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
if ("IntersectionObserver" in window) {
  const pawObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        pawObserver.unobserve(entry.target);
      }
    });
  });
  pawObserver.observe(document.querySelector(".page-turn"));
}
let opening = false;
function openInvitation() {
  if (opening) return;
  opening = true;
  $("openButton").disabled = true;
  $("envelopeButton").disabled = true;
  $("envelopeButton").classList.add("opening-now");
  if (!reducedMotion) setTimeout(celebrate, 650);
  setTimeout(() => {
    $("invitation").hidden = false;
    document.body.classList.remove("is-closed");
    window.scrollTo({ top: 0, behavior: "instant" });
    $("opening").classList.add("fade-out");
    setTimeout(() => {
      $("opening").hidden = true;
      $("hero-heading").focus({ preventScroll: true });
    }, reducedMotion ? 0 : 450);
  }, reducedMotion ? 0 : 1350);
}
$("openButton").addEventListener("click", openInvitation);
$("envelopeButton").addEventListener("click", openInvitation);
$("replayButton").addEventListener("click", () => {
  opening = false;
  $("opening").hidden = false;
  $("opening").classList.remove("fade-out");
  $("envelopeButton").classList.remove("opening-now");
  $("openButton").disabled = false;
  $("envelopeButton").disabled = false;
  $("invitation").hidden = true;
  document.body.classList.add("is-closed");
  window.scrollTo({ top: 0, behavior: "instant" });
  $("envelopeButton").focus({ preventScroll: true });
});

function updateCountdown() {
  if (!start) return;
  const total = Math.max(0, Math.floor((start.getTime() - Date.now()) / 1000));
  const values = [Math.floor(total / 86400), Math.floor(total / 3600) % 24,
    Math.floor(total / 60) % 60, total % 60];
  ["days", "hours", "minutes", "seconds"].forEach((id, i) => {
    $(id).textContent = String(values[i]).padStart(2, "0");
  });
  $("countdownNote").textContent = total > 0 ? "¡Te espero con mucho cariño!" : "¡Llegó el gran día!";
}
updateCountdown();
if (start) setInterval(updateCountdown, 1000);

document.querySelectorAll('[name="attendance"]').forEach(input => {
  input.addEventListener("change", () => {
    $("guestCountWrap").hidden = document.querySelector('[name="attendance"]:checked')?.value !== "yes";
  });
});
function celebrate() {
  if (reducedMotion) return;
  for (let i = 0; i < 20; i++) {
    const piece = document.createElement("img");
    piece.src = i === 0 ? "assets/papeleria/confeti-papel.png"
      : i % 3 ? "assets/decorations/hearts.png" : "assets/decorations/sparkles.png";
    piece.alt = "";
    piece.className = i === 0 ? "confetti paper-confetti" : "confetti";
    piece.style.setProperty("--dx", (Math.random() - .5) * Math.min(560, innerWidth) + "px");
    piece.style.setProperty("--dy", (-70 - Math.random() * 300) + "px");
    piece.style.setProperty("--rot", Math.round((Math.random() - .5) * 400) + "deg");
    document.body.append(piece);
    setTimeout(() => piece.remove(), 1800);
  }
}
const calendarStamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
const calendarTitle = "Mis 30 añitos — " + (cfg.name || "Flor");
const calendarLocation = [cfg.venue, cfg.address].filter(Boolean).join(", ");
if (start) {
  const params = new URLSearchParams({
    action: "TEMPLATE", text: calendarTitle,
    dates: calendarStamp(start) + "/" + calendarStamp(end || start),
    details: "¡Cumpleaños de " + (cfg.name || "Flor") + "!",
    location: calendarLocation
  });
  $("calendarLink").href = "https://calendar.google.com/calendar/render?" + params;
}
const endpointConfigured = Boolean(cfg.rsvpEndpoint);
$("formPrivacy").hidden = !endpointConfigured;
let rsvpPending = false;
let lastSubmission = null;
let keepsakeRecipient = "";
let keepsakeUrl = null;
let keepsakeFile = null;
function prepareKeepsake(name) {
  keepsakeRecipient = name;
  $("keepsakeStatus").textContent = "";
}
function canShareKeepsake(file) {
  try {
    return Boolean(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
  } catch { return false; }
}
$("saveInvitation").addEventListener("click", async () => {
  if (!keepsakeRecipient) return;
  const recipient = keepsakeRecipient;
  const button = $("saveInvitation");
  button.disabled = true;
  $("keepsakeStatus").textContent = "Preparando tu invitación…";
  try {
    const blob = await createInvitationKeepsake({
      recipient, host: cfg.name || "Flor", date: event.date, time: event.time,
      venue: event.venue, address: event.address
    });
    if (!$("replyDialog").open || recipient !== keepsakeRecipient) return;
    const slug = recipient.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "invitado";
    const filename = "invitacion-flor-" + slug + ".png";
    if (keepsakeUrl) URL.revokeObjectURL(keepsakeUrl);
    keepsakeUrl = URL.createObjectURL(blob);
    keepsakeFile = typeof File === "function" ? new File([blob], filename, { type: "image/png" }) : null;
    $("keepsakePreview").src = keepsakeUrl;
    $("keepsakePreview").alt = "Invitación de " + (cfg.name || "Flor") + " para " + recipient;
    $("downloadInvitation").href = keepsakeUrl;
    $("downloadInvitation").download = filename;
    $("shareInvitation").hidden = !canShareKeepsake(keepsakeFile);
    $("shareStatus").textContent = "";
    $("keepsakeDialog").showModal();
  } catch {
    $("keepsakeStatus").textContent = location.protocol === "file:"
      ? "Abre la invitación desde su enlace web para guardar la imagen."
      : "No pudimos crear la imagen. Inténtalo de nuevo.";
  } finally {
    if ($("keepsakeStatus").textContent === "Preparando tu invitación…") $("keepsakeStatus").textContent = "";
    button.disabled = false;
  }
});
$("shareInvitation").addEventListener("click", async () => {
  if (!canShareKeepsake(keepsakeFile)) return;
  try {
    await navigator.share({ files: [keepsakeFile] });
  } catch (error) {
    if (error.name !== "AbortError") $("shareStatus").textContent = "No se pudo compartir. Puedes descargar la imagen.";
  }
});
$("closeKeepsake").addEventListener("click", () => $("keepsakeDialog").close());
$("keepsakeDialog").addEventListener("close", () => {
  const url = keepsakeUrl;
  keepsakeUrl = null;
  keepsakeFile = null;
  $("keepsakePreview").removeAttribute("src");
  $("downloadInvitation").removeAttribute("href");
  if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function submissionId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
function validEndpoint(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "script.google.com" &&
      /^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) && !url.username && !url.password;
  } catch { return false; }
}
function checkReceipt(id) {
  return new Promise((resolve, reject) => {
    const callback = "rsvpReceipt_" + id.replace(/-/g, "");
    const script = document.createElement("script");
    const url = new URL(cfg.rsvpEndpoint);
    url.searchParams.set("receipt", id);
    url.searchParams.set("callback", callback);
    url.searchParams.set("_", String(Date.now()));
    const cleanup = () => {
      clearTimeout(timer);
      script.remove();
      delete window[callback];
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error("Comprobante sin respuesta")); }, 8000);
    window[callback] = result => {
      cleanup();
      resolve(result && result.ok === true && result.id === id);
    };
    script.onerror = () => { cleanup(); reject(new Error("Comprobante no disponible")); };
    script.src = url.href;
    document.head.append(script);
  });
}
async function saveRsvp(details) {
  const fingerprint = JSON.stringify(details);
  if (!lastSubmission || lastSubmission.fingerprint !== fingerprint) {
    lastSubmission = { fingerprint, id: submissionId() };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    let response;
    try {
      response = await fetch(cfg.rsvpEndpoint, {
        method: "POST",
        body: new URLSearchParams({ payload: JSON.stringify({ ...details, id: lastSubmission.id }) }),
        signal: controller.signal
      });
    } catch (error) {
      // Si el navegador bloquea la respuesta entre dominios, comprueba el ID.
      // El comprobante no incluye nombres ni mensajes.
      if (error.name === "TypeError" || error.name === "AbortError") {
        if (await checkReceipt(lastSubmission.id)) return;
      }
      throw error;
    }
    if (!response.ok) throw new Error("Respuesta HTTP inválida");
    const result = await response.json();
    if (result.ok !== true || result.id !== lastSubmission.id) throw new Error("Envío sin confirmar");
  } finally {
    clearTimeout(timeout);
  }
}
$("rsvpForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (rsvpPending) return;
  const name = $("guestName").value.trim();
  const attendance = document.querySelector('[name="attendance"]:checked')?.value;
  if (!name || !attendance) {
    $("formStatus").textContent = "Completa tu nombre y elige si podrás venir.";
    return;
  }
  const message = $("guestMessage").value.trim();
  const firstName = name.split(/\s+/)[0];
  const summary = ["¡Hola " + (cfg.name || "Flor") + "!", "Soy " + name + ".",
    attendance === "yes" ? "Confirmo mi asistencia a tus 30 añitos." : "Esta vez no podré acompañarte.",
    attendance === "yes" ? "Personas en total: " + $("guestCount").value : "",
    message ? "Mensajito: " + message : ""].filter(Boolean).join("\n");
  $("replySummary").textContent = summary;
  if (endpointConfigured) {
    if (!validEndpoint(cfg.rsvpEndpoint)) {
      $("formStatus").textContent = "La confirmación todavía no está configurada. Avísale a Flor.";
      return;
    }
    const fields = $("rsvpForm").querySelectorAll("input, select, textarea, button[type=submit]");
    rsvpPending = true;
    fields.forEach(field => { field.disabled = true; });
    $("formStatus").textContent = "Enviando tu respuesta…";
    try {
      await saveRsvp({ name, attendance, count: attendance === "yes" ? Number($("guestCount").value) : 0, message });
      $("replyTitle").textContent = attendance === "yes"
        ? "¡Nos vemos en la fiesta, " + firstName + "!"
        : "¡Gracias por avisarme, " + firstName + "!";
      $("replyExplanation").textContent = attendance === "yes"
        ? "Tu asistencia quedó confirmada. ¡Te espero para celebrar mis 30 añitos!"
        : "Tu respuesta quedó guardada. Qué pena que esta vez no puedas acompañarme. ¡Espero que nos veamos pronto!";
      $("sendWhatsApp").hidden = true;
      $("calendarActions").hidden = !start || attendance !== "yes";
      $("formStatus").textContent = "Respuesta guardada.";
      prepareKeepsake(name);
      $("replyDialog").showModal();
      if (attendance === "yes") celebrate();
    } catch {
      $("formStatus").textContent = "No pudimos verificar el envío. Intenta de nuevo con los mismos datos para evitar duplicados.";
    } finally {
      fields.forEach(field => { field.disabled = false; });
      rsvpPending = false;
    }
    return;
  }
  const phone = String(cfg.whatsapp || "").replace(/\D/g, "");
  const ready = /^\d{8,15}$/.test(phone);
  $("sendWhatsApp").hidden = !ready;
  $("calendarActions").hidden = !start || attendance !== "yes";
  $("replyTitle").textContent = attendance === "yes"
    ? "Tu confirmación está lista, " + firstName
    : "Tu respuesta está lista, " + firstName;
  $("replyExplanation").textContent = ready
    ? "Abre WhatsApp y pulsa Enviar para hacer llegar tu respuesta."
    : "El número de WhatsApp aún no está configurado. Tu respuesta no se ha enviado.";
  if (ready) $("sendWhatsApp").href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(summary);
  else $("sendWhatsApp").removeAttribute("href");
  $("formStatus").textContent = "";
  prepareKeepsake(name);
  $("replyDialog").showModal();
  if (attendance === "yes") celebrate();
});
$("closeDialog").addEventListener("click", () => $("replyDialog").close());
