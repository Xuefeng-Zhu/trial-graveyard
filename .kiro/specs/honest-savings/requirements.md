# Requirements: Honest Savings

Source: a judge review of the live demo. Cancelling a trial whose charge date had already passed still added its price to "Dollars dodged", the saved coins and souls saved, so the core payoff was easy to fake. This spec makes every saved figure count only charges that were really dodged, and makes the calendar reminders easier to understand.

It amends `trial-graveyard-mvp` R3.3, R4.2, R4.3 and P-M3b/P-M6, `before-the-bite` B3.4 and B4.1, and `haunted-polish` H2.5. Where they disagree, this spec wins.

## Glossary
- **Charge instant**: `chargeAt`, an ISO 8601 string with an offset. A date-only form value means 09:00 local that day.
- **Cancel instant**: `cancelledAt`, recorded with millisecond precision when the user confirms "I cancelled" or "It's exorcised".
- **Dodged** (saved before the bite): a cancelled grave whose cancel instant is strictly before its charge instant.
- **Stopped** (renewals stopped): a cancelled grave cancelled at or after its charge instant, or with no readable cancel instant. The first charge most likely happened; cancelling stops future renewals only.

## S1. The saved rule
1. A cancelled grave SHALL count as saved only WHEN `cancelledAt < chargeAt`, compared as absolute instants (the same way `remainingMs` compares them), so the result never depends on the device's timezone or the offsets the strings were written in.
2. WHEN `cancelledAt >= chargeAt`, or `cancelledAt` is missing or unparseable, THE grave SHALL NOT add to any saved figure.
3. THE store SHALL record `cancelledAt` with milliseconds, so a cancel a moment after the charge never rounds down to "before" it.
4. A late cancellation SHALL still set the status to `cancelled` and show a tombstone, because it stops future charges.

## S2. Every saved figure agrees
1. THE scene's saved-coins badge, the Mausoleum "souls saved", Daylight "Saved so far", "Dollars dodged", "Trials survived", the share card and the celebration SHALL all use the S1 rule from one domain function.
2. "Trials survived" SHALL count dodged graves only, and SHALL be labelled "Trials survived (cancelled before the charge)".
3. THE Savings stats SHALL show a separate "Renewals stopped (cancelled after the charge)" figure: the number of stopped graves and their monthly-equivalent cost per currency ("1 trial, $7.99/mo"). It SHALL never be added to a saved total.
4. THE Mausoleum (scene and Daylight) SHALL show "Renewals stopped after the charge: ... Not counted as saved." only when a stopped grave exists.
5. THE share button SHALL appear only when at least one grave was dodged.
6. Cosmetic XP and the daily quest still reward any confirmed cancellation. They never show or change money (unchanged from `retro-pixel-graveyard`).

## S3. Honest copy for late cancels
1. A stopped tombstone SHALL read "Here lies {name}. Cancelled after the charge, stops future renewals." Its name plate SHALL say "Renewals stopped" instead of "$x saved".
2. THE details epitaph SHALL read "Here lies {name} · renewals stopped after the charge · slain {Mon YYYY}"; a dodged one reads "... · {price} saved · ...".
3. WHEN a stopped grave is confirmed, THE celebration SHALL show "Cancelled after the charge. Future renewals stopped." with no coins and no "saved" amount.
4. WHEN the exorcism panel opens for an overdue trial, it SHALL say the charge has probably been taken and that exorcising stops future renewals but will not count as money saved.

## S4. Demo data
1. THE demo graveyard SHALL include at least one tombstone that was cancelled before its charge (Banshee Box, "$11.99 saved").
2. THE overdue demo trial (Hollowtv) SHALL stay active, so exorcising it shows the honest late-cancel path.

## S5. Reminders made clear
1. Next to "Add to calendar" and "Add haunting to calendar" (details sidebar, Daylight list and Savings), THE app SHALL say briefly that each downloads a calendar file (.ics) with alarms before the charge, linked to the buttons with `aria-describedby`.
2. THE details sidebar SHALL show which haunting alarms are still ahead, e.g. "Alarms: 2 days before, morning of", followed by their times. Passed alarms SHALL drop out. With none left it SHALL say "No alarms left before this charge. Cancel now instead."
3. THE alarms listed SHALL be exactly the alarms in a haunting file downloaded at the same moment.

## S6. Tests
1. Unit tests SHALL cover a cancel 1 ms before, exactly at and 1 ms after the charge, a missing or unreadable cancel time, and mixed offsets.
2. A fast-check property SHALL show that for any charge instant, any cancel offset and any pair of real-world UTC offsets, the grave counts as saved if and only if `cancelledAt < chargeAt`.
3. Properties SHALL show that a late cancel never changes any saved total, and that every cancelled grave is exactly one of dodged or stopped.
