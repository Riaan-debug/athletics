export const AGE_GROUPS = ["U6", "U7", "U8", "U9", "U10", "U11", "U12", "U13"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const GENDERS = ["boys", "girls"] as const;
export type Gender = (typeof GENDERS)[number];

export type EventKind = "track" | "relay" | "horizontal" | "throw" | "highjump";

export type Discipline = {
  id: string;
  name: string;
  kind: EventKind;
  attempts: number;
};

export const DISCIPLINES: Discipline[] = [
  { id: "60m", name: "60m", kind: "track", attempts: 1 },
  { id: "80m", name: "80m", kind: "track", attempts: 1 },
  { id: "100m", name: "100m", kind: "track", attempts: 1 },
  { id: "150m", name: "150m", kind: "track", attempts: 1 },
  { id: "200m", name: "200m", kind: "track", attempts: 1 },
  { id: "400m", name: "400m", kind: "track", attempts: 1 },
  { id: "800m", name: "800m", kind: "track", attempts: 1 },
  { id: "1200m", name: "1200m", kind: "track", attempts: 1 },
  { id: "1500m", name: "1500m", kind: "track", attempts: 1 },
  { id: "70mh", name: "70m hurdles", kind: "track", attempts: 1 },
  { id: "75mh", name: "75m hurdles", kind: "track", attempts: 1 },
  { id: "80mh", name: "80m hurdles", kind: "track", attempts: 1 },
  { id: "4x50", name: "4x50m relay", kind: "relay", attempts: 1 },
  { id: "4x100", name: "4x100m relay", kind: "relay", attempts: 1 },
  { id: "lj", name: "Long jump", kind: "horizontal", attempts: 3 },
  { id: "hj", name: "High jump", kind: "highjump", attempts: 0 },
  { id: "tj", name: "Triple jump", kind: "horizontal", attempts: 3 },
  { id: "sp", name: "Shot put", kind: "throw", attempts: 3 },
  { id: "dt", name: "Discus", kind: "throw", attempts: 3 },
  { id: "jt", name: "Javelin", kind: "throw", attempts: 3 },
  { id: "cbt", name: "Cricket ball throw", kind: "throw", attempts: 3 },
];

export const PROGRAMME: Record<AgeGroup, string[]> = {
  U6: ["60m", "80m", "lj", "cbt", "4x50"],
  U7: ["60m", "80m", "lj", "sp", "cbt"],
  U8: ["80m", "100m", "lj", "sp", "cbt"],
  U9: ["80m", "100m", "200m", "lj", "sp", "4x100"],
  U10: ["100m", "200m", "800m", "70mh", "lj", "hj", "sp", "4x100"],
  U11: ["100m", "200m", "400m", "800m", "75mh", "lj", "hj", "sp", "dt", "4x100"],
  U12: ["100m", "200m", "400m", "800m", "1500m", "80mh", "lj", "hj", "tj", "sp", "dt", "jt", "4x100"],
  U13: ["100m", "200m", "400m", "800m", "1500m", "80mh", "lj", "hj", "tj", "sp", "dt", "jt", "4x100"],
};

export const DUTY_ROLES = [
  "Referee",
  "Meeting manager",
  "Starter",
  "Recall starter",
  "Clerk of the course",
  "Timekeeper",
  "Finish judge",
  "Chief field judge",
  "Field judge",
  "Announcer",
  "Track umpire",
] as const;

export function disciplineById(id: string): Discipline | undefined {
  return DISCIPLINES.find((item) => item.id === id);
}

export function ageLabel(age: string): string {
  return `Under ${age.replace(/^U/, "")}`;
}

export function genderLabel(gender: string): string {
  if (gender === "boys") return "Boys";
  if (gender === "girls") return "Girls";
  return gender;
}

export function ageIndex(age: string): number {
  const index = AGE_GROUPS.indexOf(age as AgeGroup);
  return index === -1 ? 99 : index;
}

export function genderIndex(gender: string): number {
  return gender === "boys" ? 0 : 1;
}

export function betterDirection(kind: string): "lower" | "higher" {
  return kind === "track" || kind === "relay" ? "lower" : "higher";
}

export function markStyle(kind: string): "time" | "distance" {
  return kind === "track" || kind === "relay" ? "time" : "distance";
}

export function programmeRows(): Array<Discipline & { ageGroup: AgeGroup; gender: Gender; sortOrder: number }> {
  const rows: Array<Discipline & { ageGroup: AgeGroup; gender: Gender; sortOrder: number }> = [];
  for (const ageGroup of AGE_GROUPS) {
    for (const gender of GENDERS) {
      PROGRAMME[ageGroup].forEach((id) => {
        const discipline = disciplineById(id);
        if (!discipline) return;
        rows.push({
          ...discipline,
          ageGroup,
          gender,
          sortOrder: DISCIPLINES.findIndex((item) => item.id === id),
        });
      });
    }
  }
  return rows;
}
