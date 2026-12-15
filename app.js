"use strict";
/* GTA 6 Mission Tracker — zero-dependency static app.
   Data comes from data/data.js (generated from data/*.json by scripts/sync-data.mjs)
   so the page works from file:// as well as GitHub Pages.
   Fresh state is 0%: nothing is done until the user marks it. */
const DATA = window.GTA6_DATA;
const MISSIONS = DATA.missions.missions;
const CHAPTERS = DATA.missions.chapters;
const GATES = DATA.warnings.gates;
const byId = new Map(MISSIONS.map(m => [m.id, m]));
const gateById = new Map(GATES.map(g => [g.id, g]));
const KEY = "gta6-tracker-progress-v1";

let progress = load();
function load() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    if (p && Array.isArray(p.done)) return { done: p.done, checklist: p.checklist || {}, history: p.history || [], markers: p.markers || [] };
  } catch (e) { /* fresh state */ }
  return { done: [], checklist: {}, history: [], markers: [] };
}
function save() { localStorage.setItem(KEY, JSON.stringify(progress)); }
const isDone = id => progress.done.includes(id);
function setDone(id, done) {
  progress.done = done ? [...new Set([...progress.done, id])]
                       : progress.done.filter(x => x !== id);
  save(); render();
}
const mainMissions = MISSIONS.filter(m => m.countsAsMain);
const doneMain = () => mainMissions.filter(m => isDone(m.id)).length;
const nextMission = () => MISSIONS.find(m => m.countsAsMain && !isDone(m.id)) || null;
function nearestGate() {
  const next = nextMission();
  if (!next) return null;
  return GATES.map(g => ({ gate: g, mission: byId.get(g.triggerMissionId) }))
    .filter(x => x.mission && !isDone(x.mission.id) && x.mission.order >= next.order)
    .sort((a, b) => a.mission.order - b.mission.order)[0] || null;
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function missionRow(m) {
  const gate = m.gate ? gateById.get(m.gate) : null;
  return `<li class="${isDone(m.id) ? "done" : ""}">
    <input type="checkbox" data-mission="${m.id}" ${isDone(m.id) ? "checked" : ""}
      aria-label="Mark ${esc(m.name)} done">
    <span class="name">${m.mainOrder ? m.mainOrder + ". " : ""}${esc(m.name)}
      ${gate ? `<span class="tag">⚠ ${esc(gate.severity.replaceAll("-", " "))}</span>` : ""}
      ${!m.countsAsMain ? `<span class="tag opt">${esc(m.type)}</span>` : ""}
      ${m.notes ? `<br><span class="meta" style="white-space:normal">${esc(m.notes)}</span>` : ""}
      ${m.best_way?.length ? `<details class="bestway"><summary>Best way</summary><ul>${m.best_way.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>` : ""}
    </span>
    <span class="meta">${esc(m.character || "")}</span>
    <button class="small" data-upto="${m.id}" title="Mark this and everything before it done">✓ up to here</button>
  </li>`;
}

function renderSummary() {
  const total = mainMissions.length, done = doneMain();
  const pct = total ? Math.round(done / total * 100) : 0;
  document.getElementById("summary").innerHTML =
    `<span class="chip"><b>${done} / ${total}</b> main missions (${pct}%)</span>` +
    CHAPTERS.map(c => {
      const ms = mainMissions.filter(m => m.chapter === c.number);
      const d = ms.filter(m => isDone(m.id)).length;
      return `<span class="chip">Ch ${c.number}: ${d}/${ms.length}</span>`;
    }).join("");
  const ng = nearestGate(), banner = document.getElementById("gate-banner");
  if (ng) {
    const away = mainMissions.filter(m => !isDone(m.id) && m.order < ng.mission.order).length;
    banner.hidden = false;
    banner.innerHTML = `⚠ <b>Next gate: ${esc(ng.mission.name)}</b> (Chapter ${ng.gate.chapter})` +
      (away === 0 ? " — this is your next main mission. Read the warning before starting it."
                  : ` — ${away} main mission${away === 1 ? "" : "s"} away.`) +
      ` <button class="small" id="banner-open">Open warning</button>`;
    document.getElementById("banner-open").onclick = () => showTab("warnings");
  } else banner.hidden = true;
}

function renderNext() {
  const next = nextMission();
  const upcoming = MISSIONS.filter(m => !isDone(m.id)).slice(0, 6);
  document.getElementById("next-up").innerHTML = next ? `
    <div class="card"><h2>Next up: ${esc(next.name)}</h2>
      <p class="hint">Chapter ${next.chapter} — ${esc(next.chapterName)}${next.character ? " · Play as " + esc(next.character) : ""}</p>
      <div class="progress"><div style="width:${Math.round(doneMain() / mainMissions.length * 100)}%"></div></div>
      <p class="hint">${doneMain()} of ${mainMissions.length} main missions done.</p>
      ${next.best_way?.length ? `<h3>Best way</h3><ul>${next.best_way.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    </div>
    <div class="card"><h3>Coming up</h3><ul class="missions">${upcoming.map(missionRow).join("")}</ul></div>`
    : `<div class="card"><h2>Story complete 🎉</h2><p class="hint">All ${mainMissions.length} main missions marked done.</p></div>`;
  const sel = document.getElementById("bulk-select");
  sel.innerHTML = MISSIONS.map(m =>
    `<option value="${m.id}">${m.mainOrder ? m.mainOrder + ". " : ""}${esc(m.name)} (Ch ${m.chapter})</option>`).join("");
}

function renderMissions() {
  const q = document.getElementById("search").value.trim().toLowerCase();
  const ch = document.getElementById("filter-chapter").value;
  const st = document.getElementById("filter-status").value;
  const match = m =>
    (!q || m.name.toLowerCase().includes(q)) &&
    (!ch || m.chapter === Number(ch)) &&
    (!st || (st === "done" && isDone(m.id)) || (st === "todo" && !isDone(m.id)) ||
            (st === "gate" && m.gate) || (st === "optional" && !m.countsAsMain));
  document.getElementById("mission-list").innerHTML = CHAPTERS.map(c => {
    const ms = MISSIONS.filter(m => m.chapter === c.number && match(m));
    if (!ms.length) return "";
    const all = mainMissions.filter(m => m.chapter === c.number);
    const d = all.filter(m => isDone(m.id)).length;
    return `<details class="card" ${q || ch || st ? "open" : ""}>
      <summary>Chapter ${c.number}: ${esc(c.name)} — ${d}/${all.length} main done</summary>
      <div class="progress"><div style="width:${Math.round(d / all.length * 100)}%"></div></div>
      <ul class="missions">${ms.map(missionRow).join("")}</ul></details>`;
  }).join("") || `<p class="hint">No missions match.</p>`;
}

function renderWarnings() {
  document.getElementById("warning-list").innerHTML = GATES.map(g => {
    const trigger = byId.get(g.triggerMissionId);
    const passed = trigger && isDone(trigger.id);
    return `<details class="card ${passed ? "gate-passed" : ""}" ${!passed && nearestGate()?.gate.id === g.id ? "open" : ""}>
      <summary><span class="sev">${esc(g.severity.replaceAll("-", " "))}</span><br>
      ${esc(g.title)} ${passed ? "— passed ✓" : ""}</summary>
      <p><b>Trigger:</b> ${esc(g.trigger)}</p>
      ${g.lost?.length ? `<p><b>You lose:</b></p><ul>${g.lost.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${g.kept?.length ? `<p><b>You keep:</b> ${g.kept.map(esc).join("; ")}.</p>` : ""}
      <h3>Before you advance</h3>
      ${g.checklist.map(item => {
        const key = g.id + ":" + item.id, done = !!progress.checklist[key];
        return `<label class="check ${done ? "done" : ""}">
          <input type="checkbox" data-check="${key}" ${done ? "checked" : ""}><span>${esc(item.text)}</span></label>`;
      }).join("")}
      ${g.missables?.length ? `<h3>Missables &amp; deadlines</h3><ul>${
        g.missables.map(x => `<li><b>${esc(x.name)}</b> — ${esc(x.deadline)}${x.note ? ". " + esc(x.note) : ""}</li>`).join("")}</ul>` : ""}
      ${g.disagreements?.length ? `<p class="hint">Guides disagree: ${g.disagreements.map(esc).join(" ")}</p>` : ""}
    </details>`;
  }).join("");
}

function render() { renderSummary(); renderNext(); renderMissions(); renderWarnings(); }

function showTab(name) {
  document.querySelectorAll(".tabs button").forEach(b =>
    b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  ["next", "missions", "warnings", "photos"].forEach(t =>
    document.getElementById("tab-" + t).hidden = t !== name);
}
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab));
document.addEventListener("change", e => {
  if (e.target.dataset.mission) setDone(e.target.dataset.mission, e.target.checked);
  if (e.target.dataset.check) {
    progress.checklist[e.target.dataset.check] = e.target.checked; save(); renderWarnings();
  }
});
document.addEventListener("click", e => {
  const id = e.target.dataset?.upto;
  if (!id) return;
  const upto = byId.get(id).order;
  progress.done = [...new Set([...progress.done,
    ...MISSIONS.filter(m => m.order <= upto).map(m => m.id)])];
  save(); render();
});
["search", "filter-chapter", "filter-status"].forEach(id =>
  document.getElementById(id).addEventListener("input", renderMissions));
document.getElementById("filter-chapter").innerHTML +=
  CHAPTERS.map(c => `<option value="${c.number}">Chapter ${c.number}: ${esc(c.name)}</option>`).join("");
document.getElementById("bulk-apply").onclick = () => {
  const id = document.getElementById("bulk-select").value;
  const upto = byId.get(id).order;
  progress.done = MISSIONS.filter(m => m.order <= upto).map(m => m.id);
  save(); render();
  document.getElementById("io-msg").textContent = `Marked everything up to ${byId.get(id).name} done.`;
};
document.getElementById("export").onclick = () => {
  const payload = { schemaVersion: 1, game: "Grand Theft Auto VI",
    done: progress.done, checklist: progress.checklist, history: progress.history, markers: progress.markers,
    exportedAt: new Date().toISOString() };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  a.download = "gta6-progress.json"; a.click(); URL.revokeObjectURL(a.href);
};
document.getElementById("import").onchange = async e => {
  const msg = document.getElementById("io-msg");
  try {
    const p = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(p.done)) throw new Error("missing done[]");
    progress = { done: p.done.filter(id => byId.has(id)), checklist: p.checklist || {}, history: p.history || [], markers: p.markers || [] };
    save(); render(); msg.textContent = `Imported ${progress.done.length} completed missions.`;
  } catch (err) { msg.textContent = "Import failed: " + err.message; }
};
document.getElementById("reset").onclick = () => {
  if (confirm("Reset all progress to 0%?")) { progress = { done: [], checklist: {}, history: [], markers: [] }; save(); render(); renderPhotos(); }
};
render();

/* ---- Photos / Map tab -------------------------------------------------
   Photos live only in this browser's IndexedDB (downscaled JPEG).
   No OCR: the user reads numbers off the photo and confirms before apply.
   Markers + history live in progress (localStorage) and in JSON export. */
const idb = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const req = indexedDB.open("gta6-tracker-photos", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("photos");
      req.onsuccess = () => { this.db = req.result; res(this.db); };
      req.onerror = () => rej(req.error);
    });
  },
  async put(key, blob) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").put(blob, key);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
  async get(key) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const req = db.transaction("photos").objectStore("photos").get(key);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  },
};
async function downscale(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise(res => canvas.toBlob(res, "image/jpeg", 0.82));
}
async function handlePhoto(input, key, imgEl) {
  const file = input.files[0];
  if (!file) return;
  const blob = await downscale(file);
  await idb.put(key, blob);
  imgEl.src = URL.createObjectURL(blob);
  imgEl.hidden = false;
  if (key === "map") document.getElementById("map-wrap").hidden = false;
}
let pendingPin = null, editingMarker = null;
const PIN_TYPES = ["Story mission", "Side job", "Shop", "Garage", "Safehouse", "Collectible", "Other"];

function renderPins() {
  const filter = document.getElementById("mk-filter").value;
  const shown = progress.markers.filter(m => !filter || m.type === filter);
  document.getElementById("pins").innerHTML = shown.map(m =>
    `<button class="pin" style="left:${m.x / 10}%;top:${m.y / 10}%"
       title="${esc(m.type)}: ${esc(m.label)}" data-pin="${m.id}">📍</button>`).join("") +
    (pendingPin ? `<span class="pin pending" style="left:${pendingPin.x / 10}%;top:${pendingPin.y / 10}%">📍</span>` : "");
  document.getElementById("marker-list").innerHTML = shown.length
    ? `<ul class="missions">${shown.map(m => `<li>
        <span class="name"><b>${esc(m.label || "(unnamed)")}</b>
          <span class="tag opt">${esc(m.type)}</span>
          ${m.missionId && byId.has(m.missionId) ? `<span class="meta">→ ${esc(byId.get(m.missionId).name)}</span>` : ""}
          ${m.note ? `<br><span class="meta" style="white-space:normal">${esc(m.note)}</span>` : ""}
        </span><span class="meta">${m.x},${m.y}</span>
        <button class="small" data-edit-marker="${m.id}">Edit</button>
        <button class="small" data-del-marker="${m.id}">Delete</button></li>`).join("")}</ul>`
    : `<p class="hint">No markers${filter ? " of this type" : ""} yet. Upload a map photo and tap it to drop a pin.</p>`;
}
function renderHistory() {
  const h = [...progress.history].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  document.getElementById("history-list").innerHTML = h.length
    ? `<ul class="missions">${h.map(e => `<li><span class="name">
        <b>${e.percent ?? "?"}%</b> — ${esc(e.lastMissionName || e.lastMissionId || "")}
        ${e.checking != null ? ` · checking $${Number(e.checking).toLocaleString()}` : ""}
        ${e.cash != null ? ` · cash $${Number(e.cash).toLocaleString()}` : ""}
        </span><span class="meta">${esc(e.date || "")}</span></li>`).join("")}</ul>`
    : `<p class="hint">No entries yet. Applying a progress photo adds one.</p>`;
}
async function renderPhotos() {
  for (const [key, id] of [["progress", "progress-preview"], ["map", "map-preview"]]) {
    try {
      const blob = await idb.get(key);
      if (blob) {
        const img = document.getElementById(id);
        img.src = URL.createObjectURL(blob); img.hidden = false;
        if (key === "map") document.getElementById("map-wrap").hidden = false;
      }
    } catch (e) { /* IndexedDB unavailable; uploads still preview for the session */ }
  }
  renderPins(); renderHistory();
}
(function initPhotos() {
  const missionOptions = `<option value="">— none —</option>` + MISSIONS.map(m =>
    `<option value="${m.id}">${m.mainOrder ? m.mainOrder + ". " : ""}${esc(m.name)} (Ch ${m.chapter})</option>`).join("");
  document.getElementById("pf-mission").innerHTML = missionOptions;
  document.getElementById("mk-mission").innerHTML = missionOptions;
  document.getElementById("mk-filter").innerHTML =
    `<option value="">All pin types</option>` + PIN_TYPES.map(t => `<option>${t}</option>`).join("");
  document.getElementById("progress-photo").onchange = e =>
    handlePhoto(e.target, "progress", document.getElementById("progress-preview"));
  document.getElementById("map-photo").onchange = e =>
    handlePhoto(e.target, "map", document.getElementById("map-preview"));
  document.getElementById("pf-date").value = new Date().toISOString().slice(0, 10);

  document.getElementById("pf-apply").onclick = () => {
    const percent = parseFloat(document.getElementById("pf-percent").value);
    const missionId = document.getElementById("pf-mission").value;
    const checking = document.getElementById("pf-checking").value;
    const cash = document.getElementById("pf-cash").value;
    const date = document.getElementById("pf-date").value;
    const msg = document.getElementById("pf-msg");
    if (!missionId && isNaN(percent)) { msg.textContent = "Enter at least the game % or the last completed mission."; return; }
    const m = missionId ? byId.get(missionId) : null;
    const summary = `Apply this progress?\n` +
      (isNaN(percent) ? "" : `Game: ${percent}%\n`) +
      (m ? `Mark everything up to "${m.name}" as done.\n` : "") +
      (checking !== "" ? `Checking: $${Number(checking).toLocaleString()}\n` : "") +
      (cash !== "" ? `Cash: $${Number(cash).toLocaleString()}\n` : "") +
      `A history entry will be added. Nothing is sent anywhere.`;
    if (!confirm(summary)) { msg.textContent = "Not applied."; return; }
    if (m) progress.done = [...new Set([...progress.done,
      ...MISSIONS.filter(x => x.order <= m.order).map(x => x.id)])];
    progress.history.push({ date, percent: isNaN(percent) ? null : percent,
      lastMissionId: missionId || null, lastMissionName: m?.name || null,
      checking: checking === "" ? null : Number(checking),
      cash: cash === "" ? null : Number(cash), source: "progress-photo" });
    save(); render(); renderHistory();
    msg.textContent = "Applied. Check Next Up for your next mission and nearest gate.";
  };

  document.getElementById("map-wrap").addEventListener("click", e => {
    if (e.target.dataset.pin) return;
    const img = document.getElementById("map-preview");
    const r = img.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    pendingPin = { x: Math.round((e.clientX - r.left) / r.width * 1000),
                   y: Math.round((e.clientY - r.top) / r.height * 1000) };
    document.getElementById("mk-msg").textContent =
      `Pin at ${pendingPin.x},${pendingPin.y} — name it and press Save pin.`;
    renderPins();
  });
  document.getElementById("mk-save").onclick = () => {
    const label = document.getElementById("mk-name").value.trim();
    const type = document.getElementById("mk-type").value;
    const missionId = document.getElementById("mk-mission").value || null;
    const msg = document.getElementById("mk-msg");
    if (editingMarker) {
      Object.assign(editingMarker, { label, type, missionId });
      editingMarker = null;
      document.getElementById("mk-cancel").hidden = true;
      msg.textContent = "Marker updated.";
    } else {
      if (!pendingPin) { msg.textContent = "Tap the map photo first to place the pin."; return; }
      progress.markers.push({ id: "mk-" + Date.now().toString(36), type, label,
        note: "", missionId, x: pendingPin.x, y: pendingPin.y });
      pendingPin = null;
      msg.textContent = "Pin saved.";
    }
    document.getElementById("mk-name").value = "";
    save(); renderPins();
  };
  document.getElementById("mk-cancel").onclick = () => {
    editingMarker = null; document.getElementById("mk-cancel").hidden = true;
    document.getElementById("mk-name").value = "";
  };
  document.getElementById("mk-filter").onchange = renderPins;
  document.addEventListener("click", e => {
    const del = e.target.dataset?.delMarker, edit = e.target.dataset?.editMarker;
    if (del) { progress.markers = progress.markers.filter(m => m.id !== del); save(); renderPins(); }
    if (edit) {
      editingMarker = progress.markers.find(m => m.id === edit);
      if (!editingMarker) return;
      document.getElementById("mk-name").value = editingMarker.label || "";
      document.getElementById("mk-type").value = editingMarker.type;
      document.getElementById("mk-mission").value = editingMarker.missionId || "";
      document.getElementById("mk-cancel").hidden = false;
      document.getElementById("mk-msg").textContent = "Editing marker — change fields and press Save pin.";
    }
  });
  renderPhotos();
})();
