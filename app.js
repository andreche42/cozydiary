"use strict";
/* Cozy Diary — diario virtuale cozy.
   Tutti i dati restano nel browser (localStorage). Nessuna chiave API. */

const $ = (id) => document.getElementById(id);
const KEYS = {
  entries: "cozyDiary.entries.v1",
  character: "cozyDiary.character.v1",
  colors: "cozyDiary.colors.v1",
  reminders: "cozyDiary.reminders.v1",
};
const MOODS = {
  felice: "😊 Felice", tranquillo: "🌿 Tranquillo", innamorato: "💗 Innamorato",
  triste: "🌧️ Triste", stanco: "😴 Stanco", natalizio: "🎄 Natalizio",
};
const DEFAULT_COLORS = { primary: "#3a6bff", soft: "#dbeafe", bg: "#eef6ff", accent: "#ffd166" };

function load(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { toast("Spazio del browser pieno: prova con un'immagine più piccola."); return false; }
}
let toastTimer;
function toast(msg) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtDate(iso) {
  const d = new Date(iso + "T12:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/* ---------- Navigazione ---------- */
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});
function showView(name) {
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  if (name === "statistiche") renderStats();
}
$("btnWriteNow").addEventListener("click", () => {
  showView("diario");
  $("entryDate").value = todayISO();
  $("entryText").focus();
});

/* ---------- Colori ---------- */
let colors = { ...DEFAULT_COLORS, ...load(KEYS.colors, {}) };
function applyColors(c, persist = true) {
  colors = { ...DEFAULT_COLORS, ...c };
  const r = document.documentElement.style;
  r.setProperty("--primary", colors.primary);
  r.setProperty("--soft", colors.soft);
  r.setProperty("--bg", colors.bg);
  r.setProperty("--accent", colors.accent);
  $("colorPrimary").value = colors.primary;
  $("colorSoft").value = colors.soft;
  $("colorBg").value = colors.bg;
  $("colorAccent").value = colors.accent;
  $("palettePreview").innerHTML = [colors.primary, colors.soft, colors.bg, colors.accent]
    .map((col) => `<div style="background:${esc(col)}" title="${esc(col)}"></div>`).join("");
  if (persist) save(KEYS.colors, colors);
}
function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
function mix(hex, target, amount) { // amount 0..1 verso target
  const a = hexToRgb(hex), b = hexToRgb(target);
  return rgbToHex(a.r + (b.r - a.r) * amount, a.g + (b.g - a.g) * amount, a.b + (b.b - a.b) * amount);
}
function paletteFromPrimary(primary, accent) {
  return {
    primary,
    soft: mix(primary, "#ffffff", 0.78),
    bg: mix(primary, "#ffffff", 0.9),
    accent: accent || mix(primary, "#ffd166", 0.55),
  };
}
/* Estrae i colori dominanti da un'immagine con canvas */
function extractColors(img) {
  const canvas = document.createElement("canvas");
  const S = 64; canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  let data;
  try { data = ctx.getImageData(0, 0, S, S).data; } catch { return null; }
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 16) { // campiona 1 pixel su 4
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 200) continue;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const light = (max + min) / 510;
    if (light > 0.94 || light < 0.06) continue; // salta quasi bianco/nero
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const sat = max === 0 ? 0 : (max - min) / max;
    const cur = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0, score: 0 };
    cur.r += r; cur.g += g; cur.b += b; cur.n++;
    cur.score += 1 + sat * 2.2; // premia i colori vivaci
    buckets.set(key, cur);
  }
  const sorted = [...buckets.values()].sort((a, b) => b.score - a.score)
    .map((c) => rgbToHex(c.r / c.n, c.g / c.n, c.b / c.n));
  if (!sorted.length) return null;
  return paletteFromPrimary(sorted[0], sorted[1] || null);
}
$("btnApplyColors").addEventListener("click", () => {
  applyColors({
    primary: $("colorPrimary").value, soft: $("colorSoft").value,
    bg: $("colorBg").value, accent: $("colorAccent").value,
  });
  toast("Colori applicati 🎨");
});
$("btnResetColors").addEventListener("click", () => { applyColors(DEFAULT_COLORS); toast("Colori azzurro pastello ripristinati"); });
$("btnAutoColors").addEventListener("click", () => {
  const img = $("characterImg");
  if (!img.hidden && img.src) {
    const pal = extractColors(img);
    if (pal) { applyColors(pal); toast("Colori estratti dal personaggio 🌈"); return; }
  }
  if (character && character.palette) { applyColors(character.palette); toast("Colori del personaggio applicati 🌈"); return; }
  toast("Prima crea un personaggio, poi estraggo i suoi colori.");
});

/* ---------- Personaggio ---------- */
let character = load(KEYS.character, null); // {type:'image'|'svg', src?, svg?, name, palette?}
function renderCharacter() {
  const img = $("characterImg"), svgBox = $("characterSvg"), ph = $("characterPlaceholder");
  img.hidden = true; svgBox.hidden = true; ph.style.display = "none";
  if (!character) { ph.style.display = "flex"; }
  else if (character.type === "image") { img.src = character.src; img.hidden = false; }
  else if (character.type === "svg") { svgBox.innerHTML = character.svg; svgBox.hidden = false; }
  $("characterName").textContent = (character && character.name) || "Il tuo compagno di diario";
  if (character && character.name) $("charNameInput").value = character.name;
  const hour = new Date().getHours();
  $("characterGreeting").textContent =
    hour < 6 ? "È tardi... scriviamo due righe e poi a nanna? 🌙" :
    hour < 12 ? "Buongiorno! Come inizia la giornata?" :
    hour < 18 ? "Ciao! Scriviamo qualcosa di bello oggi?" :
    "Buonasera! Raccontami la tua giornata ✨";
}
$("btnSaveName").addEventListener("click", () => {
  const name = $("charNameInput").value.trim();
  character = { ...(character || { type: "none" }), name };
  if (character.type === "none") character = { name };
  save(KEYS.character, character); renderCharacter();
  toast(name ? `Ora si chiama ${name} 💗` : "Nome rimosso");
});
$("btnRemoveCharacter").addEventListener("click", () => {
  character = null; localStorage.removeItem(KEYS.character);
  $("charNameInput").value = ""; renderCharacter(); toast("Personaggio rimosso");
});

/* Modo 1: immagine caricata -> stile cozy + colori automatici */
$("imageUpload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("Scegli un file immagine."); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      // Ridimensiona a max 512px per non riempire localStorage
      const scale = Math.min(1, 512 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/jpeg", 0.85);
      const palette = extractColors(img);
      character = { type: "image", src, name: (character && character.name) || "", palette };
      if (!save(KEYS.character, character)) return;
      renderCharacter();
      if (palette) applyColors(palette);
      toast("Personaggio impostato e colori estratti dall'immagine 🌈");
      showView("diario");
    };
    img.onerror = () => toast("Non riesco a leggere questa immagine.");
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
  e.target.value = "";
});

/* Modo 2: descrizione -> avatar SVG originale generato dalle parole */
function avatarFromDescription(desc) {
  const t = " " + desc.toLowerCase() + " ";
  const has = (...words) => words.some((w) => t.includes(w));
  const hair = has("biond") ? "#f2c94c" : has("castan", "marrone") ? "#7a4a2b" :
    has("ner") ? "#2b2b3a" : has("ross") ? "#d96b43" : has("rosa") && has("capell") ? "#f7a8c4" :
    has("azzurr", "celeste") && has("capell") ? "#7fc4f0" : has("viola") && has("capell") ? "#b39ddb" : "#7a4a2b";
  const clothes = has("felpa rosa", "vestito rosa", "maglia rosa") ? "#f7a8c4" :
    has("verde") ? "#8fd0a8" : has("viola", "lilla") ? "#b39ddb" :
    has("giallo", "gialla") ? "#ffd166" : has("rosso", "rossa") ? "#f28b82" : "#7fc4f0";
  const skin = has("pelle scura", "scura") ? "#a06a42" : "#ffe0d1";
  const isCat = has("gatto", "gattina", "neko");
  const isBear = has("orso", "orsetto", "teddy");
  const isBunny = has("coniglio", "coniglietto", "bunny");
  const ears = isCat
    ? `<path d="M70 78 L58 34 L102 58 Z" fill="${hair}"/><path d="M170 78 L182 34 L138 58 Z" fill="${hair}"/>
       <path d="M72 68 L66 46 L90 58 Z" fill="#ffb6c9"/><path d="M168 68 L174 46 L150 58 Z" fill="#ffb6c9"/>`
    : isBear
    ? `<circle cx="66" cy="62" r="24" fill="${hair}"/><circle cx="174" cy="62" r="24" fill="${hair}"/>
       <circle cx="66" cy="62" r="11" fill="#ffb6c9"/><circle cx="174" cy="62" r="11" fill="#ffb6c9"/>`
    : isBunny
    ? `<ellipse cx="82" cy="34" rx="15" ry="34" fill="#ffffff"/><ellipse cx="158" cy="34" rx="15" ry="34" fill="#ffffff"/>
       <ellipse cx="82" cy="38" rx="7" ry="22" fill="#ffb6c9"/><ellipse cx="158" cy="38" rx="7" ry="22" fill="#ffb6c9"/>`
    : "";
  const bow = has("fiocco") ? `<g transform="translate(168 66)"><path d="M0 0 L-26 -14 L-26 14 Z" fill="#ff8fab"/><path d="M0 0 L26 -14 L26 14 Z" fill="#ff8fab"/><circle r="8" fill="#ff6b93"/></g>` : "";
  const crown = has("corona", "principessa", "principe")
    ? `<path d="M88 44 L98 18 L112 38 L120 14 L128 38 L142 18 L152 44 Z" fill="#ffd166" stroke="#e0a800" stroke-width="2"/>` : "";
  const headphones = has("cuffie", "musica", "dj")
    ? `<path d="M52 118 A68 68 0 0 1 188 118" fill="none" stroke="#3a6bff" stroke-width="11" stroke-linecap="round"/>
       <rect x="38" y="108" width="26" height="44" rx="12" fill="#7fc4f0"/><rect x="176" y="108" width="26" height="44" rx="12" fill="#7fc4f0"/>` : "";
  const glasses = has("occhiali")
    ? `<g fill="none" stroke="#334155" stroke-width="4"><circle cx="94" cy="118" r="19"/><circle cx="146" cy="118" r="19"/><path d="M113 118 H127"/></g>` : "";
  const star = has("stella")
    ? `<path d="M196 168 l5 12 13 1 -10 8 3 13 -11 -7 -11 7 3 -13 -10 -8 13 -1 Z" fill="#ffd166"/>` : "";
  const cheeks = has("guance", "rosa", "carin", "cozy") || true
    ? `<ellipse cx="78" cy="140" rx="13" ry="8" fill="#ff9db0" opacity=".75"/><ellipse cx="162" cy="140" rx="13" ry="8" fill="#ff9db0" opacity=".75"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="Avatar generato dalla descrizione">
    <rect width="240" height="240" fill="${mix(clothes, "#ffffff", 0.72)}"/>
    <circle cx="40" cy="46" r="16" fill="#ffffff" opacity=".7"/><circle cx="206" cy="38" r="12" fill="#ffffff" opacity=".7"/>
    ${ears}
    <path d="M52 240 Q56 186 120 182 Q184 186 188 240 Z" fill="${clothes}"/>
    <rect x="98" y="206" width="44" height="26" rx="10" fill="${mix(clothes, "#000000", 0.12)}"/>
    <circle cx="120" cy="116" r="66" fill="${skin}"/>
    <path d="M54 116 Q50 44 120 42 Q190 44 186 116 Q172 74 138 70 Q150 88 146 96 Q120 66 84 78 Q62 86 54 116 Z" fill="${hair}"/>
    <ellipse cx="94" cy="118" rx="6" ry="10" fill="#26303d"/><ellipse cx="146" cy="118" rx="6" ry="10" fill="#26303d"/>
    <circle cx="96" cy="114" r="2" fill="#fff"/><circle cx="148" cy="114" r="2" fill="#fff"/>
    ${cheeks}
    <path d="M108 144 Q120 154 132 144" fill="none" stroke="#26303d" stroke-width="4" stroke-linecap="round"/>
    ${glasses}${headphones}${bow}${crown}${star}
  </svg>`;
  return { svg, palette: paletteFromPrimary(clothes === "#7fc4f0" ? "#3a6bff" : clothes, "#ffd166") };
}
document.querySelectorAll("#descChips button").forEach((chip) => {
  chip.addEventListener("click", () => {
    const ta = $("charDescription");
    ta.value = (ta.value.trim() ? ta.value.trim() + ", " : "") + chip.textContent;
    ta.focus();
  });
});
$("btnGenerate").addEventListener("click", () => {
  const desc = $("charDescription").value.trim();
  if (!desc) { toast("Descrivi prima il personaggio ✏️"); $("charDescription").focus(); return; }
  const { svg, palette } = avatarFromDescription(desc);
  character = { type: "svg", svg, description: desc, name: (character && character.name) || "", palette };
  if (!save(KEYS.character, character)) return;
  renderCharacter(); applyColors(palette);
  toast("Personaggio creato dalla tua descrizione ✨");
  showView("diario");
});

/* ---------- Pagine di diario ---------- */
let entries = load(KEYS.entries, []);
let selectedMood = "tranquillo";
document.querySelectorAll("#moodPicker button").forEach((b) => {
  b.addEventListener("click", () => selectMood(b.dataset.mood));
});
function selectMood(mood) {
  selectedMood = mood;
  document.querySelectorAll("#moodPicker button").forEach((b) =>
    b.classList.toggle("selected", b.dataset.mood === mood));
}
function renderEntries() {
  const q = $("searchInput").value.trim().toLowerCase();
  const list = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .filter((e) => !q || [e.title, e.text, e.song, MOODS[e.mood] || ""].join(" ").toLowerCase().includes(q));
  $("entriesEmpty").style.display = list.length ? "none" : "block";
  $("entriesEmpty").textContent = entries.length
    ? "Nessuna pagina trovata con questa ricerca."
    : "Nessuna pagina ancora. La prima è la più bella da scrivere ✨";
  $("entriesList").innerHTML = list.map((e) => `
    <article class="entry">
      <h3>${esc(e.title || "Pagina senza titolo")}</h3>
      <div class="meta"><span>📅 ${esc(fmtDate(e.date))}</span><span>${esc(MOODS[e.mood] || "")}</span>
      ${e.song ? `<span>🎵 ${esc(e.song)}</span>` : ""}</div>
      <p>${esc(e.text)}</p>
      <div class="actions">
        <button data-edit="${esc(e.id)}">✏️ Modifica</button>
        <button data-del="${esc(e.id)}">🗑️ Elimina</button>
      </div>
    </article>`).join("");
  $("entriesList").querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => editEntry(b.dataset.edit)));
  $("entriesList").querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", () => deleteEntry(b.dataset.del)));
  renderQuickStats();
}
function streak() {
  const days = new Set(entries.map((e) => e.date));
  let n = 0; const d = new Date();
  if (!days.has(todayISO())) d.setDate(d.getDate() - 1);
  for (;;) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!days.has(iso)) break;
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
function topOf(values) {
  const counts = new Map();
  values.filter(Boolean).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || null;
}
function renderQuickStats() {
  $("statPages").textContent = entries.length;
  $("statStreak").textContent = streak();
  const top = topOf(entries.map((e) => e.mood));
  $("statMood").textContent = top ? (MOODS[top[0]] || top[0]) : "—";
}
function resetForm() {
  $("entryForm").reset();
  $("entryId").value = "";
  $("entryDate").value = todayISO();
  selectMood("tranquillo");
  $("formTitle").textContent = "Nuova pagina";
  $("btnCancelEdit").hidden = true;
}
function editEntry(id) {
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  $("entryId").value = e.id; $("entryDate").value = e.date;
  $("entryTitle").value = e.title || ""; $("entrySong").value = e.song || "";
  $("entryText").value = e.text; selectMood(e.mood || "tranquillo");
  $("formTitle").textContent = "Modifica pagina";
  $("btnCancelEdit").hidden = false;
  showView("diario"); $("entryText").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function deleteEntry(id) {
  const e = entries.find((x) => x.id === id);
  if (!confirm(`Eliminare la pagina "${(e && e.title) || "senza titolo"}"?`)) return;
  entries = entries.filter((x) => x.id !== id);
  save(KEYS.entries, entries); renderEntries(); toast("Pagina eliminata");
}
$("btnCancelEdit").addEventListener("click", resetForm);
$("searchInput").addEventListener("input", renderEntries);
$("entryForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const data = {
    date: $("entryDate").value || todayISO(),
    title: $("entryTitle").value.trim(),
    mood: selectedMood,
    song: $("entrySong").value.trim(),
    text: $("entryText").value.trim(),
  };
  if (!data.text) { toast("Scrivi qualcosa nella pagina ✏️"); return; }
  const id = $("entryId").value;
  if (id) {
    entries = entries.map((e) => (e.id === id ? { ...e, ...data } : e));
    toast("Pagina aggiornata 💾");
  } else {
    entries.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), createdAt: Date.now(), ...data });
    toast("Pagina salvata nel diario 📖");
  }
  save(KEYS.entries, entries);
  resetForm(); renderEntries();
});

/* ---------- Promemoria ---------- */
let reminders = load(KEYS.reminders, []);
function renderReminders() {
  const list = [...reminders].sort((a, b) => a.time.localeCompare(b.time));
  $("remindersEmpty").style.display = list.length ? "none" : "block";
  $("remindersList").innerHTML = list.map((r) => `
    <article class="entry">
      <h3>⏰ ${esc(r.time)}</h3>
      <p>${esc(r.message)}</p>
      <div class="actions">
        <button data-toggle="${esc(r.id)}">${r.enabled ? "🔕 Disattiva" : "🔔 Attiva"}</button>
        <button data-del-rem="${esc(r.id)}">🗑️ Elimina</button>
      </div>
      <div class="meta"><span>${r.enabled ? "Attivo ogni giorno" : "Disattivato"}</span></div>
    </article>`).join("");
  $("remindersList").querySelectorAll("[data-toggle]").forEach((b) =>
    b.addEventListener("click", () => {
      reminders = reminders.map((r) => r.id === b.dataset.toggle ? { ...r, enabled: !r.enabled } : r);
      save(KEYS.reminders, reminders); renderReminders();
    }));
  $("remindersList").querySelectorAll("[data-del-rem]").forEach((b) =>
    b.addEventListener("click", () => {
      reminders = reminders.filter((r) => r.id !== b.dataset.delRem);
      save(KEYS.reminders, reminders); renderReminders(); toast("Promemoria eliminato");
    }));
}
$("reminderForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  reminders.push({
    id: Date.now().toString(36),
    time: $("reminderTime").value,
    message: $("reminderMessage").value.trim() || "È ora di scrivere nel diario! 🧸",
    enabled: true, lastFired: "",
  });
  save(KEYS.reminders, reminders); renderReminders();
  toast("Promemoria aggiunto ⏰");
});
function updateNotifyStatus() {
  const el = $("notifyStatus");
  if (!("Notification" in window)) el.textContent = "Questo browser non supporta le notifiche: userò un avviso nella pagina.";
  else if (Notification.permission === "granted") el.textContent = "Notifiche attive ✅";
  else if (Notification.permission === "denied") el.textContent = "Notifiche bloccate nelle impostazioni del browser: userò un avviso nella pagina.";
  else el.textContent = "Notifiche non ancora attivate.";
}
$("btnNotifyPermission").addEventListener("click", async () => {
  if (!("Notification" in window)) { updateNotifyStatus(); return; }
  try { await Notification.requestPermission(); } catch { /* ignorato */ }
  updateNotifyStatus();
});
function fireReminder(r) {
  const title = "Cozy Diary 🧸";
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification(title, { body: r.message }); } catch { toast(r.message); }
  } else toast(r.message);
}
setInterval(() => {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  let changed = false;
  reminders.forEach((r) => {
    if (r.enabled && r.time === hhmm && r.lastFired !== todayISO()) {
      r.lastFired = todayISO(); changed = true; fireReminder(r);
    }
  });
  if (changed) save(KEYS.reminders, reminders);
}, 20000);

/* ---------- Statistiche ed export ---------- */
function renderStats() {
  const topMood = topOf(entries.map((e) => e.mood));
  const words = entries.reduce((n, e) => n + e.text.split(/\s+/).filter(Boolean).length, 0);
  const songs = entries.filter((e) => e.song).length;
  $("statsBox").innerHTML = [
    ["Pagine scritte", entries.length],
    ["Giorni di fila", streak()],
    ["Parole totali", words],
    ["Umore più frequente", topMood ? `${MOODS[topMood[0]] || topMood[0]} (${topMood[1]}×)` : "—"],
    ["Pagine con una canzone", songs],
    ["Promemoria attivi", reminders.filter((r) => r.enabled).length],
  ].map(([k, v]) => `<div class="stat-line"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("");
  const topSongs = [...new Map(entries.filter((e) => e.song)
    .reduce((m, e) => m.set(e.song, (m.get(e.song) || 0) + 1), new Map()))]
    .sort((a, b) => b[1] - a[1]).slice(0, 8);
  $("songsBox").innerHTML = topSongs.length
    ? topSongs.map(([s, n]) => `<div class="stat-line"><span>🎵 ${esc(s)}</span><strong>${n}×</strong></div>`).join("")
    : `<p class="empty">Segna la canzone nelle pagine e qui vedrai le tue preferite.</p>`;
}
$("btnExport").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ entries, reminders }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cozy-diary-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("importFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then((text) => {
    const data = JSON.parse(text);
    if (Array.isArray(data.entries)) entries = data.entries;
    if (Array.isArray(data.reminders)) reminders = data.reminders;
    save(KEYS.entries, entries); save(KEYS.reminders, reminders);
    renderEntries(); renderReminders(); toast("Backup importato ✅");
  }).catch(() => toast("File non valido."));
  e.target.value = "";
});

/* ---------- Avvio ---------- */
$("todayDate").textContent = fmtDate(todayISO());
applyColors(colors, false);
renderCharacter();
resetForm();
renderEntries();
renderReminders();
updateNotifyStatus();
