# Tasks: Retro Pixel Graveyard

Ordered by the phases of issue #34. Each task leaves the app building and tests passing. Requirement references are in brackets.

- [x] 0. Baseline
  - [x] 0.1 Merge pixel assets, install `@fontsource/press-start-2p`.

## Phase 1: Audit
- [x] 1.1 List screens, components and tests that depend on `features/moonlit` and `public/scene`. [R2.2]
- [x] 1.2 Record contrast and trademark audit of current copy and samples. [R1.4, R8]

## Phase 2: Design system
- [x] 2.1 Palette tokens, Press Start 2P + Inter, pixel utilities. [R1]
- [x] 2.2 Contrast tests for the Palette. [R1.4]

## Phase 3: Cemetery scene
- [x] 3.1 Spec written (`requirements.md`, `design.md`, `tasks.md`).
- [x] 3.2 Domain: `pixelState.ts` with example and property tests. [R3.1 to R3.7]
- [x] 3.3 Pixel backdrop and reaper scene; retire `features/moonlit` and `public/scene`. [R2]
- [x] 3.4 Gravestone component for all five states plus selected. [R3, R3.8]

## Phase 4: Mobile
- [x] 4.1 360 px layout, touch targets, no horizontal scroll. [R4.1]
- [x] 4.2 Daylight list view restyled. [R4.2]

## Phase 5: Feature integration
- [x] 5.1 Domain: `xp.ts` with example and property tests, XP never touches money. [R6.1 to R6.7]
- [x] 5.2 State: ledger, style selection, migration default, store tests. [R6.7, R6.8]
- [x] 5.3 HUD: level, XP bar, daily quest, collection of decorations and styles. [R6.2 to R6.5]
- [x] 5.4 Inbox Seance restyle. [R5.1]
- [x] 5.5 Image Receipt OCR restyle. [R5.1]
- [x] 5.6 Cancellation and Exorcise flow using `store.exorcise`, no early claims. [R5.2, R5.3]
- [x] 5.7 Reminders, savings, share card and settings restyle. [R5.1]
- [x] 5.8 Call `reviewGrave` when a trial is opened. [R6.1]
- [x] 5.9 Replace remaining third-party names with fictional ones. [R8.1]

## Phase 6: Polish
- [x] 6.1 Motion for sparks, zombie hand, reaper, gated by motion allowed. [R7.1]
- [x] 6.2 Optional sound, muted by default. [R7.2]
- [x] 6.3 Cancellation celebration. [R7.3]

## Phase 7: Validation
- [x] 7.1 `npm run typecheck`, `npm test` with 100% domain coverage, `npm run build`. [R9.1]
- [x] 7.2 Accessibility tests (vitest-axe). [R9.1]
- [x] 7.3 Screenshots at 360 px and 1440 px in `docs/screenshots`. [R9.2]
- [x] 7.4 Em dash and trademark sweep. [R8]

## Phase 8: Align with the Codex layout (issue #48)
- [x] 8.1 Header with icon tabs, green underline and Daylight/Sound toggles; Lv and saved move into the scene. [R6.2, R4]
- [x] 8.2 Page title with grave count; framed scene plus persistent details sidebar; export buttons below. [R2, R5.1]
- [x] 8.3 Gravestones in rows of four with monogram badge, light name plate and state chip; urgent stones in front. [R3]
- [x] 8.4 Scene overlays: at-risk and overdue, saved coins, Daily Quest with level and XP, Next charge and Exorcise Trials. [R5.2, R6]
- [x] 8.5 Sidebar: title bar, 2x2 stats, Exorcise first, then the other actions; no focus stealing on load. [R5.2, R9.1]
- [x] 8.6 Inter for body, labels and buttons; pixel font for headings and logo. [R1]
- [x] 8.7 Phone carousel and Daylight cards; tests updated; screenshots refreshed. [R4, R9.2]

## Phase 9: UI bug fix pass (2026-12-03, `docs/qa/ui-bugfix-2026-12-03.md`)
- [x] 9.1 Header identical on every tab: fixed grid areas, Daylight/Sound toggles always in the header, Settings keeps Calm mode only. [R4, R9.1]
- [x] 9.2 Quests, Collection, Savings and Settings panels sized to content; decor in a small footer strip; Savings 2x2 on laptops. [R6]
- [x] 9.3 Add trial in two columns (helpers left, form right) from 1100 px, one centred column otherwise. [R5.1]
- [x] 9.4 Scene backdrop covers the frame; wider, wrapping name plates; zombie hand above the plate; more room above the HUD. [R2, R3]
- [x] 9.5 One feedback dock for the download note and undo toast, with reserved space so it never hides content. [R9.1]
- [x] 9.6 Daylight list: summary beside "Next to bite" with saved total, four-up facts, even action grid; readable welcome card; outlined light sprites. [R4.2]
- [x] 9.7 360 px fixes: Séance overflow, equal-width buttons, one-row header, focus ring only for keyboard focus. [R4.1, R9.1]
- [x] 9.8 Tests updated (header toggles, feedback dock, Add trial layout, plate wrapping); screenshots refreshed. [R9.1, R9.2]

## Phase 10: Interaction animations (R7.4)
- [x] 10.1 Motion gate `:root[data-juice]` from prefers-reduced-motion and Calm mode; all new CSS scoped under it. [R7.1, R7.4]
- [x] 10.2 Bury: dirt-burst particles, drop with squash-and-settle, 2-3 px scene shake (`GraveFx`, `Gravestone`, `Cemetery`). [R7.4]
- [x] 10.3 Select: hover lift and glow, snapping pixel bracket, details sidebar steps in. [R7.4]
- [x] 10.4 Exorcise in time: white flash, ghost wisps, sparkles; saved coins count up with a "+$x" pop; shared `useCountUp` also drives the Mausoleum. [R7.3, R7.4]
- [x] 10.5 Late cancel: grey dust, no flash, no coins. [R7.4, honest-savings]
- [x] 10.6 Buttons and HUD: press-down, stepped XP fill, LEVEL UP / QUEST COMPLETE flourish, toast slide-in bounce. [R7.4]
- [x] 10.7 Séance: scanning shimmer and staggered pop-in of found trials. [R7.4]
- [x] 10.8 Calendar: bell wobble in the feedback dock on each .ics download. [R7.4]
- [x] 10.9 Tests: count-up lands exactly (property), effects off under reduced motion and Calm, components still render (`src/features/atmosphere/juice.test.tsx`, `src/app/juice.test.tsx`). [R9.1]
