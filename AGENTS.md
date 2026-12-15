# AGENTS.md — instructions for AI clients

This repo is a spoiler-light GTA VI story tracker. Humans use `index.html`;
you (the AI client) use the JSON data and, if available, the MCP server in
`mcp/server.mjs`. Read this file before answering questions about the game.

## Repo map

- `data/missions.json` — all story missions in order (single source of truth).
  91 main missions (`countsAsMain: true`) across 5 chapters, plus optional
  story missions and short story tasks (`countsAsMain: false`). Each mission:
  `id`, `name`, `chapter`, `order` (global sequence), `mainOrder` (1–91 or
  null), `character`, `gate` (gate id or null), `notes`, `best_way` (array of
  mechanical tips).
- `data/warnings.json` — chapter gates: `triggerMissionId`, `trigger`,
  `lost`, `kept`, `checklist`, `missables` (with deadlines), `disagreements`.
- `data/data.js` — generated from the JSON for the web app. Never edit by hand;
  after editing JSON run `node scripts/sync-data.mjs`.
- `index.html` / `app.js` / `styles.css` — zero-dependency static web app
  (tabs: Next Up / Missions / Warnings / Photos-Map). Progress in localStorage;
  photos in IndexedDB, client-side only.
- `mcp/server.mjs` — dependency-free MCP server (stdio). Tools:
  `list_missions`, `get_warnings`, `next_up`, `mark_done`, `mark_undone`,
  `get_progress_history`, `list_markers`, `add_marker`.
- `progress.json` — the user's progress (may not exist yet; copy
  `progress.example.json`, which starts at 0%). Format: `docs/progress-format.md`.
- `markers.json` — the user's map markers (same doc).
- `docs/best-way-to-play.md` — save/money/pacing routines.
- `SOURCES.md` — where the data came from, with access dates.

## Spoiler rules (hard)

- Mission names and mechanical warnings only. No plot summaries, no character
  fates, no endings, no "what happens in this mission" beyond mechanical prep
  already in `best_way`/`notes`.
- If the user asks for spoilers, that is their call — but do not volunteer them.
- Flag uncertainty: where `disagreements` exist or a `best_way` entry says it is
  general prep, say so instead of presenting it as verified mission detail.

## Answering "what should I do next / what will I miss?"

1. Establish progress: read `progress.json` if present; else ask for the last
   mission finished (name is enough — match case-insensitively against
   `missions.json`, including story tasks like Building a Life). With neither,
   assume a fresh 0% start.
2. Prefer the MCP `next_up` tool when available; otherwise compute from JSON:
   next not-done main mission, the nearest gate at/after it, main missions
   until that gate.
3. Answer with: next mission + its `best_way`, distance to the nearest gate,
   that gate's checklist items not yet done, and any missables whose deadline
   is sooner than the gate (e.g. Ring the Bell! before Swamped, Bad Driver!
   before Power Play). Keep it short; collapse detail.
4. "Best way" questions: answer from `best_way` + `warnings.json` +
   `docs/best-way-to-play.md`, spoiler-light, and flag unsourced/uncertain tips.

## Photos: progress and map (confirm before apply)

Users may hand you a photo of their save/progress screen or map.

- **Progress photo:** read game %, last completed mission (save name),
  BuckMe checking and cash balances, save date. Write/update `progress.json`:
  set `done` to every mission with `order` ≤ that mission's order, and append a
  `history` entry `{date, percent, lastMissionId, lastMissionName, checking,
  cash, source: "progress-photo"}`. **Show the user what you read and confirm
  before writing** — photo reads can be wrong (glare, similar names).
- **Map photo:** chart visible markers into `markers.json` as
  `{id, type, label, note, missionId, x, y}` with `type` one of Story mission /
  Side job / Shop / Garage / Safehouse / Collectible / Other and `x`/`y`
  normalized 0–1000 across the photo. Link `missionId` only when the marker
  clearly corresponds to a mission in the data. Confirm the list with the user
  before writing; coordinates from a photo are estimates.
- The web app imports the same JSON (Next Up → Import). Its Photos/Map tab is
  manual-entry beside a preview — it does not OCR, and neither should you
  pretend it does.

## Updating mission data

- Edit only `data/missions.json` / `data/warnings.json`, then run
  `node scripts/sync-data.mjs` and `npm test`.
- Keep `order` gapless, `mainOrder` 1–91 gapless, ids stable (progress files
  reference them — never rename an id).
- Cite new facts in `SOURCES.md` with URL + access date. Record guide
  disagreements in `disagreements`/`notes` instead of silently picking one.
- Do not invent missions, tips, or deadlines. Unsourced `best_way` entries must
  say they are general prep.
- No game assets, no personal data, no seeded progress: shipped state is 0%.

## Testing

`npm test` runs `tests/validate.mjs` (counts, cross-refs, data.js sync, 0%
example) and `tests/mcp-smoke.mjs` (scripted JSON-RPC against the MCP server).
Both must pass before committing data or code changes.
