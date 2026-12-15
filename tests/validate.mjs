#!/usr/bin/env node
// Validates data files, counts, cross-references, and that data.js is in sync.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const missions = JSON.parse(readFileSync(join(root, "data/missions.json"), "utf8"));
const warnings = JSON.parse(readFileSync(join(root, "data/warnings.json"), "utf8"));
const example = JSON.parse(readFileSync(join(root, "progress.example.json"), "utf8"));
let fail = 0;
const check = (ok, msg) => { console.log((ok ? "ok  " : "FAIL") + " " + msg); if (!ok) fail++; };

const ms = missions.missions, main = ms.filter(m => m.countsAsMain);
check(main.length === 91, `91 main missions (got ${main.length})`);
const expected = { 1: 22, 2: 11, 3: 26, 4: 25, 5: 7 };
for (const [ch, n] of Object.entries(expected)) {
  const got = main.filter(m => m.chapter === Number(ch)).length;
  check(got === n, `chapter ${ch} has ${n} main missions (got ${got})`);
  const declared = missions.chapters.find(c => c.number === Number(ch))?.mainMissions;
  check(declared === n, `chapter ${ch} declared count matches (${declared})`);
}
check(new Set(ms.map(m => m.id)).size === ms.length, "mission ids unique");
check(ms.every((m, i) => m.order === i + 1), "order is a gapless sequence");
check(main.every((m, i) => m.mainOrder === i + 1), "mainOrder is a gapless 1..91");
const gateIds = new Set(warnings.gates.map(g => g.id));
check(ms.every(m => !m.gate || gateIds.has(m.gate)), "mission gate refs exist in warnings.json");
const missionIds = new Set(ms.map(m => m.id));
check(warnings.gates.every(g => missionIds.has(g.triggerMissionId)), "gate triggers exist in missions.json");
check(warnings.gates.length === 6, `6 gates (got ${warnings.gates.length})`);
check(warnings.gates.every(g => g.checklist.length > 0), "every gate has a checklist");
check(Array.isArray(example.done) && example.done.length === 0, "progress.example.json starts at 0% (empty done[])");

// data.js in sync + loads and exposes the same counts
const src = readFileSync(join(root, "data/data.js"), "utf8");
const window = {};
new Function("window", src)(window);
check(window.GTA6_DATA.missions.missions.length === ms.length, "data.js mission count matches JSON");
check(window.GTA6_DATA.warnings.gates.length === warnings.gates.length, "data.js gate count matches JSON");
check(JSON.stringify(window.GTA6_DATA.missions) === JSON.stringify(missions), "data.js missions identical to missions.json (run scripts/sync-data.mjs if this fails)");

console.log(fail ? `\n${fail} check(s) failed` : "\nAll checks passed");
process.exit(fail ? 1 : 0);
