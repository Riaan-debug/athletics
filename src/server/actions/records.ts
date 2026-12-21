"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events, standingRecords } from "@/db/schema";
import { ageLabel, genderLabel } from "@/lib/catalogue";
import { parseMark, yearOf } from "@/lib/marks";
import { requireMeet } from "@/server/context";
import { field, flash, idField } from "@/server/form";

export async function saveRecords(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, club, meet } = await requireMeet(meetId);
  const path = `/meetings/${meet.id}/records`;
  const eventList = await db.select().from(events).where(eq(events.meetId, meet.id));
  const byId = new Map(eventList.map((event) => [event.id, event]));
  const ids = formData
    .getAll("eventId")
    .map((value) => Number(value))
    .filter((value) => byId.has(value));
  const plans: Array<{
    event: (typeof eventList)[number];
    action: "clear" | "save";
    mark?: number;
    athleteName?: string;
    year?: string;
  }> = [];

  for (const eventId of ids) {
    const event = byId.get(eventId)!;
    const label = `${ageLabel(event.ageGroup)} ${genderLabel(event.gender).toLowerCase()} ${event.name}`;
    const markText = String(formData.get(`mark-${event.id}`) ?? "").trim();
    const athleteName = field(formData, `name-${event.id}`, 80);
    const year = field(formData, `year-${event.id}`, 12);
    if (!markText && !athleteName && !year) {
      plans.push({ event, action: "clear" });
      continue;
    }
    const mark = parseMark(markText);
    if (mark == null || !athleteName) {
      flash(path, "error", `Enter both the mark and the athlete for ${label}.`);
    }
    plans.push({
      event,
      action: "save",
      mark: mark!,
      athleteName,
      year: year || yearOf(meet.meetDate),
    });
  }

  const existing = await db
    .select()
    .from(standingRecords)
    .where(eq(standingRecords.organizationId, club.id));

  for (const plan of plans) {
    const match = existing.find(
      (record) =>
        record.discipline === plan.event.discipline &&
        record.ageGroup === plan.event.ageGroup &&
        record.gender === plan.event.gender,
    );
    if (plan.action === "clear") {
      if (match) await db.delete(standingRecords).where(eq(standingRecords.id, match.id));
      continue;
    }
    if (match) {
      await db
        .update(standingRecords)
        .set({ mark: plan.mark!, athleteName: plan.athleteName!, year: plan.year! })
        .where(eq(standingRecords.id, match.id));
    } else {
      await db.insert(standingRecords).values({
        organizationId: club.id,
        discipline: plan.event.discipline,
        ageGroup: plan.event.ageGroup,
        gender: plan.event.gender,
        mark: plan.mark!,
        athleteName: plan.athleteName!,
        year: plan.year!,
      });
    }
  }

  flash(path, "notice", "Records saved. Events that already have results keep the record they started with.");
}
