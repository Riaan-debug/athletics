"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events, meets } from "@/db/schema";
import { AGE_GROUPS, DISCIPLINES, GENDERS, disciplineById, programmeRows } from "@/lib/catalogue";
import { getClub, requireEvent, requireMeet } from "@/server/context";
import { field, flash, idField } from "@/server/form";

function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function createMeet(formData: FormData) {
  const name = field(formData, "name", 80);
  const meetDate = field(formData, "meetDate", 10);
  const venue = field(formData, "venue", 80);
  if (!name) flash("/meetings", "error", "Enter a meeting name.");
  if (!validDate(meetDate)) flash("/meetings", "error", "Enter the meeting date.");
  const db = await getDb();
  const club = await getClub();
  const [meet] = await db
    .insert(meets)
    .values({ organizationId: club.id, name, meetDate, venue })
    .returning();
  const programme = programmeRows().map((item) => ({
    meetId: meet.id,
    discipline: item.id,
    name: item.name,
    ageGroup: item.ageGroup,
    gender: item.gender,
    kind: item.kind,
    attempts: item.attempts,
    sortOrder: item.sortOrder,
  }));
  for (let index = 0; index < programme.length; index += 40) {
    await db.insert(events).values(programme.slice(index, index + 40));
  }
  flash(`/meetings/${meet.id}`, "notice", "Meeting created with the full programme.");
}

export async function updateMeet(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, meet } = await requireMeet(meetId);
  const name = field(formData, "name", 80);
  const meetDate = field(formData, "meetDate", 10);
  const venue = field(formData, "venue", 80);
  const path = `/meetings/${meet.id}`;
  if (!name) flash(path, "error", "Enter a meeting name.");
  if (!validDate(meetDate)) flash(path, "error", "Enter the meeting date.");
  await db.update(meets).set({ name, meetDate, venue }).where(eq(meets.id, meet.id));
  flash(path, "notice", "Meeting details saved.");
}

export async function deleteMeet(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, meet } = await requireMeet(meetId);
  await db.delete(meets).where(eq(meets.id, meet.id));
  flash("/meetings", "notice", "Meeting deleted. Club records were kept.");
}

export async function addEvent(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}`;
  const disciplineId = field(formData, "discipline", 20);
  const ageGroup = field(formData, "ageGroup", 8);
  const gender = field(formData, "gender", 8);
  const discipline = disciplineById(disciplineId);
  if (!discipline || !AGE_GROUPS.includes(ageGroup as (typeof AGE_GROUPS)[number])) {
    flash(path, "error", "Choose an event and an age group.");
  }
  if (!GENDERS.includes(gender as (typeof GENDERS)[number])) {
    flash(path, "error", "Choose boys or girls.");
  }
  const existing = await db
    .select({ id: events.id })
    .from(events)
    .where(
      and(
        eq(events.meetId, meet.id),
        eq(events.discipline, discipline!.id),
        eq(events.ageGroup, ageGroup),
        eq(events.gender, gender),
      ),
    )
    .limit(1);
  if (existing.length > 0) flash(path, "error", "That event is already on the programme.");
  await db.insert(events).values({
    meetId: meet.id,
    discipline: discipline!.id,
    name: discipline!.name,
    ageGroup,
    gender,
    kind: discipline!.kind,
    attempts: discipline!.attempts,
    sortOrder: DISCIPLINES.findIndex((item) => item.id === discipline!.id),
  });
  flash(path, "notice", `${discipline!.name} added.`);
}

export async function removeEvent(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  await db.delete(events).where(eq(events.id, event.id));
  flash(`/meetings/${meet.id}`, "notice", `${event.name} removed from the programme.`);
}
