# Progress and markers format

Two JSON files describe a player's state. The web app exports/imports the
progress shape; the MCP server reads/writes both. AI clients may write them
directly (see `AGENTS.md`, including the confirm-before-apply rule for photos).

## progress.json

```json
{
  "schemaVersion": 1,
  "game": "Grand Theft Auto VI",
  "done": ["prologue", "gone-fishing"],
  "checklist": { "ch1-tourist-trap:savings": true },
  "history": [
    {
      "date": "2026-12-15",
      "percent": 12,
      "lastMissionId": "building-a-life",
      "lastMissionName": "Building a Life",
      "checking": 4200,
      "cash": 150,
      "source": "progress-photo"
    }
  ],
  "markers": []
}
```

- `done`: mission `id`s from `data/missions.json` (main, optional, and story
  tasks all allowed). Fresh start = `[]` (0%). The example above is
  illustrative only; `progress.example.json` ships empty.
- `checklist`: gate checklist state, keyed `"<gateId>:<itemId>"` from
  `data/warnings.json`.
- `history`: progress-photo log, oldest first. `percent` is the in-game
  percentage; `checking` is the BuckMe checking balance (purple icon), `cash`
  is pocket cash (green wallet). `source` is `"progress-photo"` or `"manual"`.
- `markers`: same shape as markers.json below; the web app keeps markers here,
  the MCP server keeps them in `markers.json`. Either location is read.

## markers.json

```json
{
  "schemaVersion": 1,
  "game": "Grand Theft Auto VI",
  "markers": [
    {
      "id": "mk-example",
      "type": "Safehouse",
      "label": "Jason's house",
      "note": "Floor stash in bedroom",
      "missionId": null,
      "x": 512,
      "y": 748
    }
  ]
}
```

- `type`: one of `Story mission`, `Side job`, `Shop`, `Garage`, `Safehouse`,
  `Collectible`, `Other`.
- `x` / `y`: normalized coordinates on the user's map photo, 0–1000
  (0,0 = top-left; 1000,1000 = bottom-right), so pins survive resizing.
- `missionId`: a mission `id` from `data/missions.json`, or `null`.
- `id`: any unique string; the app/MCP use `mk-<timestamp36>`.

Photos themselves are never stored in these files. In the web app they stay in
the browser's IndexedDB; nothing is uploaded anywhere.
