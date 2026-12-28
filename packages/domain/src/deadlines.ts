import type { LocalDate, NotificationPreference, WorkCalendar } from "@strata/contracts";
import { diffWorkingDays } from "./calendar";

export interface DeadlineEvaluation {
  shouldRemind: boolean;
  reminderType: "upcoming" | "overdue" | null;
  suppressedByQuietHours: boolean;
  dedupKey: string;
}

export function isInQuietHours(localHourMinute: string, start: string, end: string): boolean {
  if (start === end) return false;
  // Wraps overnight (e.g. 21:00 to 08:00)
  if (start > end) {
    return localHourMinute >= start || localHourMinute < end;
  }
  return localHourMinute >= start && localHourMinute < end;
}

export function evaluateDeadlineReminder(params: {
  taskId: string;
  taskVersion: number;
  taskDone: boolean;
  dueDate: LocalDate | null;
  asOfDate: LocalDate;
  localTimeHHMM: string;
  calendar: WorkCalendar;
  pref: NotificationPreference;
}): DeadlineEvaluation {
  const empty: DeadlineEvaluation = {
    shouldRemind: false,
    reminderType: null,
    suppressedByQuietHours: false,
    dedupKey: "",
  };
  if (!params.pref.enableDeadlineReminders || params.taskDone || !params.dueDate) {
    return empty;
  }
  const workingDaysUntilDue = diffWorkingDays(params.asOfDate, params.dueDate, params.calendar);
  let reminderType: "upcoming" | "overdue" | null = null;
  if (workingDaysUntilDue === 1) reminderType = "upcoming";
  else if (workingDaysUntilDue < 0) reminderType = "overdue";
  if (!reminderType) return empty;

  const quiet = isInQuietHours(
    params.localTimeHHMM,
    params.pref.quietHoursStart,
    params.pref.quietHoursEnd,
  );
  return {
    shouldRemind: !quiet,
    reminderType,
    suppressedByQuietHours: quiet,
    dedupKey: `deadline:${params.pref.userId}:${params.taskId}:v${params.taskVersion}:${reminderType}`,
  };
}
