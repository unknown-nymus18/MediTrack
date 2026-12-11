import { openDatabaseSync } from "expo-sqlite";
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
};

export type NewMedication = Omit<Medication, "id" | "createdAt">;

export type MedicationStatus = "active" | "discontinued";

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
  return medication.endDate !== null && medication.endDate < toDateKey(today)
    ? "discontinued"
    : "active";
}

// ---- Database ---------------------------------------------------------------

const db = openDatabaseSync("meditrack.db");

const DATABASE_VERSION = 1;

function migrate() {
  const row = db.getFirstSync<{ user_version: number }>("PRAGMA user_version");
  const version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    db.execSync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS medications (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        form TEXT NOT NULL,
        dosage TEXT NOT NULL,
        frequency TEXT NOT NULL,
        times TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT,
        instructions TEXT NOT NULL DEFAULT '',
        clinician TEXT NOT NULL DEFAULT '',
        quantity INTEGER,
        refill_threshold INTEGER,
        created_at TEXT NOT NULL
      );
    `);
  }
  // Future migrations: if (version < 2) { ... }

  db.execSync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

migrate();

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

export function deleteMedication(id: string): void {
  db.runSync("DELETE FROM medications WHERE id = ?", [id]);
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
