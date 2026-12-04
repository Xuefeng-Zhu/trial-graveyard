# Trial Graveyard

A haunted free-trial tracker: every trial is a grave that cracks open as its charge nears, and you exorcise it before it bites.

**Live:** https://trial-graveyard.vercel.app/ · **Demo video:** https://youtu.be/dc54PnmYxeM · **Repo:** https://github.com/Xuefeng-Zhu/trial-graveyard

![The Trial Graveyard at 1440px: pixel gravestones cracking as charges near, the reaper on the path, the at-risk and saved totals, the details sidebar and the Exorcise Trials button](docs/screenshots/retro-pixel-desktop-1440.png)

## Try it in 3 clicks

1. **Summon demo graveyard** on the welcome screen (it is also in Settings).
2. **Pick the red cracked grave**, Wraithwave Premium (3h left).
3. **Exorcise** it in the sidebar, then confirm "It's exorcised". It becomes a tombstone and the saved coins go up by $11.99.

Try the overdue Hollowtv grave too. Its charge date has passed, so exorcising it stops future renewals but does not count as money saved.

Built with Kiro for Kiroween 2026 (Costume Contest). The app is local-first, needs no account and works offline after the first visit (service worker precache). Screenshot OCR is the one exception: its engine and English data download on first use and are cached after that. Receipt images never leave the device.

## Run it

```sh
npm ci          # install
npm run dev     # dev server
npm test        # unit and property tests (Vitest), with a 100% coverage gate on src/domain/
npx vitest run  # the same tests without coverage
npm run typecheck
npm run build   # typecheck, then build to dist/ (base path /trial-graveyard/ unless VERCEL or VITE_BASE is set, see Deploy)
npm run preview # serve the production build
```

## Before the bite

Trial Graveyard catches free trials before the first charge. The graveyard view leads with the trial closest to charging, then gives you four ways to kill it in time.

- **Countdown hero:** the next trial to charge is featured with a live "turns in 2d 5h" countdown and the amount. It is calm beyond 7 days, uneasy within 7, restless within 3 days and rising within 24 hours. Rising shakes and glows, and stays still when you prefer reduced motion.
- **Calendar reminders:** "Add to calendar" downloads an `.ics` with an all-day event on the charge date and an alarm before it. "Add haunting to calendar" on any trial downloads an `.ics` with two reminders, 48 hours before the charge and at 09:00 local on the charge day (never after the charge itself). "Export all hauntings" bundles every active trial. Each reminder has a stable UID, so importing again updates it instead of duplicating. Everything is built in the browser. The details sidebar lists the alarms still ahead, for example "Alarms: 2 days before, morning of".
- **Exorcism:** "Exorcise" opens a panel with the service's cancel link and 2 to 4 steps from a local guide. Demo brands use `.example` links, and unknown services get generic steps plus a web search link. "It's exorcised" buries the trial and can be undone.
- **Honest savings:** a cancel counts as money saved only if it was confirmed before the charge date and time. Cancelling an overdue trial still buries it, because it stops future renewals, but its tombstone says "Cancelled after the charge, stops future renewals", it gets no coins and it never adds to saved, souls saved, dollars dodged or the share card. Savings shows those trials as a separate "Renewals stopped" figure. See `.kiro/specs/honest-savings/`.
- **Trial hacker stats:** trials survived (cancelled before the charge), dollars dodged, renewals stopped, average days used before cancelling and overdue trials, all derived from your graves.

## Deploy

The public base path is resolved in `vite.base.ts`: `VITE_BASE` if set, else `/` when `VERCEL` is set, else `/trial-graveyard/`. The PWA manifest `scope` and `start_url`, the workbox `navigateFallback` and Vite's `base` all use it, and runtime assets use `import.meta.env.BASE_URL`.

- **Vercel (the live app):** https://trial-graveyard.vercel.app/ is built from the repo. Vercel sets `VERCEL`, so the base becomes `/`. `vercel.json` sets the build command (`npm run build`), output directory (`dist`), the `vite` framework preset and an SPA rewrite of non-file routes to `/index.html`.
- **GitHub Pages (optional, not enabled):** `.github/workflows/deploy.yml` runs typecheck, tests and build on every push to `main` with the default `/trial-graveyard/` base and publishes `dist/`. It only serves a site once Pages is turned on in the repo settings (Source: GitHub Actions).
- **Anywhere else:** set `VITE_BASE` at build time, for example `VITE_BASE=/ npm run build` for a root domain or `VITE_BASE=/apps/graveyard/ npm run build` for a sub-path.

## Screenshots

Captured in headless Chromium with the demo graveyard loaded, after the demo QA pass in [PR #50](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/50). The visual target is `docs/design/concept-retro-pixel.png`.

![Mobile layout at 360px wide with one grave at a time and the bottom navigation](docs/screenshots/retro-pixel-mobile-360.png)

The link preview (Open Graph and Twitter card) is `public/og-image.png`, a 1200x630 crop of the desktop screenshot above.

## Retro Pixel design

- **Palette:** midnight `#120F23`, deep purple `#2C2142`, violet `#8B5CF6`, lavender `#B8A9D9`, toxic green `#A8FF60`, orange `#FFB14A`, red `#FF586E` and moonlight `#F2ECFF`. They are CSS custom properties in `src/design/tokens.css`, and `src/design/design.test.ts` checks the text and border pairs for WCAG contrast.
- **Fonts, self-hosted:** Press Start 2P (`@fontsource/press-start-2p`) for titles and HUD labels, Inter for body text and prices. Both ship in the bundle, so there are no font CDN requests and they work offline.
- **Pixel grid rules:** sprites are drawn from character maps in `src/design/pixel/` and rendered as SVG with `shape-rendering: crispEdges`. The 384x216 backdrop and the reaper are drawn with `image-rendering: pixelated` at a whole-number scale that follows the viewport width. Borders are 4px steps and there are no blurs or gradients on UI chrome.
- **Graveyard:** the scene fills the viewport. Gravestones sit in a wrapping row on the path (a swipeable snap row on phones) with the reaper beside the first one. The most urgent grave is outlined with green corner brackets by default. The details panel opens only when you activate a grave (a bottom sheet on phones).
- **States:** normal (plenty of time), approaching (7 days or less: cracks and a warning glow), critical (48 hours or less: red cracks, sparks and a zombie hand), kept (a plain stone) and cancelled (vines, with "$x saved" only when it was cancelled before the charge, otherwise "Renewals stopped"). The mapping is a pure function in `src/domain/pixelState.ts`.
- **Cosmetic XP:** levels, streaks, the daily quest and the collection of stone styles and decorations come from `src/domain/xp.ts`. XP never reads or writes the savings math, so the money totals are the same with or without it.
- **Motion, Calm and sound:** sparks, the rising hand, the reaper bob and the cancellation celebration run only when motion is allowed. That means no OS reduced-motion preference and Calm mode off. Sound cues are muted by default and follow the sound toggle.
- **Accessibility:** every grave is a button with a full text status for screen readers, targets are at least 44px, focus rings are visible, vitest-axe checks the main views, and the Daylight list stays available as a plain accessible view. The mobile nav is Graveyard, Quests, Add, Savings and Settings, and has no horizontal overflow at 360, 390, 430 and 768px.
- **Brands:** monogram tiles and fictional service names stand in for real logos.

## Inbox Séance

The crystal-ball button next to "Paste a receipt" opens the Inbox Séance. It connects to an inbox, scans receipt emails for trials, and lists what it found so you can review them and bury the ones you want.

- **How it works:** connect a provider, allow access in a consent step, watch the spirits count up as emails are read, then review each detected trial. Every row has a checkbox, a confidence label, a short source snippet and editable name, date, price and cadence. "Bury selected" adds the checked trials to the graveyard. Trials you already buried do not come back.
- **Mock provider:** for now the only provider is the "Haunted Demo Inbox", an in-memory inbox of fake receipts with relative dates. There are no network calls. Gmail and Outlook show as "coming soon" (see `src/lib/email/providers/README.md`).
- **Privacy:** everything stays on the device. Only the trials you confirm are stored, email bodies are never stored, and Disconnect (or closing the panel) clears everything the spirits saw. The panel explains this under "What the spirits can see".
- **Motion:** the scanning orb stays still when you prefer reduced motion.

## Image receipts

Under "Paste a receipt" you can also show the spirits a screenshot or photo of a confirmation. The text is read on your device and fills the same form as a pasted receipt.

- **How it works:** choose an image, take a photo (on mobile), drop one on the box, or paste one from the clipboard. The image is shrunk to about 1600 px on the long edge and turned gray, then read with [tesseract.js](https://github.com/naptha/tesseract.js) (English). A progress bar with a Cancel button shows while the spirits are deciphering. The fields are prefilled for you to check. A confidence hint and a collapsible "What the spirits read" section show the raw text, which you can fix and read again.
- **Try it:** "Try a sample screenshot" loads a generated Phantomflix receipt from `public/samples/` (made by `scripts/make-samples.py`, all data invented).
- **Lazy loading:** `tesseract.js` is loaded with a dynamic `import()` only after you pick an image, so it is a separate chunk and the main bundle does not grow. The worker, core and English data are fetched on first use and cached by the service worker (`tesseract-assets`), so image receipts work offline afterwards. These assets are not self-hosted: the first read contacts `cdn.jsdelivr.net` and `tessdata.projectnaptha.com`, which can see that the feature was used. The image itself is never sent, and the UI says so.
- **Privacy:** the image never leaves the device. Only the trial you confirm is saved, never the image or the OCR text. The UI says so, and also mentions the CDN download.
- **When it cannot read:** no text gives a friendly message and an "Enter it by hand" button that jumps to the form. A low-confidence read (under 40%) does not prefill the form, but keeps the raw text for you to fix and read again. A picture the browser cannot decode (HEIC, for example) gets its own message.
- **Testing:** OCR sits behind an `OcrEngine` interface (`src/lib/ocr/types.ts`). Tests use a fake engine and never download models.
- **Motion:** the progress shimmer stops when you prefer reduced motion.

## How Kiro built this

1. **Spec first.** The MVP started as `.kiro/specs/trial-graveyard-mvp/` (requirements, design, a phased task list), and the Kiro agent built it phase by phase from GitHub issues, one PR each (the commits carry its co-author trailer): scaffold and domain logic ([#4](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/4)), parser and persistence ([#6](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/6)), design system and Daylight list ([#9](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/9)), the graveyard scene ([#11](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/11)) and offline PWA ([#13](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/13)). Later features got their own specs: Inbox Séance ([#17](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/17)), image receipts ([#21](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/21)), haunted polish ([#23](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/23)) and before the bite ([#28](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/28)).
2. **A redesign through a spec.** The moonlit parallax look was replaced by writing `.kiro/specs/retro-pixel-graveyard/` first: palette, pixel sprites from character maps, cosmetic XP that may never touch money. That spec became [PR #35](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/35), and its tasks file is still the checklist for the layout.
3. **Matching a reference build.** [PR #49](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/49) aligned the UI with a separate build Codex made on another branch, which the team preferred ([issue #48](https://github.com/Xuefeng-Zhu/trial-graveyard/issues/48)). Kiro CLI on Opus kept main's features, data model and tests, added the layout as new requirements (R10) and design notes in the Retro Pixel spec, then rebuilt the header, framed scene, sidebar and phone carousel, and fixed issue #47 (backup import validation) in the same PR.
4. **Demo QA.** Kiro CLI drove the production build in headless Chromium at 1440, 1280 and 360px in both themes, and wrote down 18 bugs in [`docs/qa/ui-bugfix-2026-12-03.md`](docs/qa/ui-bugfix-2026-12-03.md). [PR #50](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/50) fixed them: the header shifting between tabs, stretched panels, the Add trial layout, toasts with no fixed place (now one feedback dock), the unbalanced Daylight list and mobile overflow. Codex reviewed the PR.
5. **Hooks.** `.kiro/hooks/` has five: test-on-save, domain-property-guard, spec-sync, a11y-check and spooky-copy. A review of [PR #15](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/15) found that the property guard ran `vitest run src/domain` without `--coverage`, so the 100% domain coverage gate was never checked, and that the a11y hook watched a folder that does not exist; [PR #19](https://github.com/Xuefeng-Zhu/trial-graveyard/pull/19) fixed both. That coverage check then earned its keep: during the honest-savings fix it failed with `haunting.ts` at 92.85% lines, and passed only after the new reminder function got unit tests and a property tying it to the `.ics` file.
6. **Steering keeps the costume on.** `.kiro/steering/product.md` fixes the metaphor (sealed, cracked, churning, zombie within 48 hours, tombstone, ghost, Mausoleum) and says spooky must never block usability. That is why every stage has a text label, Daylight mode is a full list view and the hooks check copy and accessibility against it. `tech.md` and `structure.md` keep domain logic pure, React-free and tested with `now` as a parameter.
7. **Property-based tests.** There are 78 `fc.assert` calls in 19 test files: stage boundaries, savings, the saved-before-the-charge rule across timezones, ICS folding and escaping, reminder times across DST and month ends, XP, the receipt parser and the email scanner.

### Kiro features used

| Feature | Where | What it does here |
|---|---|---|
| Steering | `.kiro/steering/` (product, structure, tech, mcp) | Keeps the haunted metaphor, stack and MCP usage consistent. |
| Specs (8) | `trial-graveyard-mvp` 36/36, `haunted-polish` 23/23, `inbox-seance` 20/20, `image-receipts` 23/23, `moonlit-cemetery` 32/32, `before-the-bite` 21/21, `retro-pixel-graveyard` 43/43, `honest-savings` 18/18 (tasks done/total, all in `.kiro/specs/`) | Requirements, design and tasks for every feature, including the redesign and the savings fix. |
| Hooks (5) | `.kiro/hooks/` | Test on save, domain property guard, spec sync, a11y check, spooky copy. |
| MCP | `.kiro/settings/mcp.json` | `fetch` for real cancellation and pricing pages, GitHub for follow-up issues. The token comes from `GITHUB_TOKEN`. |
| Property-based tests | `src/domain/`, `src/lib/parse/`, `src/lib/email/`, `src/lib/ocr/`, `src/state/` | 78 `fc.assert` calls in 19 files. |
| Agent PRs from issues | GitHub issues and PRs | Each phase was an issue that an agent closed with a pull request. |

## License

MIT, see [LICENSE](LICENSE).
