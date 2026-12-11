// Placeholder data for the home screen until real storage is wired up.

export type DoseStatus = "taken" | "upcoming" | "missed";

export type Dose = {
  id: string;
  name: string;
  strength: string;
  instructions: string;
  hour: number; // 24h
  minute: number;
  status: DoseStatus;
  /** When the dose was marked as taken, as "HH:MM" (24h). */
  takenAt?: string;
};

export const mockUser = {
  firstName: "Alex",
};

export const mockTodayDoses: Dose[] = [
  {
    id: "1",
    name: "Lisinopril",
    strength: "10 mg",
    instructions: "1 tablet",
    hour: 7,
    minute: 0,
    status: "taken",
    takenAt: "07:04",
  },
  {
    id: "2",
    name: "Vitamin B12",
    strength: "1000 mcg",
    instructions: "1 tablet",
    hour: 7,
    minute: 0,
    status: "taken",
    takenAt: "07:02",
  },
  {
    id: "3",
    name: "Metformin",
    strength: "500 mg",
    instructions: "1 tablet with breakfast",
    hour: 8,
    minute: 0,
    status: "upcoming",
  },
  {
    id: "4",
    name: "Vitamin D3",
    strength: "1000 IU",
    instructions: "1 softgel after lunch",
    hour: 12,
    minute: 30,
    status: "upcoming",
  },
];

export type DayAdherence = {
  /** Monday-first label. */
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  taken: number;
  scheduled: number;
};

/** Doses taken vs scheduled for the current week (25 of 28 = 89%). */
export const mockWeekAdherence: DayAdherence[] = [
  { day: "Mon", taken: 4, scheduled: 4 },
  { day: "Tue", taken: 3, scheduled: 4 },
  { day: "Wed", taken: 4, scheduled: 4 },
  { day: "Thu", taken: 4, scheduled: 4 },
  { day: "Fri", taken: 3, scheduled: 4 },
  { day: "Sat", taken: 4, scheduled: 4 },
  { day: "Sun", taken: 3, scheduled: 4 },
];

export type MedicationStatus = "active" | "discontinued";

export type Medication = {
  id: string;
  name: string;
  strength: string;
  form: string;
  dosage: string;
  frequency: string;
  times: string[];
  status: MedicationStatus;
};

export const mockMedications: Medication[] = [
  {
    id: "metformin",
    name: "Metformin",
    strength: "500 mg",
    form: "Tablet",
    dosage: "1 tablet with food",
    frequency: "Daily",
    times: ["8:00 AM"],
    status: "active",
  },
  {
    id: "lisinopril",
    name: "Lisinopril",
    strength: "10 mg",
    form: "Tablet",
    dosage: "1 tablet",
    frequency: "Daily",
    times: ["7:00 AM"],
    status: "active",
  },
  {
    id: "vitamin-d3",
    name: "Vitamin D3",
    strength: "1000 IU",
    form: "Softgel",
    dosage: "1 capsule after lunch",
    frequency: "Daily",
    times: ["12:30 PM"],
    status: "active",
  },
  {
    id: "vitamin-b12",
    name: "Vitamin B12",
    strength: "1000 mcg",
    form: "Tablet",
    dosage: "1 tablet",
    frequency: "Daily",
    times: ["7:30 AM"],
    status: "active",
  },
  {
    id: "amoxicillin",
    name: "Amoxicillin",
    strength: "250 mg",
    form: "Capsule",
    dosage: "1 capsule",
    frequency: "3 times daily",
    times: ["8:00 AM", "2:00 PM", "8:00 PM"],
    status: "discontinued",
  },
];

// ---- Dose history -----------------------------------------------------------

export type RecordStatus = "taken" | "skipped" | "missed";

export type DoseRecord = {
  id: string;
  medicationId: string;
  name: string;
  strength: string;
  scheduledAt: Date;
  status: RecordStatus;
  /** Set when the dose was taken or skipped; missed doses are never recorded. */
  recordedAt?: Date;
  recordedBy?: string;
};

const HISTORY_DAYS = 90;

function parseTime(time: string): [number, number] {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time.trim());
  if (!match) return [0, 0];
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return [hour, Number(match[2])];
}

/**
 * Generates a deterministic dose history for the active medications, from
 * HISTORY_DAYS ago up to `now`. Today only includes doses already due.
 */
export function getMockDoseHistory(now: Date = new Date()): DoseRecord[] {
  const records: DoseRecord[] = [];
  const active = mockMedications.filter((m) => m.status === "active");

  for (let daysAgo = HISTORY_DAYS; daysAgo >= 0; daysAgo--) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
    );

    active.forEach((med, medIndex) => {
      med.times.forEach((time, timeIndex) => {
        const [hour, minute] = parseTime(time);
        const scheduledAt = new Date(day);
        scheduledAt.setHours(hour, minute, 0, 0);
        if (scheduledAt > now) return;

        // Mostly taken, with the odd skipped or missed dose for realism.
        const seed = daysAgo * 7 + medIndex * 5 + timeIndex * 3;
        const status: RecordStatus =
          daysAgo === 0
            ? "taken"
            : seed % 19 === 4
              ? "missed"
              : seed % 23 === 9
                ? "skipped"
                : "taken";

        const recordedAt =
          status === "missed"
            ? undefined
            : new Date(
                scheduledAt.getTime() + ((daysAgo + medIndex) % 9) * 60_000,
              );

        records.push({
          id: `${med.id}-${scheduledAt.toISOString()}`,
          medicationId: med.id,
          name: med.name,
          strength: med.strength,
          scheduledAt,
          status,
          recordedAt,
          recordedBy: status === "missed" ? undefined : mockUser.firstName,
        });
      });
    });
  }

  return records;
}
