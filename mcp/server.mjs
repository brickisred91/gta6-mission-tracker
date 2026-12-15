#!/usr/bin/env node
/**
 * GTA 6 Mission Tracker — MCP server (stdio, zero dependencies).
 *
 * Implements the Model Context Protocol JSON-RPC 2.0 handshake by hand:
 * newline-delimited JSON on stdin/stdout. Tools:
 *   list_missions  filter missions by chapter / status / search
 *   get_warnings   chapter gates with checklists and missables
 *   next_up        next missions + nearest gate, from a progress object
 *                  or a last-completed mission name/id (fresh 0% if neither)
 *   mark_done      add a mission to the local progress file
 *   mark_undone    remove a mission from the local progress file
 *   get_progress_history / list_markers / add_marker
 *                  progress-photo history and map markers (markers.json)
 *
 * Progress file: $GTA6_PROGRESS, else --progress <path>, else ./progress.json
 * in the repo root. Format: docs/progress-format.md.
 * Spoiler policy: mission names and mechanical warnings only. No endings.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const missionsData = JSON.parse(readFileSync(join(root, "data/missions.json"), "utf8"));
const warningsData = JSON.parse(readFileSync(join(root, "data/warnings.json"), "utf8"));
const MISSIONS = missionsData.missions;
const GATES = warningsData.gates;
const byId = new Map(MISSIONS.map(m => [m.id, m]));

const argIdx = process.argv.indexOf("--progress");
const markersPath = resolve(process.env.GTA6_MARKERS || join(root, "markers.json"));
const progressPath = resolve(
  process.env.GTA6_PROGRESS ||
  (argIdx > -1 ? process.argv[argIdx + 1] : join(root, "progress.json")));

function loadProgress() {
  if (!existsSync(progressPath)) return { schemaVersion: 1, done: [], checklist: {}, history: [], markers: [] };
  const p = JSON.parse(readFileSync(progressPath, "utf8"));
  return { schemaVersion: 1, done: Array.isArray(p.done) ? p.done : [], checklist: p.checklist || {}, history: p.history || [], markers: p.markers || [] };
}
function saveProgress(p) {
  writeFileSync(progressPath, JSON.stringify(
    { schemaVersion: 1, game: "Grand Theft Auto VI", done: p.done, checklist: p.checklist, history: p.history || [], markers: p.markers || [] }, null, 2) + "\n");
}
function loadMarkers() {
  // Markers may live in markers.json or inside the progress file.
  if (existsSync(markersPath)) {
    const m = JSON.parse(readFileSync(markersPath, "utf8"));
    return Array.isArray(m) ? m : (m.markers || []);
  }
  return loadProgress().markers || [];
}
function saveMarkers(markers) {
  writeFileSync(markersPath, JSON.stringify(
    { schemaVersion: 1, game: "Grand Theft Auto VI", markers }, null, 2) + "\n");
}
function findMission(query) {
  if (!query) return null;
  const q = String(query).trim().toLowerCase();
  return byId.get(q) ||
    MISSIONS.find(m => m.name.toLowerCase() === q) ||
    MISSIONS.find(m => m.name.toLowerCase().includes(q)) || null;
}
function doneSetFrom(args) {
  if (args?.progress?.done) return new Set(args.progress.done);
  if (args?.last_completed) {
    const m = findMission(args.last_completed);
    if (!m) throw new Error(`Unknown mission: ${args.last_completed}`);
    return new Set(MISSIONS.filter(x => x.order <= m.order).map(x => x.id));
  }
  if (args?.use_progress_file) return new Set(loadProgress().done);
  return new Set(); // fresh 0%
}
function summarize(done) {
  const main = MISSIONS.filter(m => m.countsAsMain);
  const d = main.filter(m => done.has(m.id)).length;
  return { mainDone: d, mainTotal: main.length, percent: Math.round(d / main.length * 100) };
}
function nextUp(args) {
  const done = doneSetFrom(args);
  const limit = Math.min(Math.max(args?.limit || 5, 1), 25);
  const upcoming = MISSIONS.filter(m => !done.has(m.id));
  const nextMain = upcoming.find(m => m.countsAsMain) || null;
  const gate = nextMain ? GATES
    .map(g => ({ ...g, triggerMission: byId.get(g.triggerMissionId) }))
    .filter(g => g.triggerMission && !done.has(g.triggerMission.id) &&
                 g.triggerMission.order >= nextMain.order)
    .sort((a, b) => a.triggerMission.order - b.triggerMission.order)[0] || null : null;
  return {
    progress: summarize(done),
    next: nextMain,
    upcoming: upcoming.slice(0, limit),
    nearestGate: gate ? {
      ...gate,
      mainMissionsAway: MISSIONS.filter(m => m.countsAsMain && !done.has(m.id) &&
        m.order < gate.triggerMission.order).length,
    } : null,
    spoilerPolicy: missionsData.spoilerPolicy,
  };
}

const TOOLS = [
  { name: "list_missions",
    description: "List GTA VI story missions in order. Optional filters: chapter (1-5), status (done|todo, needs progress/last_completed/use_progress_file), search text, main_only (default true).",
    inputSchema: { type: "object", properties: {
      chapter: { type: "integer", minimum: 1, maximum: 5 },
      status: { type: "string", enum: ["done", "todo"] },
      search: { type: "string" },
      main_only: { type: "boolean", default: true },
      last_completed: { type: "string", description: "Mission name or id the player last finished" },
      progress: { type: "object", description: "Progress object with done[] of mission ids" },
      use_progress_file: { type: "boolean" },
    } } },
  { name: "get_warnings",
    description: "Chapter-advancement warnings (points of no return): trigger, what is lost/kept, pre-flight checklist, missables with deadlines. Optional filter: chapter or gate id.",
    inputSchema: { type: "object", properties: {
      chapter: { type: "integer", minimum: 1, maximum: 5 },
      gate: { type: "string", description: "Gate id, e.g. ch1-tourist-trap" },
    } } },
  { name: "next_up",
    description: "Given progress (progress object, last_completed mission name/id, or use_progress_file), return the next missions, progress summary, and the nearest chapter gate with its checklist. With no arguments, assumes a fresh 0% start and returns the first mission.",
    inputSchema: { type: "object", properties: {
      last_completed: { type: "string" },
      progress: { type: "object" },
      use_progress_file: { type: "boolean" },
      limit: { type: "integer", minimum: 1, maximum: 25, default: 5 },
    } } },
  { name: "mark_done",
    description: "Mark a mission (name or id) done in the local progress file. Set up_to_here=true to also mark everything before it.",
    inputSchema: { type: "object", required: ["mission"], properties: {
      mission: { type: "string" }, up_to_here: { type: "boolean", default: false } } } },
  { name: "get_progress_history",
    description: "Progress history entries (date, game percent, last mission, checking/cash) from the local progress file, oldest first.",
    inputSchema: { type: "object", properties: {} } },
  { name: "list_markers",
    description: "Map markers charted by the user (type, label, note, linked mission id, normalized 0-1000 x/y). Optional filter by type.",
    inputSchema: { type: "object", properties: { type: { type: "string" } } } },
  { name: "add_marker",
    description: "Add a map marker to markers.json. x/y are normalized 0-1000 coordinates on the user's map photo. Confirm coordinates/label with the user before adding pins read from a photo.",
    inputSchema: { type: "object", required: ["type", "label", "x", "y"], properties: {
      type: { type: "string", enum: ["Story mission", "Side job", "Shop", "Garage", "Safehouse", "Collectible", "Other"] },
      label: { type: "string" }, note: { type: "string" },
      mission_id: { type: "string" },
      x: { type: "number", minimum: 0, maximum: 1000 },
      y: { type: "number", minimum: 0, maximum: 1000 } } } },
  { name: "mark_undone",
    description: "Remove a mission (name or id) from the local progress file.",
    inputSchema: { type: "object", required: ["mission"], properties: {
      mission: { type: "string" } } } },
];

function callTool(name, args = {}) {
  switch (name) {
    case "list_missions": {
      const done = doneSetFrom(args);
      let ms = MISSIONS.filter(m =>
        (args.main_only === false || m.countsAsMain) &&
        (!args.chapter || m.chapter === args.chapter) &&
        (!args.search || m.name.toLowerCase().includes(args.search.toLowerCase())) &&
        (!args.status || (args.status === "done") === done.has(m.id)));
      return { count: ms.length, missions: ms.map(m => ({ ...m, done: done.has(m.id) })) };
    }
    case "get_warnings": {
      const gates = GATES.filter(g =>
        (!args.chapter || g.chapter === args.chapter) && (!args.gate || g.id === args.gate));
      return { count: gates.length, gates, notes: warningsData.notes };
    }
    case "next_up": return nextUp(args);
    case "mark_done": case "mark_undone": {
      const m = findMission(args.mission);
      if (!m) throw new Error(`Unknown mission: ${args.mission}`);
      const p = loadProgress();
      if (name === "mark_done") {
        const ids = args.up_to_here
          ? MISSIONS.filter(x => x.order <= m.order).map(x => x.id) : [m.id];
        p.done = [...new Set([...p.done, ...ids])];
      } else p.done = p.done.filter(id => id !== m.id);
      saveProgress(p);
      return { progressFile: progressPath, progress: summarize(new Set(p.done)), done: p.done };
    }
    case "get_progress_history": {
      const p = loadProgress();
      return { progressFile: progressPath, progress: summarize(new Set(p.done)),
               history: [...(p.history || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))) };
    }
    case "list_markers": {
      const markers = loadMarkers().filter(m => !args.type || m.type === args.type);
      return { count: markers.length, markers };
    }
    case "add_marker": {
      if (args.mission_id && !byId.has(args.mission_id))
        throw new Error(`Unknown mission_id: ${args.mission_id}`);
      const markers = loadMarkers();
      const marker = { id: "mk-" + Date.now().toString(36), type: args.type,
        label: args.label, note: args.note || "", missionId: args.mission_id || null,
        x: Math.round(args.x), y: Math.round(args.y) };
      markers.push(marker); saveMarkers(markers);
      return { markersFile: markersPath, marker, count: markers.length };
    }
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

const send = obj => process.stdout.write(JSON.stringify(obj) + "\n");
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", line => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  if (id === undefined || id === null) return; // notification
  try {
    let result;
    if (method === "initialize") {
      result = {
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "gta6-mission-tracker", version: "1.0.0" },
      };
    } else if (method === "ping") result = {};
    else if (method === "tools/list") result = { tools: TOOLS };
    else if (method === "tools/call") {
      const out = callTool(params.name, params.arguments || {});
      result = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
    } else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
      return;
    }
    send({ jsonrpc: "2.0", id, result });
  } catch (err) {
    if (method === "tools/call") {
      send({ jsonrpc: "2.0", id, result: {
        content: [{ type: "text", text: "Error: " + err.message }], isError: true } });
    } else {
      send({ jsonrpc: "2.0", id, error: { code: -32603, message: err.message } });
    }
  }
});
