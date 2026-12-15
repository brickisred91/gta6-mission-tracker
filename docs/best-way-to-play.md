# Best way to play (spoiler-light)

Mechanical routines only — no plot, no endings. Per-mission tips live in the
`best_way` field of `data/missions.json` and show collapsed under each mission
in the web app; gate checklists live in `data/warnings.json`.

## Save-slot discipline

- There is **no mission replay and no chapter select**, and autosave overwrites
  itself. Manual saves are the only way back.
- Keep a manual save at the **start and end of every chapter** (10 of the 15
  slots), plus one **before each gate** that you never overwrite:
  before Recalibration/Tourist Trap, before Checking Out, before The Cartel
  Heist, before Making Gainz, after VCIA Takedown (before the Y Hotel note),
  and before Protective Custody.
- If a mission bugs out, update the game first — the Dec 8, 2026 patch fixed
  progression bugs in The Cartel Heist, Power Play, and Fully Catered.

## Money routine

- Pocket cash is lost when you are wasted/busted and at the Chapter 1 gate;
  BuckMe checking is also lost at Chapter 1 and reportedly frozen into
  Chapter 5. **Family Savings is the safe pot** (one-way deposits, cannot be
  withdrawn or lost).
- Bank cash at ATMs regularly (BuckMe app → ATM Finder), then move money into
  Family Savings toward each goal: $5,000 in Chapter 1 (the cap that chapter),
  then later goals raise your checking limit.
- **Spend-before-gate:** before Tourist Trap, anything above $5,000 in savings
  should become weapons/weapon upgrades or clothes (kept) — never car mods or
  personal cars (lost with Jason's house).
- Chapter 2 needs $15,000 to leave at Checking Out — save from the start of
  the chapter, not at the end. The finale wants Abe's $150,000 fee paid via
  BuckMe before Protective Custody.

## Free-roam vs. story pacing

- Story missions often open several at once; order among them is flexible
  unless a deadline says otherwise. The tracker lists the usual order.
- Do **timed side jobs when they appear** (Race Against Yago, This Is a Free
  Call From… / Pick Up Shayna) and **expiring errands before their deadline**,
  which is sometimes earlier than the chapter gate: Ring the Bell! and selling
  to Donnie close before Swamped; Bad Driver! closes at Power Play.
- Before each gate, clear that chapter's side content — the Warnings tab is
  the checklist. Missing optional content reportedly does not block trophies
  or 100%, but the items themselves are gone.
- Chapter 4 note: from Making Gainz until VCIA Takedown, Jason and Lucia
  cannot free-roam together. Do paired activities before Making Gainz.

## Progress-photo routine

- After a session, photograph the save/progress screen and update the tracker
  (Photos/Map tab: type the %, last mission, checking/cash; confirm; it logs
  history and marks missions done). Or hand the photo to your AI client and
  import the JSON it writes — confirm its reading first either way.
- Photograph the map when markers pile up and chart pins (type, label, linked
  mission) so side content is findable later. Photos stay in your browser.

## Asking an AI client for the best next steps

Open this repo in your AI client (or connect the MCP server) and ask, e.g.:

- "I just finished Building a Life at 18%. What's the best way through the end
  of Chapter 1, and what will I miss if I rush?"
- "Read my progress.json. What should I do next, and how far is the next
  point of no return?"
- "Here's a photo of my save screen — update my progress, but show me what
  you read before writing anything."

The client answers from `best_way` + gate warnings, spoiler-light, and should
flag any tip that is general prep rather than verified mission detail.
