# Tasks: Honest Savings

Requirement references are in brackets.

- [x] 1. Spec
  - [x] 1.1 Write `requirements.md`, `design.md` and this file; point the older specs here. [all]

- [x] 2. Domain
  - [x] 2.1 `cancellationKind`, `isDodged`, `savedCents`, `totalSavedByCurrency`, `totalStoppedMonthlyByCurrency`, `stoppedEpitaph`. [S1, S3.1]
  - [x] 2.2 Tombstone `dodged` flag, `summarize` and `deriveStats` stopped figures, `formatStopped`, `formatEpitaph`, share summary. [S2]
  - [x] 2.3 `toLocalIso(date, withMs)`; the store records cancels with milliseconds. [S1.3]
  - [x] 2.4 `remindersAhead`, `alarmsText`, `CALENDAR_HINT_TEXT`; `buildHauntingIcs` built on `remindersAhead`. [S5]

- [x] 3. UI
  - [x] 3.1 Name plate, screen-reader status, Daylight badge and epitaphs for stopped graves. [S3.1, S3.2]
  - [x] 3.2 Celebration without coins for a late cancel; exorcism panel copy for overdue trials. [S3.3, S3.4]
  - [x] 3.3 Stats row and Mausoleum note for renewals stopped; share button gated on a dodged grave. [S2.2-S2.5]
  - [x] 3.4 Calendar hint next to the calendar buttons; alarms still ahead in the details sidebar and Daylight list. [S5.1, S5.2]

- [x] 4. Demo data
  - [x] 4.1 Banshee Box cancelled before its charge; Hollowtv stays overdue and active. [S4]

- [x] 5. Tests
  - [x] 5.1 Boundary unit tests and fast-check properties P-S1 to P-S4. [S6]
  - [x] 5.2 Update the savings, stats, selector, epitaph and share tests to the new rule. [S6]
  - [x] 5.3 App tests for the late-cancel flow and the alarms line. [S2, S3, S5]
