import type { LocalDate, WorkCalendar } from "@strata/contracts";

function parseLocalDate(d: LocalDate): Date {
  const parts = d.split("-").map(Number);
  const y = parts[0] ?? 2027;
  const m = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  // Use UTC noon to avoid any DST boundary shifting the calendar day
  return new Date(Date.UTC(y, m - 1, day, 12, 0, 0, 0));
}

function formatLocalDate(dt: Date): LocalDate {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isWorkingDay(date: LocalDate, calendar: WorkCalendar): boolean {
  const dt = parseLocalDate(date);
  const dow = dt.getUTCDay();
  if (!calendar.workdays.includes(dow)) return false;
  if (calendar.holidays.includes(date)) return false;
  return true;
}

export function nextCalendarDay(date: LocalDate, offsetDays = 1): LocalDate {
  const dt = parseLocalDate(date);
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return formatLocalDate(dt);
}

export function nextWorkingDay(date: LocalDate, calendar: WorkCalendar): LocalDate {
  let cursor = nextCalendarDay(date, 1);
  let guard = 0;
  while (!isWorkingDay(cursor, calendar)) {
    cursor = nextCalendarDay(cursor, 1);
    if (++guard > 366) throw new Error("Calendar has no working days within a year.");
  }
  return cursor;
}

export function ensureWorkingDay(date: LocalDate, calendar: WorkCalendar): LocalDate {
  if (isWorkingDay(date, calendar)) return date;
  return nextWorkingDay(date, calendar);
}

/**
 * Adds `days` working days to `start`.
 * If `inclusive` is true, duration d uses d inclusive working days:
 * e.g. start=Thu Mar 4, d=2 => finish=Fri Mar 5.
 */
export function addWorkingDays(
  start: LocalDate,
  days: number,
  calendar: WorkCalendar,
  inclusive = false,
): LocalDate {
  let current = ensureWorkingDay(start, calendar);
  if (days <= 0) return current;
  let remaining = inclusive ? days - 1 : days;
  let guard = 0;
  while (remaining > 0) {
    current = nextWorkingDay(current, calendar);
    remaining--;
    if (++guard > 2000) throw new Error("Working day calculation exceeded bounds.");
  }
  return current;
}

/**
 * Signed working-day difference: `later - earlier`.
 * Same day = 0. Thu -> Fri = 1. Fri -> Mon = 1 (skipping weekend).
 */
export function diffWorkingDays(
  earlier: LocalDate,
  later: LocalDate,
  calendar: WorkCalendar,
): number {
  if (earlier === later) return 0;
  const isForward = later > earlier;
  const from = isForward ? earlier : later;
  const to = isForward ? later : earlier;
  let count = 0;
  let cursor = nextCalendarDay(from, 1);
  let guard = 0;
  while (cursor <= to) {
    if (isWorkingDay(cursor, calendar)) count++;
    cursor = nextCalendarDay(cursor, 1);
    if (++guard > 4000) throw new Error("Date diff exceeded bounds.");
  }
  return isForward ? count : -count;
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function maxLocalDate(dates: LocalDate[]): LocalDate | null {
  if (dates.length === 0) return null;
  let best = dates[0]!;
  for (const d of dates) {
    if (d > best) best = d;
  }
  return best;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatShortDate(date: LocalDate | null, includeWeekday = true): string {
  if (!date) return "TBD";
  const dt = parseLocalDate(date);
  const mon = MONTHS[dt.getUTCMonth()] ?? "";
  const day = dt.getUTCDate();
  if (!includeWeekday) return `${mon} ${day}`;
  const wk = WEEKDAYS[dt.getUTCDay()] ?? "";
  return `${wk} ${mon} ${day}`;
}

export function formatDayRange(start: LocalDate | null, finish: LocalDate | null): string {
  if (!finish) return "Unknown";
  if (!start || start === finish) return formatShortDate(finish);
  return `${formatShortDate(start)}–${formatShortDate(finish)}`;
}

export function listDatesInRange(start: LocalDate, end: LocalDate): LocalDate[] {
  const result: LocalDate[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 180) {
    result.push(cursor);
    cursor = nextCalendarDay(cursor, 1);
    guard++;
  }
  return result;
}
