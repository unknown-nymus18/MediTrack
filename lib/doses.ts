import { useEffect, useState, useSyncExternalStore } from "react";
import { db } from "./db";
import {
  addDays,
  fromDateKey,
  getDosesForDay,
  type Medication,
  type ScheduledDose,
} from "./medications";

/**
 * Records of scheduled doses the user marked as taken or skipped.
 *
 * A scheduled dose with no record is derived from the clock: upcoming before
 * its time, due for DUE_WINDOW_MINUTES after it, then missed.
 */

export type RecordedStatus = "taken" | "skipped";
export type DoseStatus = RecordedStatus | "upcoming" | "due" | "missed";
/** A dose whose time has passed: what actually happened. */
export type OutcomeStatus = RecordedStatus | "missed";

export function isOutcome(status: DoseStatus): status is OutcomeStatus {
  return status === "taken" || status === "skipped" || status === "missed";
}

export type DoseLog = {
  medicationId: string;
  dateKey: string;
  timeKey: string;
  status: RecordedStatus;
  recordedAt: Date;
};

export const DUE_WINDOW_MINUTES = 60;

type Row = {
  medication_id: string;
  date: string;
  time: string;
  status: RecordedStatus;
  recorded_at: string;
};

const logKey = (medicationId: string, dateKey: string, timeKey: string) =>
  `${medicationId}|${dateKey}|${timeKey}`;

// ---- Store ------------------------------------------------------------------

let cache: Map<string, DoseLog> | null = null;
const listeners = new Set<() => void>();

function load() {
  const map = new Map<string, DoseLog>();
  for (const row of db.getAllSync<Row>("SELECT * FROM dose_logs")) {
    map.set(logKey(row.medication_id, row.date, row.time), {
      medicationId: row.medication_id,
      dateKey: row.date,
      timeKey: row.time,
      status: row.status,
      recordedAt: new Date(row.recorded_at),
    });
  }
  return map;
}

function getLogs() {
  cache ??= load();
  return cache;
}

function refresh() {
  cache = load();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** All dose records, keyed like ScheduledDose.key. */
export function useDoseLogs(): Map<string, DoseLog> {
  return useSyncExternalStore(subscribe, getLogs);
}

export function recordDose(dose: ScheduledDose, status: RecordedStatus) {
  db.runSync(
    `INSERT OR REPLACE INTO dose_logs (medication_id, date, time, status, recorded_at)
     VALUES (?, ?, ?, ?, ?)`,
    [
      dose.medication.id,
      dose.dateKey,
      dose.timeKey,
      status,
      new Date().toISOString(),
    ],
  );
  refresh();
}

export function clearDoseRecord(dose: ScheduledDose) {
  db.runSync(
    "DELETE FROM dose_logs WHERE medication_id = ? AND date = ? AND time = ?",
    [dose.medication.id, dose.dateKey, dose.timeKey],
  );
  refresh();
}

// ---- Status -----------------------------------------------------------------

export function getDoseStatus(
  dose: ScheduledDose,
  logs: Map<string, DoseLog>,
  now: Date,
): DoseStatus {
  const log = logs.get(dose.key);
  if (log) return log.status;
  const minutesLate = (now.getTime() - dose.at.getTime()) / 60_000;
  if (minutesLate < 0) return "upcoming";
  if (minutesLate <= DUE_WINDOW_MINUTES) return "due";
  return "missed";
}

/** The current time, refreshed every minute so derived statuses stay fresh. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const LOOKAHEAD_DAYS = 14;

/**
 * The dose a reminder is about. With a day and time (from a notification),
 * that exact dose. Otherwise the most useful one to act on: today's due dose,
 * then today's latest missed dose, then the next upcoming dose.
 */
export function findReminderDose(
  medication: Medication,
  logs: Map<string, DoseLog>,
  now: Date,
  target?: { dateKey?: string; timeKey?: string },
): ScheduledDose | undefined {
  if (target?.dateKey && target.timeKey) {
    return getDosesForDay([medication], fromDateKey(target.dateKey)).find(
      (dose) => dose.timeKey === target.timeKey,
    );
  }

  const today = getDosesForDay([medication], now);
  const statusOf = (dose: ScheduledDose) => getDoseStatus(dose, logs, now);
  const due = today.find((dose) => statusOf(dose) === "due");
  if (due) return due;
  const missed = today.filter((dose) => statusOf(dose) === "missed").pop();
  if (missed) return missed;

  for (let i = 0; i <= LOOKAHEAD_DAYS; i++) {
    const next = getDosesForDay([medication], addDays(now, i)).find(
      (dose) => statusOf(dose) === "upcoming",
    );
    if (next) return next;
  }
  return undefined;
}
