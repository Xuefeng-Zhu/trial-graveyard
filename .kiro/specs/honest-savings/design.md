# Design: Honest Savings

Follows `.kiro/steering/`. Requirement IDs (S1..S6) refer to `requirements.md`.

## 1. One rule, in the domain

`src/domain/savings.ts`

```ts
type CancellationKind = 'dodged' | 'stopped';
cancellationKind(g): CancellationKind | undefined  // undefined unless status === 'cancelled'
isDodged(g) = cancellationKind(g) === 'dodged'
savedCents(g) = isDodged(g) ? g.priceCents : 0
totalSavedByCurrency(graves)            // dodged graves only
totalStoppedMonthlyByCurrency(graves)   // stopped graves, monthlyCents(price, cadence)
stoppedEpitaph(g), STOPPED_TEXT
```

`cancellationKind` compares `Date.parse(cancelledAt) < Date.parse(chargeAt)`. Both strings carry an offset, so `Date.parse` yields absolute instants and the machine's timezone never matters (S1.1). A missing or unparseable `cancelledAt` gives `NaN`, and `NaN < x` is false, so it falls to `stopped` (S1.2). The boundary instant itself is `stopped`, matching `stageForRemaining`, where `R <= 0` is overdue.

Everything else derives from these:
- `getViewState` tombstones gain `dodged: boolean`; `savedCents` is 0 and the epitaph is the stopped one when not dodged.
- `summarize` (selectors) returns `cancelledCount` (dodged), `saved`, `stoppedCount` and `stopped`. `deriveStats` passes them through, so stats and saved totals cannot disagree (S2.1).
- `formatEpitaph` (details panel) and `buildShareSummary` use `isDodged`.
- `formatStopped(count, totals)` in `stats.ts` renders "1 trial, $7.99/mo".

`toLocalIso(date, withMs)` keeps milliseconds when asked; `cancelGrave` uses it (S1.3).

## 2. UI

| Place | Dodged | Stopped |
| --- | --- | --- |
| Name plate (`plateText`) | "$11.99 saved" | "Renewals stopped" |
| Screen-reader status (`longStatus`) | "Cancelled, saved $11.99" | "Cancelled after the charge, stops future renewals" |
| Daylight status badge | "Tombstone, resting in peace" | "Tombstone, renewals stopped" |
| Celebration | coins + "$11.99 saved" | particles only + "Cancelled after the charge. Future renewals stopped." |
| Mausoleum / Daylight Mausoleum | counted | `StoppedNote` line, not counted |
| Stats | Trials survived, Dollars dodged | "Renewals stopped (cancelled after the charge)" row |
| Share card | counted | not counted; button hidden if nothing was dodged |

`App.celebrate(id, now)` decides with `isDodged({ ...grave, status: 'cancelled', cancelledAt: toLocalIso(now, true) })`, the same instant the store records. `ExorcismPanel` takes `now` and switches its intro copy when `remainingMs <= 0` (S3.4).

## 3. Reminders

`src/domain/haunting.ts`
- `remindersAhead(chargeAt, now)` returns the haunting alarms (48 h before, morning of) strictly after `now`. `buildHauntingIcs` now builds its events from it, so the sidebar and the file cannot disagree (S5.3).
- `alarmsText(ahead)` gives "Alarms: 2 days before, morning of" or the no-alarms nudge.
- `CALENDAR_HINT_TEXT` is the shared hint, rendered as a hint span with an id that both calendar buttons reference via `aria-describedby`.

## 4. Demo

`loadDemo` takes an optional cancel offset per demo trial. Banshee Box charges 3 days ago and was cancelled 5 days ago (created 7 days before that), so it is a real saved tombstone and "average days used" reads 7.0 days.

## 5. Testing

- `src/domain/cancelBoundary.properties.test.ts`: P-S1 (iff rule under mixed offsets, biased to -1/0/+1 ms), P-S2 (late cancel never moves a saved figure), P-S3 (date-only charge at 09:00 local against a `toLocalIso(now, true)` stamp), P-S4 (dodged and stopped partition the cancelled graves).
- `arbGrave` now gives cancelled graves a `cancelledAt` near the charge (or none), so every existing savings property exercises both kinds.
- Component and App tests cover the late-cancel flow end to end, the celebration without coins, the exorcism copy, the share gate and the alarms line.
