# Design: Retro Pixel Graveyard

Follows `.kiro/steering/tech.md` and `structure.md`. IDs (R1..R9) refer to `requirements.md`.

## 1. Where things go
```
src/
  domain/pixelState.ts       pixelStateFor(grave, now) -> PixelState (R3)
  domain/xp.ts               XP ledger math, levels, unlocks, daily quest (R6)
  domain/arbitraries.ts      arbXpEntry, arbXpLedger for property tests
  state/storage.ts           ProgressState { ledger, styleId }, optional `progress` field (R6.8)
  state/store.ts             reviewGrave, selectStyle, XP earned in add/cancel/exorcise/undo
  design/tokens.css, fonts.ts  Palette, Press Start 2P + Inter (R1)
  design/pixel/PixelIcon.tsx 8x8 one-colour icons for tabs, HUD and buttons
  features/cemetery/         TopNav, Cemetery (scene + sidebar), Gravestone, BottomHud + SceneTotals, DetailsPanel, views
public/pixel/                graveyard-bg.png (384x216), reaper.png (49x56)
```

## 2. Visual state (R3)
`pixelStateFor` calls `getViewState`, then `motionFor`. Mapping by stage:

| Stage | Kind | Badge | Cracks | Sparks | Hand |
|---|---|---|---|---|---|
| sealed, cracked | normal | none | none | no | no |
| churning (<= 72 h) | warning | `Nh left` | orange | yes | no |
| zombie, overdue (<= 48 h) | critical | `Nh left` or `Overdue` | red | no | yes |
| cancelled grave | cancelled | `Cancelled` | none | no | no |
| kept grave | kept | `Kept` | none | no | no |

Thresholds are never repeated; only the stage to kind table lives in the module. Selected is a UI state (focus or selection) layered on top by the component.

## 3. XP and levels (R6)
- Ledger entries `{ kind: add | review | cancel, graveId, at }`. `dedupe` keeps one entry per kind and grave.
- XP: add 10, review 5, cancel 25. Level n needs `100 * n * (n - 1) / 2` XP, capped at level 20 (progress 1 at the cap).
- Unlocks: decorations (lantern 2, pumpkin 3, flower bed 5, raven 8), styles (classic 1, mossy 3, obsidian 6, rose quartz 10).
- Daily quest compares the local date prefix of `at` with today and caps at 1. No streak, no history.
- `xp.ts` imports nothing from `savings` or `stats`. A test reads the source to enforce it.

## 4. Persistence
`PersistedState.progress` is optional, so the schema version stays 1 and old records stay valid. On load, a missing `progress` becomes `{ ledger: [], styleId: 'classic' }`. Malformed progress is rejected like any other corrupt record. Undoing a cancellation inside the undo window removes that grave's `cancel` entry.

## 5. Exorcise (R5.2)
The Exorcise button opens the existing `ExorcismPanel`. Only "It's exorcised" calls `store.exorcise`. Copy before that says "Cancel with the provider", never "cancelled".

## 6. Layout (issue #48, aligned with the Codex build on `codex/sol-from-scratch`)
Typography: Press Start 2P for the logo and headings only. Body text, labels, chips and buttons use Inter (600/700) at 0.75rem or more.

### Desktop (1440)
- **Header** (`TopNav`): logo left; tabs centre, each a pixel icon plus label (Graveyard, Quests, Collection, Add trial, Savings, Settings); the current tab has a raised tile, an underlined label and a 3 px green bar. Right: `Daylight mode: ON/OFF` and `Sound: ON/OFF` toggles with `aria-pressed`. They are hidden on Settings, which has its own copies. Level and saved are not in the header.
- **Page title**: "Your graveyard" (h2) with "N graves" on the right.
- **Stage** (`Cemetery`): the framed scene on the left and a 310 px details sidebar on the right.
- **Scene**: backdrop at an integer scale (3x from 769 px), gravestones in rows of four. Calm, kept and cancelled stones go to the back row (scale 6, used when there are more than four), warning and critical stones to the front (scale 8), so rising graves move toward the viewer. Each stone has a two-letter monogram on a dark brand-coloured square (a ghost icon when kept), a light name plate (name and price; `$X saved` when cancelled, monthly cost when kept) and a state chip (`11d left`, `57h left`, `Overdue`, `Cancelled`, `Kept`). Urgent stones keep their cracks and zombie hand. The sidebar's grave gets a green outline box.
- **Overlays**: top-left `At risk this week $X | N overdue`; top-right the `$X saved` coin badge (`saved-counter`). Bottom-left the Daily Quest card (opens Quests) with `Lv. N` and an XP bar; bottom-centre the reaper on the path; bottom-right the Next charge card (`name · time left · price`) above the green `Exorcise Trials (n)` button, n = active trials.
- **Sidebar** (`DetailsPanel`, a labelled region): monogram, name and state word; a 2x2 grid of Charge date, Price, Remaining, Status; primary Exorcise; Cancel now; I cancelled / Keep it; Add to calendar; Add haunting to calendar; Edit trial / Delete (red, with confirm); then the reminder times. It opens on the most urgent grave without taking focus. Clicking a stone shows that grave and moves focus in; X or Escape closes it and returns focus to the stone. Focus also moves in when the shown grave's status changes.
- **Below the scene**: Export all active to calendar, Export all hauntings.

### Phone (360) and tablet
- Below 901 px the tabs become a fixed bottom bar (icon above label) and the header stacks the logo over the toggles.
- The scene is a carousel: one stone, Previous and Next arrows, `Grave i of n`. The HUD stacks the quest card next to a small reaper, then the next-charge card beside the Exorcise button. Details open as a modal bottom sheet that traps focus.

### Daylight
Page title, a "Next to bite" card with `Exorcise next trial`, an at-risk line, the list (one card per grave: name, 2x2 stat grid, Exorcise first and full width, then the other actions) and the Mausoleum last. No scene, no motion.

## 6b. Interaction animations (R7.4)
- Gate: App sets `:root[data-juice='on'|'off']` from `isMotionAllowed(osReduced, calm)`. All interaction CSS is scoped under `:root[data-juice='on']`; particle DOM is only rendered when motion is allowed; the global reduced-motion block is a second guard.
- One-shot grave effects: App keeps `fx = { kind: 'bury' | 'banish' | 'dust', id }` for `GRAVE_FX_MS` (650 ms) after a bury or cancel. `Cemetery` puts `data-fx` on the scene (2-3 px shake on bury) and on the matching `Gravestone`, which draws `GraveFx` (`src/features/atmosphere/Fx.tsx`): dirt clods, or white flash + ghost wisps + sparkles, or grey dust. `banish` vs `dust` follows `isDodged`, the same rule as the saved totals.
- Count-up: `useCountUp` / `countUpValue` (`src/features/atmosphere/useCountUp.ts`), stepped ease-out in 12 steps over 600 ms, exact final value at t >= 1. Used by the scene saved coins (with the "+$x" pop) and the Mausoleum. While tweening, the number is aria-hidden and the exact total stays in the text.
- Selection: a gradient-drawn corner bracket in each tile snaps in on select; hover lifts the stone 3 px with a green glow; `.sidebar > *` steps in from the right (the panel is keyed by grave id, so it replays).
- HUD: XP fill uses `transform: scaleX` with a stepped transition; `BottomHud` shows "LEVEL UP!" or "QUEST COMPLETE!" for `FLOURISH_MS` when either changes while mounted. PixelButton, quest card and arrows press down 2 px; primary buttons sink into their shadow.
- Feedback dock: the undo toast slides up with a bounce; the download note gets a pixel bell that wobbles on every .ics download.
- Séance: a shimmer sweeps over the envelopes while scanning; review rows pop in staggered by 80 ms (capped at 4 steps).

## 7. Testing
- Example and fast-check property tests for `pixelState` (monotonic, agrees with `getStage` and `motionFor`) and `xp` (level monotonic, progress in [0, 1], quest capped).
- Property test that savings and stats outputs are identical before and after XP calculations.
- Store tests for earning, undo, style selection, persistence and default loading.
