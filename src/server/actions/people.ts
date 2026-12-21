"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { athletes, duties, entries, events, officials, organizations } from "@/db/schema";
import { AGE_GROUPS, DUTY_ROLES, GENDERS, type AgeGroup, type Gender } from "@/lib/catalogue";
import { getClub, requireEvent, requireMeet } from "@/server/context";
import { field, flash, idField } from "@/server/form";

function ageOf(value: string): AgeGroup | null {
  return AGE_GROUPS.includes(value as AgeGroup) ? (value as AgeGroup) : null;
}

function genderOf(value: string): Gender | null {
  return GENDERS.includes(value as Gender) ? (value as Gender) : null;
}

export async function renameClub(formData: FormData) {
  const name = field(formData, "name", 80);
  if (!name) flash("/meetings", "error", "Enter the club or school name.");
  const db = await getDb();
  const club = await getClub();
  await db.update(organizations).set({ name }).where(eq(organizations.id, club.id));
  flash("/meetings", "notice", "Club name saved.");
}

export async function saveOfficial(formData: FormData) {
  const name = field(formData, "name", 80);
  if (!name) flash("/officials", "error", "Enter the official's name.");
  const db = await getDb();
  const club = await getClub();
  const values = {
    name,
    contact: field(formData, "contact", 80),
    grade: field(formData, "grade", 40),
    active: formData.get("active") === "1",
  };
  const officialId = idField(formData, "officialId");
  if (officialId) {
    await db
      .update(officials)
      .set(values)
      .where(and(eq(officials.id, officialId), eq(officials.organizationId, club.id)));
    flash("/officials", "notice", "Official saved.");
  }
  await db.insert(officials).values({ organizationId: club.id, ...values });
  flash("/officials", "notice", "Official added.");
}

export async function deleteOfficial(formData: FormData) {
  const officialId = idField(formData, "officialId");
  if (!officialId) return;
  const db = await getDb();
  const club = await getClub();
  await db.delete(duties).where(eq(duties.officialId, officialId));
  await db.delete(officials).where(and(eq(officials.id, officialId), eq(officials.organizationId, club.id)));
  flash("/officials", "notice", "Official removed.");
}

export async function saveAthlete(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, club, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}/athletes`;
  const name = field(formData, "name", 80);
  const team = field(formData, "team", 40);
  const ageGroup = ageOf(field(formData, "ageGroup", 8));
  const gender = genderOf(field(formData, "gender", 8));
  const bib = field(formData, "bib", 12);
  if (!name || !team) flash(path, "error", "Enter the athlete's name and team.");
  if (!ageGroup || !gender) flash(path, "error", "Choose an age group and boys or girls.");
  const athleteId = idField(formData, "athleteId");
  if (!athleteId) {
    await db.insert(athletes).values({
      organizationId: club.id,
      meetId: meet.id,
      name,
      team,
      gender,
      ageGroup,
      bib,
    });
    flash(path, "notice", `${name} added.`);
  }
  const [athlete] = await db
    .select()
    .from(athletes)
    .where(and(eq(athletes.id, athleteId!), eq(athletes.meetId, meet.id)))
    .limit(1);
  if (!athlete) flash(path, "error", "That athlete is not on this meeting.");
  await db
    .update(athletes)
    .set({ name, team, gender, ageGroup, bib })
    .where(eq(athletes.id, athlete.id));
  await db.update(entries).set({ team }).where(eq(entries.athleteId, athlete.id));
  const joined = await db
    .select({ entryId: entries.id, ageGroup: events.ageGroup, gender: events.gender })
    .from(entries)
    .innerJoin(events, eq(entries.eventId, events.id))
    .where(eq(entries.athleteId, athlete.id));
  for (const row of joined) {
    if (row.ageGroup !== ageGroup || row.gender !== gender) {
      await db.delete(entries).where(eq(entries.id, row.entryId));
    }
  }
  flash(path, "notice", `${name} saved.`);
}

export async function addAthletes(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, club, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}/athletes`;
  const ageGroup = ageOf(field(formData, "ageGroup", 8));
  const gender = genderOf(field(formData, "gender", 8));
  const defaultTeam = field(formData, "team", 40);
  if (!ageGroup || !gender) flash(path, "error", "Choose an age group and boys or girls.");
  const lines = String(formData.get("lines") ?? "").split(/\r?\n/);
  const rows: Array<{ name: string; team: string; bib: string }> = [];
  let skipped = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const [namePart, teamPart, bibPart] = line.split("|").map((part) => part.trim());
    const name = (namePart ?? "").slice(0, 80);
    const team = (teamPart || defaultTeam).slice(0, 40);
    const bib = (bibPart ?? "").slice(0, 12);
    if (!name || !team) {
      skipped += 1;
      continue;
    }
    rows.push({ name, team, bib });
  }
  if (rows.length === 0) flash(path, "error", "Each line needs a name and a team. Use Name | Team | Bib.");
  const pending = rows.map((row) => ({
    organizationId: club.id,
    meetId: meet.id,
    name: row.name,
    team: row.team,
    gender: gender!,
    ageGroup: ageGroup!,
    bib: row.bib,
  }));
  for (let index = 0; index < pending.length; index += 40) {
    await db.insert(athletes).values(pending.slice(index, index + 40));
  }
  const skipNote = skipped ? ` Skipped ${skipped} line${skipped === 1 ? "" : "s"}.` : "";
  flash(path, "notice", `Added ${rows.length} athlete${rows.length === 1 ? "" : "s"}.${skipNote}`);
}

export async function deleteAthlete(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const athleteId = idField(formData, "athleteId");
  if (!meetId || !athleteId) return;
  const { db, meet } = await requireMeet(meetId);
  await db.delete(athletes).where(and(eq(athletes.id, athleteId), eq(athletes.meetId, meet.id)));
  flash(`/meetings/${meet.id}/athletes`, "notice", "Athlete removed.");
}

export async function saveAthleteEvents(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const athleteId = idField(formData, "athleteId");
  if (!meetId || !athleteId) return;
  const { db, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}/athletes`;
  const [athlete] = await db
    .select()
    .from(athletes)
    .where(and(eq(athletes.id, athleteId), eq(athletes.meetId, meet.id)))
    .limit(1);
  if (!athlete) flash(path, "error", "That athlete is not on this meeting.");
  const selected = new Set(
    formData
      .getAll("eventId")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0),
  );
  const current = await db
    .select({ entryId: entries.id, eventId: entries.eventId, kind: events.kind })
    .from(entries)
    .innerJoin(events, eq(entries.eventId, events.id))
    .where(eq(entries.athleteId, athlete.id));
  for (const row of current) {
    if (row.kind === "relay") continue;
    if (!selected.has(row.eventId)) await db.delete(entries).where(eq(entries.id, row.entryId));
  }
  const have = new Set(current.map((row) => row.eventId));
  for (const eventId of selected) {
    if (have.has(eventId)) continue;
    const [event] = await db
      .select()
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.meetId, meet.id)))
      .limit(1);
    if (!event || event.kind === "relay") continue;
    if (event.ageGroup !== athlete.ageGroup || event.gender !== athlete.gender) continue;
    await db.insert(entries).values({
      eventId: event.id,
      athleteId: athlete.id,
      team: athlete.team,
      relayName: "",
      seedMark: null,
    });
  }
  flash(path, "notice", `Events updated for ${athlete.name}.`);
}

export async function assignDuty(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, club, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}/officials`;
  const officialId = idField(formData, "officialId");
  const role = field(formData, "role", 40);
  const eventId = idField(formData, "eventId");
  if (!officialId || !DUTY_ROLES.includes(role as (typeof DUTY_ROLES)[number])) {
    flash(path, "error", "Choose an official and a duty.");
  }
  const [official] = await db
    .select({ id: officials.id })
    .from(officials)
    .where(and(eq(officials.id, officialId!), eq(officials.organizationId, club.id)))
    .limit(1);
  if (!official) flash(path, "error", "That official is not on the roster.");
  if (eventId) await requireEvent(meet.id, eventId);
  await db.insert(duties).values({
    meetId: meet.id,
    officialId: officialId!,
    role,
    eventId,
  });
  flash(path, "notice", "Duty assigned.");
}

export async function removeDuty(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const dutyId = idField(formData, "dutyId");
  if (!meetId || !dutyId) return;
  const { db, meet } = await requireMeet(meetId);
  await db.delete(duties).where(and(eq(duties.id, dutyId), eq(duties.meetId, meet.id)));
  flash(`/meetings/${meet.id}/officials`, "notice", "Duty removed.");
}
