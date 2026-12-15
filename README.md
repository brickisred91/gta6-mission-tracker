# GTA 6 Mission Tracker

A spoiler-light tracker for the *Grand Theft Auto VI* story: which missions you have
done, which are still to do, and — the important part — **warnings before each
chapter advancement**, so you do not cross a point of no return and lose money,
side jobs, or one-time items without knowing.

It is built to be used two ways:

1. **As a web page** — open `index.html`, tick missions off. No build step, no
   dependencies, works offline from a downloaded copy or on GitHub Pages.
2. **With your AI client** — clone the repo and open it in Muse, Codex,
   Cursor, or any MCP-capable client. The data is plain JSON, there is an
   `AGENTS.md` that tells the AI how to answer from it, and an MCP server
   (`mcp/server.mjs`, zero dependencies) that exposes the tracker as tools.

Everyone starts at **0%**: the shipped state has no missions marked done.

<!-- Screenshot placeholder: add docs/screenshot.png and reference it here.
     No screenshot is included yet rather than shipping a fake one. -->

## Quick start (web)

- **Just open it:** download/clone this repo and open `index.html` in a browser.
  Progress is saved in that browser's localStorage.
- **GitHub Pages:** if you fork this, enable Pages for the `main` branch root
  (Settings → Pages) and the tracker is served as-is.

Tabs keep the page short: **Next Up** (your next mission with its best-way steps,
progress, nearest gate, import/export), **Missions** (search + chapter/status
filters, per-chapter collapsed lists, collapsed "Best way" per mission),
**Warnings** (each gate's trigger, what you lose/keep, pre-flight checklist,
missables with deadlines), and **Photos / Map** (below). A banner always shows the next
gate and how many main missions away it is. "✓ up to here" on any mission marks
everything up to it done; you can also export/import your progress as JSON.

## Using it with an AI client

Clone the repo, open the folder in your AI coding client, and ask things like:

- "I just finished Building a Life. What do I need to do before Chapter 1 ends?"
- "I'm about to start Swamped — what will I miss if I keep going?"
- "Mark everything up to Coffee Break as done in my progress file."
- "What is the next point of no return, and how many missions away is it?"

`AGENTS.md` (with `CLAUDE.md` and `.cursor/rules/` pointing at it) tells the AI
where the data lives, the spoiler rules, and how to answer from your progress.
Your progress lives in `progress.json` (copy `progress.example.json` to start;
format documented in `docs/progress-format.md`). The web app's Export button
produces the same format.

### MCP server

`mcp/server.mjs` is a dependency-free MCP server (Node 18+, stdio). Tools:
`list_missions`, `get_warnings`, `next_up` (includes best-way steps),
`mark_done`, `mark_undone`, `get_progress_history`, `list_markers`, `add_marker`.
`next_up` with no arguments assumes a fresh 0% start.

Example config (Claude Code / Claude Desktop style — adjust the path):

```json
{
  "mcpServers": {
    "gta6-mission-tracker": {
      "command": "node",
      "args": ["/path/to/gta6-mission-tracker/mcp/server.mjs"]
    }
  }
}
```

Cursor uses the same shape in `.cursor/mcp.json`; Codex in `~/.codex/config.toml`:

```toml
[mcp_servers.gta6-mission-tracker]
command = "node"
args = ["/path/to/gta6-mission-tracker/mcp/server.mjs"]
```

The server reads/writes `progress.json` in the repo root by default; override
with `--progress <path>` or the `GTA6_PROGRESS` environment variable.

## Photos / Map

The **Photos / Map** tab lets you upload a photo of your save/progress screen
and a photo of the in-game map:

- **Progress photo:** preview beside manual fields (game %, last completed
  mission, BuckMe checking, cash, save date). Nothing is applied until you
  review and confirm; applying bulk-marks missions done up to the named one
  and adds a progress-history entry (percent over time).
- **Map photo:** tap/click to drop pins (Story mission, Side job, Shop,
  Garage, Safehouse, Collectible, Other), name them, optionally link a
  mission; pins render over the photo and can be edited, deleted, and
  filtered. Coordinates are normalized 0–1000.
- **Privacy:** photos are downscaled and stored only in your browser
  (IndexedDB). Nothing is uploaded anywhere. The app does not OCR — you read
  the numbers off your photo, or hand the photo to your AI client and import
  the `progress.json` / `markers.json` it writes (confirm its reading first;
  see `AGENTS.md` and `docs/progress-format.md`). Markers and history are
  included in the JSON export/import.

Best-way routines (save slots, money, pacing) are in
[`docs/best-way-to-play.md`](docs/best-way-to-play.md).

## Data

- `data/missions.json` — every story mission in order: 91 main missions across
  5 chapters (22 / 11 / 26 / 25 / 7, Prologue included in Chapter 1), plus
  optional story missions and short story tasks flagged `countsAsMain: false`.
- `data/warnings.json` — the chapter gates: trigger, what is lost/kept,
  pre-flight checklist, missables with deadlines, and where guides disagree.
- `data/data.js` — generated from the JSON so `index.html` works from `file://`.
  After editing JSON, run `node scripts/sync-data.mjs`.

**Count caveat:** Rockstar has not published an official mission count. 91 is
the main-mission count reported by PC Gamer, Game Rant, Dexerto, GamesFuze and
Red Bull. Guides reporting 93/94 add optional story missions; 101/109/122 add
short story tasks. All of those entries are in the data, flagged, so the totals
reconcile. Sources and access dates: `SOURCES.md`. Mission order can vary
slightly where several missions are open at once; known disagreements (e.g.
Building a Life vs. Day Release order, the Chapter 5 gate name) are noted in
the data rather than hidden.

## Spoiler policy

Mission names and mechanical warnings only — what you lose, what to bank, what
expires when. No plot summaries, no character fates, no endings. If you
contribute data, keep it that way (see `AGENTS.md`).

## Contributing

Corrections are welcome, especially mission order/names and gate deadlines as
guides settle. Edit the JSON in `data/`, run `node scripts/sync-data.mjs` and
`npm test`, and cite your source in `SOURCES.md` with the access date. Please
do not add plot details or game assets (screenshots, logos, audio).

## Tests

```sh
npm test   # data validation + MCP smoke test (no dependencies to install)
```

## Disclaimer

Unofficial fan project. Not affiliated with, endorsed by, or connected to
Rockstar Games or Take-Two Interactive. Grand Theft Auto is a trademark of
Take-Two Interactive. This repo contains no game assets — only mission names
and factual gameplay information. Data is compiled from public guides (see
`SOURCES.md`) and may contain errors; keep a manual save before each gate.

## License

MIT — see `LICENSE`.
