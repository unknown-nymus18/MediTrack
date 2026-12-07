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
};

export const mockUser = {
  firstName: "Alex",
};

export const mockTodayDoses: Dose[] = [
  {
    id: "1",
    name: "Metformin",
    strength: "500 mg",
    instructions: "1 tablet with breakfast",
    hour: 8,
    minute: 0,
    status: "taken",
  },
  {
    id: "2",
    name: "Lisinopril",
    strength: "10 mg",
    instructions: "1 tablet in the morning",
    hour: 8,
    minute: 30,
    status: "taken",
  },
  {
    id: "3",
    name: "Omega-3",
    strength: "1000 mg",
    instructions: "1 capsule with water",
    hour: 9,
    minute: 0,
    status: "taken",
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
