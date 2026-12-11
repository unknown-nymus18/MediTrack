import { db } from "./db";
import { useSyncExternalStore } from "react";

// ---- Options ----------------------------------------------------------------

export const MEDICATION_TYPES = [
  "Tablet",
  "Capsule",
  "Softgel",
  "Liquid",
  "Injection",
  "Inhaler",
  "Drops",
  "Cream",
] as const;
export type MedicationType = (typeof MEDICATION_TYPES)[number];

// Unit used for quantity / refill threshold, e.g. "30 tablets".
export const UNITS: Record<MedicationType, string> = {
  Tablet: "tablets",
  Capsule: "capsules",
  Softgel: "softgels",
  Liquid: "ml",
  Injection: "doses",
  Inhaler: "puffs",
  Drops: "ml",
  Cream: "applications",
};

export const FREQUENCIES = [
  "Once daily",
  "Twice daily",
  "3 times daily",
  "Every other day",
  "Weekly",
  "As needed",
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** How many administration times a frequency needs (0 = no reminders). */
export function timesPerDay(frequency: Frequency): number {
  switch (frequency) {
    case "Twice daily":
      return 2;
    case "3 times daily":
      return 3;
    case "As needed":
      return 0;
    default:
      return 1;
  }
}

// ---- Types ------------------------------------------------------------------

export type DoseTime = { hour: number; minute: number };

export type Medication = {
  id: string;
  name: string;
  form: MedicationType;
  dosage: string;
  frequency: Frequency;
  /** Administration times, sorted. Empty for "As needed". */
  times: DoseTime[];
  /** Local calendar day, "YYYY-MM-DD". */
  startDate: string;
  /** Last day of treatment, "YYYY-MM-DD", or null when ongoing. */
  endDate: string | null;
  instructions: string;
  clinician: string;
  quantity: number | null;
  refillThreshold: number | null;
  createdAt: string;
  /** ISO time the user stopped the medication, or null. */
  discontinuedAt: string | null;
};

export type NewMedication = Omit<
  Medication,
  "id" | "createdAt" | "discontinuedAt"
>;

export type MedicationStatus = "active" | "discontinued";

/**
 * Splits "500 mg · 1 tablet with breakfast" into a strength for the subtitle
 * and directions for the highlight card. Without a "·" the whole text is the
 * directions.
 */
export function splitDosage(dosage: string) {
  const parts = dosage
    .split("·")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return { strength: "", directions: dosage };
  return { strength: parts[0], directions: parts.slice(1).join(" · ") };
}

// ---- Date helpers -----------------------------------------------------------

export function toDateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Parses "YYYY-MM-DD" as local midnight. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDoseTime({ hour, minute }: DoseTime): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** A medication is discontinued once its end date has passed. */
export function getStatus(
  medication: Medication,
  today: Date = new Date(),
): MedicationStatus {
  if (medication.discontinuedAt !== null) return "discontinued";
  return medication.endDate !== null && medication.endDate < toDateKey(today)
    ? "discontinued"
    : "active";
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** "HH:MM" (24h), used to identify a dose time in the dose log. */
export function toTimeKey({ hour, minute }: DoseTime): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Whether the medication has scheduled doses on this calendar day. */
export function isScheduledOn(medication: Medication, day: Date): boolean {
  if (medication.times.length === 0) return false;
  const date = startOfDay(day);
  const start = fromDateKey(medication.startDate);
  if (date < start) return false;
  if (medication.endDate && date > fromDateKey(medication.endDate)) {
    return false;
  }
  if (
    medication.discontinuedAt &&
    date > startOfDay(new Date(medication.discontinuedAt))
  ) {
    return false;
  }
  switch (medication.frequency) {
    case "Every other day":
      return Math.round((date.getTime() - start.getTime()) / DAY_MS) % 2 === 0;
    case "Weekly":
      return date.getDay() === start.getDay();
    case "As needed":
      return false;
    default:
      return true;
  }
}

export type ScheduledDose = {
  /** Unique per medication, day and time. */
  key: string;
  medication: Medication;
  time: DoseTime;
  dateKey: string;
  timeKey: string;
  at: Date;
};

/** Every scheduled dose on a calendar day, in time order. */
export function getDosesForDay(
  medications: Medication[],
  day: Date,
): ScheduledDose[] {
  const dateKey = toDateKey(day);
  const doses: ScheduledDose[] = [];
  for (const medication of medications) {
    if (!isScheduledOn(medication, day)) continue;
    const stoppedAt = medication.discontinuedAt
      ? new Date(medication.discontinuedAt)
      : null;
    for (const time of medication.times) {
      const at = startOfDay(day);
      at.setHours(time.hour, time.minute, 0, 0);
      // Doses after the medication was stopped are no longer scheduled.
      if (stoppedAt && at > stoppedAt) continue;
      const timeKey = toTimeKey(time);
      doses.push({
        key: `${medication.id}|${dateKey}|${timeKey}`,
        medication,
        time,
        dateKey,
        timeKey,
        at,
      });
    }
  }
  return doses.sort(
    (a, b) =>
      a.at.getTime() - b.at.getTime() ||
      a.medication.name.localeCompare(b.medication.name),
  );
}

// ---- Database ---------------------------------------------------------------

type Row = {
  id: string;
  name: string;
  form: string;
  dosage: string;
  frequency: string;
  times: string;
  start_date: string;
  end_date: string | null;
  instructions: string;
  clinician: string;
  quantity: number | null;
  refill_threshold: number | null;
  created_at: string;
  discontinued_at: string | null;
};

function fromRow(row: Row): Medication {
  return {
    id: row.id,
    name: row.name,
    form: row.form as MedicationType,
    dosage: row.dosage,
    frequency: row.frequency as Frequency,
    times: JSON.parse(row.times) as DoseTime[],
    startDate: row.start_date,
    endDate: row.end_date,
    instructions: row.instructions,
    clinician: row.clinician,
    quantity: row.quantity,
    refillThreshold: row.refill_threshold,
    createdAt: row.created_at,
    discontinuedAt: row.discontinued_at,
  };
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---- Store (shared across screens) ------------------------------------------

let cache: Medication[] | null = null;
const listeners = new Set<() => void>();

function load(): Medication[] {
  return db
    .getAllSync<Row>("SELECT * FROM medications ORDER BY name COLLATE NOCASE")
    .map(fromRow);
}

/** All saved medications, sorted by name. */
export function getMedications(): Medication[] {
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

/** Subscribe to medication changes. Returns an unsubscribe function. */
export const onMedicationsChange = subscribe;

export function addMedication(input: NewMedication): Medication {
  const medication: Medication = {
    ...input,
    times: [...input.times].sort(
      (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute),
    ),
    id: newId(),
    createdAt: new Date().toISOString(),
    discontinuedAt: null,
  };

  db.runSync(
    `INSERT INTO medications (
      id, name, form, dosage, frequency, times, start_date, end_date,
      instructions, clinician, quantity, refill_threshold, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      medication.id,
      medication.name,
      medication.form,
      medication.dosage,
      medication.frequency,
      JSON.stringify(medication.times),
      medication.startDate,
      medication.endDate,
      medication.instructions,
      medication.clinician,
      medication.quantity,
      medication.refillThreshold,
      medication.createdAt,
    ],
  );

  refresh();
  return medication;
}

const sortTimes = (times: DoseTime[]) =>
  [...times].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));

const COLUMNS: Record<keyof NewMedication, string> = {
  name: "name",
  form: "form",
  dosage: "dosage",
  frequency: "frequency",
  times: "times",
  startDate: "start_date",
  endDate: "end_date",
  instructions: "instructions",
  clinician: "clinician",
  quantity: "quantity",
  refillThreshold: "refill_threshold",
};

/** Updates the given fields of a saved medication. */
export function updateMedication(
  id: string,
  changes: Partial<NewMedication>,
): void {
  const entries = (Object.keys(changes) as (keyof NewMedication)[]).filter(
    (key) => changes[key] !== undefined,
  );
  if (entries.length === 0) return;

  const values = entries.map((key) =>
    key === "times"
      ? JSON.stringify(sortTimes(changes.times ?? []))
      : (changes[key] as string | number | null),
  );
  db.runSync(
    `UPDATE medications SET ${entries
      .map((key) => `${COLUMNS[key]} = ?`)
      .join(", ")} WHERE id = ?`,
    [...values, id],
  );
  refresh();
}

/** Stops (or resumes) a medication. Stopping cancels its future doses. */
export function setDiscontinued(id: string, discontinued: boolean): void {
  db.runSync("UPDATE medications SET discontinued_at = ? WHERE id = ?", [
    discontinued ? new Date().toISOString() : null,
    id,
  ]);
  refresh();
}

export function deleteMedication(id: string): void {
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM dose_logs WHERE medication_id = ?", [id]);
    db.runSync("DELETE FROM medications WHERE id = ?", [id]);
  });
  refresh();
}

// ---- Hooks ------------------------------------------------------------------

export function useMedications(): Medication[] {
  return useSyncExternalStore(subscribe, getMedications);
}

export function useMedication(id: string | undefined): Medication | undefined {
  const medications = useMedications();
  return id ? medications.find((m) => m.id === id) : undefined;
}
