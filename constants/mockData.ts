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
