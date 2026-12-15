#!/usr/bin/env node
// Scripted JSON-RPC exchange against mcp/server.mjs: initialize, tools/list,
// next_up at fresh 0%, next_up mid-game, mark_done/mark_undone on a temp file.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const progress = join(mkdtempSync(join(tmpdir(), "gta6-")), "progress.json");
const server = spawn("node", [join(root, "mcp/server.mjs"), "--progress", progress],
  { stdio: ["pipe", "pipe", "inherit"],
    env: { ...process.env, GTA6_MARKERS: join(progress, "..", "markers.json") } });

let buf = "", id = 0;
const pending = new Map();
server.stdout.on("data", chunk => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf("\n")) > -1) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    pending.get(msg.id)?.(msg); pending.delete(msg.id);
  }
});
const rpc = (method, params) => new Promise(res => {
  const myId = ++id; pending.set(myId, res);
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: myId, method, params }) + "\n");
});
const tool = async (name, args) => {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.result?.isError) throw new Error(name + ": " + r.result.content[0].text);
  return JSON.parse(r.result.content[0].text);
};
let fail = 0;
const check = (ok, msg) => { console.log((ok ? "ok  " : "FAIL") + " " + msg); if (!ok) fail++; };

const init = await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "smoke", version: "0" } });
check(init.result.serverInfo.name === "gta6-mission-tracker", "initialize handshake");
server.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
const tools = await rpc("tools/list", {});
check(tools.result.tools.length === 8, `tools/list returns 8 tools (${tools.result.tools.map(t => t.name).join(", ")})`);

const fresh = await tool("next_up", {});
check(fresh.progress.mainDone === 0 && fresh.progress.percent === 0, "next_up with no progress = 0%");
check(fresh.next.name === "Prologue", `fresh next mission is Prologue (got ${fresh.next?.name})`);
check(fresh.nearestGate.id === "ch1-tourist-trap", "fresh nearest gate is Tourist Trap");

const mid = await tool("next_up", { last_completed: "Building a Life" });
check(mid.next.name === "Day Release", `after Building a Life, next main is Day Release (got ${mid.next?.name})`);
check(mid.nearestGate.id === "ch1-tourist-trap" && mid.nearestGate.mainMissionsAway === 4,
  `Tourist Trap gate 4 main missions away (got ${mid.nearestGate?.mainMissionsAway})`);
check(mid.nearestGate.checklist.some(c => c.text.includes("$5,000")), "gate checklist includes $5,000 Family Savings");

const warnings = await tool("get_warnings", { chapter: 4 });
check(warnings.count === 2, `chapter 4 has 2 gates (got ${warnings.count})`);
const list = await tool("list_missions", { chapter: 5 });
check(list.count === 7, `chapter 5 lists 7 main missions (got ${list.count})`);

await tool("mark_done", { mission: "Prologue" });
await tool("mark_done", { mission: "Gear Up", up_to_here: true });
let saved = JSON.parse(readFileSync(progress, "utf8"));
check(saved.done.length === 3, `mark_done up_to_here wrote 3 missions (got ${saved.done.length})`);
await tool("mark_undone", { mission: "Gear Up" });
saved = JSON.parse(readFileSync(progress, "utf8"));
check(saved.done.length === 2 && !saved.done.includes("gear-up"), "mark_undone removed Gear Up");

check(Array.isArray(mid.next.best_way) && mid.next.best_way.length > 0, "next_up includes best_way for next mission");
const added = await tool("add_marker", { type: "Safehouse", label: "Test pin", x: 500, y: 250, mission_id: "tourist-trap" });
check(added.marker.x === 500 && added.count === 1, "add_marker writes markers.json");
const markers = await tool("list_markers", { type: "Safehouse" });
check(markers.count === 1 && markers.markers[0].label === "Test pin", "list_markers filters by type");
const hist = await tool("get_progress_history", {});
check(Array.isArray(hist.history), "get_progress_history returns history array");

server.stdin.end(); server.kill();
console.log(fail ? `\n${fail} check(s) failed` : "\nAll MCP checks passed");
process.exit(fail ? 1 : 0);
