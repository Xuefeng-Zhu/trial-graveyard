import { addMinutes, parseISO, setHours, startOfHour, subHours } from 'date-fns';
import { escapeText, foldLine } from './ics';
import { formatMoney } from './savings';
import type { Grave } from './trial';

const CRLF = '\r\n';
export const MORNING_HOUR = 9;
export const EARLY_HOURS = 48;
const EVENT_MINUTES = 30;

export interface Reminders {
  /** 48 hours before the charge. */
  early: Date;
  /** 09:00 local on the charge date, never later than the charge itself. */
  morning: Date;
}

/** Reminder instants for a charge time. Neither is ever after `chargeAt`. */
export function reminderTimes(chargeAt: Date): Reminders {
  // Local 09:00 on the charge date. setHours uses local time, so DST shifts are handled.
  const nineLocal = setHours(startOfHour(chargeAt), MORNING_HOUR);
  const morning = nineLocal.getTime() <= chargeAt.getTime() ? nineLocal : chargeAt;
  return { early: subHours(chargeAt, EARLY_HOURS), morning };
}

/** Shown next to "Add to calendar": what the download is and when it rings. */
export const CALENDAR_HINT_TEXT =
  'Both download a calendar file (.ics) with alarms before the charge. The haunting file rings 2 days before and the morning of.';

export type ReminderKind = '48h' | 'morning';

export interface ReminderAhead {
  kind: ReminderKind;
  /** Short label for the sidebar, e.g. "2 days before". */
  label: string;
  at: Date;
}

const REMINDER_LABELS: Record<ReminderKind, string> = { '48h': '2 days before', morning: 'morning of' };

/**
 * The haunting alarms still ahead of `now`, in time order. These are exactly the alarms the
 * haunting calendar file contains when it is downloaded at `now` (reminders not after `now` are dropped).
 */
export function remindersAhead(chargeAt: Date, now: Date): ReminderAhead[] {
  if (Number.isNaN(chargeAt.getTime())) return [];
  const { early, morning } = reminderTimes(chargeAt);
  const all: ReminderAhead[] = [
    { kind: '48h', label: REMINDER_LABELS['48h'], at: early },
    { kind: 'morning', label: REMINDER_LABELS.morning, at: morning },
  ];
  return all.filter((r) => r.at.getTime() > now.getTime());
}

/** "Alarms: 2 days before, morning of", or a nudge when every alarm has already passed. */
export function alarmsText(ahead: readonly ReminderAhead[]): string {
  return ahead.length > 0
    ? `Alarms: ${ahead.map((r) => r.label).join(', ')}`
    : 'No alarms left before this charge. Cancel now instead.';
}

function utcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function eventLines(grave: Grave, kind: ReminderKind, at: Date, stamp: string): string[] {
  const price = formatMoney(grave.priceCents, grave.currency);
  const summary =
    kind === '48h'
      ? `${grave.name} turns in 48 hours: ${price} charge`
      : `${grave.name} turns today: ${price} charge`;
  const description = grave.cancelUrl
    ? `Exorcise it here: ${grave.cancelUrl}`
    : 'No cancel link saved for this one.';
  return [
    'BEGIN:VEVENT',
    `UID:${escapeText(grave.id)}-${kind}@trial-graveyard`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utcStamp(at)}`,
    `DTEND:${utcStamp(addMinutes(at, EVENT_MINUTES))}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(summary)}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
  ];
}

/**
 * Builds an iCalendar document with two haunting reminders per grave (48h before and the
 * morning of the charge), each with a VALARM. Reminders not after `now` are skipped. Graves with an unparseable charge date are skipped.
 */
export function buildHauntingIcs(graves: readonly Grave[], now: Date): string {
  const stamp = utcStamp(now);
  const events = graves
    .flatMap((g) => remindersAhead(parseISO(g.chargeAt), now).flatMap((r) => eventLines(g, r.kind, r.at, stamp)));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Trial Graveyard//Hauntings//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}

