"use server";

import { and, eq } from "drizzle-orm";
import { attempts, athletes, clearances, entries, events, results, standingRecords } from "@/db/schema";
import { ageLabel, betterDirection, genderLabel } from "@/lib/catalogue";
import { parseNotation } from "@/lib/highjump";
import { isStrictlyBetter, marksEqual, parseHeightList, parseMark, splitMarkList, yearOf } from "@/lib/marks";
import { requireEvent, requireMeet } from "@/server/context";
import { flash, idField } from "@/server/form";
import { lockRecordSnapshot, rescoreEvent } from "@/server/rescore";

type EntryPlan =
  | { entryId: number; kind: "blank" }
  | { entryId: number; kind: "status"; status: "dns" | "dnf" | "dq" }
  | { entryId: number; kind: "mark"; mark: number }
  | {
      entryId: number;
      kind: "field";
      mark: number | null;
      attempts: Array<{ attemptNumber: number; mark: number | null; foul: boolean }>;
    }
  | { entryId: number; kind: "highjump"; cells: Array<{ height: number; notation: string }> };

function readStatus(value: FormDataEntryValue | null): "ok" | "dns" | "dnf" | "dq" {
  const text = String(value ?? "ok");
  if (text === "dns" || text === "dnf" || text === "dq") return text;
  return "ok";
}

function eventPath(meetId: number, eventId: number) {
  return `/meetings/${meetId}/events/${eventId}`;
}

export async function saveResults(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const path = eventPath(meet.id, event.id);
  const entryList = await db
    .select({
      id: entries.id,
      team: entries.team,
      athleteName: athletes.name,
    })
    .from(entries)
    .leftJoin(athletes, eq(entries.athleteId, athletes.id))
    .where(eq(entries.eventId, event.id));

  const labelFor = (entry: (typeof entryList)[number]) => entry.athleteName ?? entry.team;
  const heights = event.kind === "highjump" ? readHeights(formData, path) : [];
  const plans: EntryPlan[] = [];

  for (const entry of entryList) {
    const status = readStatus(formData.get(`status-${entry.id}`));
    const who = labelFor(entry);
    if (status !== "ok") {
      plans.push({ entryId: entry.id, kind: "status", status });
      continue;
    }
    if (event.kind === "track" || event.kind === "relay") {
      const raw = String(formData.get(`mark-${entry.id}`) ?? "").trim();
      if (!raw) {
        plans.push({ entryId: entry.id, kind: "blank" });
        continue;
      }
      const mark = parseMark(raw);
      if (mark == null) flash(path, "error", `Could not read the time for ${who}. Use 12.34 or 1:05.20.`);
      plans.push({ entryId: entry.id, kind: "mark", mark: mark! });
      continue;
    }
    if (event.kind === "highjump") {
      const cells: Array<{ height: number; notation: string }> = [];
      for (const height of heights) {
        const raw = String(formData.get(`cell-${entry.id}-${height.toFixed(2)}`) ?? "").trim();
        const parsed = parseNotation(raw);
        if (parsed.kind === "invalid") {
          flash(path, "error", `Could not read the high jump card for ${who}. Use O, XO, XXO, XXX, or -.`);
        }
        if (parsed.kind === "empty") continue;
        cells.push({ height, notation: parsed.kind === "pass" ? "-" : raw.toLowerCase() });
      }
      plans.push(cells.length ? { entryId: entry.id, kind: "highjump", cells } : { entryId: entry.id, kind: "blank" });
      continue;
    }
    const taken: Array<{ attemptNumber: number; mark: number | null; foul: boolean }> = [];
    for (let attemptNumber = 1; attemptNumber <= event.attempts; attemptNumber += 1) {
      const raw = String(formData.get(`attempt-${entry.id}-${attemptNumber}`) ?? "").trim();
      if (!raw) continue;
      if (raw.toLowerCase() === "x") {
        taken.push({ attemptNumber, mark: null, foul: true });
        continue;
      }
      const mark = parseMark(raw);
      if (mark == null) flash(path, "error", `Could not read attempt ${attemptNumber} for ${who}. Use a mark, or X for a foul.`);
      taken.push({ attemptNumber, mark, foul: false });
    }
    if (taken.length === 0) {
      plans.push({ entryId: entry.id, kind: "blank" });
      continue;
    }
    const best = taken.reduce<number | null>((current, attempt) => {
      if (attempt.mark == null) return current;
      if (current == null || attempt.mark > current) return attempt.mark;
      return current;
    }, null);
    plans.push({ entryId: entry.id, kind: "field", mark: best, attempts: taken });
  }

  if (plans.some((plan) => plan.kind !== "blank")) await lockRecordSnapshot(event.id);

  await db.transaction(async (tx) => {
    if (event.kind === "highjump") {
      await tx
        .update(events)
        .set({ barHeights: heights.map((height) => height.toFixed(2)).join(", ") })
        .where(eq(events.id, event.id));
    }
    for (const plan of plans) {
      await tx.delete(attempts).where(eq(attempts.entryId, plan.entryId));
      await tx.delete(clearances).where(eq(clearances.entryId, plan.entryId));
      await tx.delete(results).where(eq(results.entryId, plan.entryId));
      if (plan.kind === "blank") continue;
      if (plan.kind === "field" && plan.attempts.length > 0) {
        await tx.insert(attempts).values(
          plan.attempts.map((attempt) => ({
            entryId: plan.entryId,
            attemptNumber: attempt.attemptNumber,
            mark: attempt.mark,
            foul: attempt.foul,
          })),
        );
      }
      if (plan.kind === "highjump" && plan.cells.length > 0) {
        await tx.insert(clearances).values(
          plan.cells.map((cell) => ({
            entryId: plan.entryId,
            height: cell.height,
            notation: cell.notation,
          })),
        );
      }
      const mark = plan.kind === "mark" || plan.kind === "field" ? plan.mark : null;
      const status = plan.kind === "status" ? plan.status : "ok";
      await tx.insert(results).values({
        entryId: plan.entryId,
        mark,
        status,
        place: null,
        points: 0,
        recordFlag: false,
      });
    }
  });

  await rescoreEvent(event.id);
  flash(path, "notice", "Results saved.");
}

function readHeights(formData: FormData, path: string): number[] {
  const raw = String(formData.get("heights") ?? "");
  const broken = splitMarkList(raw).some((part) => part.trim() && parseMark(part) == null);
  if (broken) flash(path, "error", "Could not read the bar heights. Use metres, such as 1.00, 1.05, 1.10.");
  return parseHeightList(raw);
}

export async function adoptRecord(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  const { db, club, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const path = eventPath(meet.id, event.id);
  const rows = await db
    .select({
      mark: results.mark,
      recordFlag: results.recordFlag,
      team: entries.team,
      athleteName: athletes.name,
    })
    .from(results)
    .innerJoin(entries, eq(results.entryId, entries.id))
    .leftJoin(athletes, eq(entries.athleteId, athletes.id))
    .where(eq(entries.eventId, event.id));
  const flagged = rows.filter((row) => row.recordFlag && row.mark != null);
  if (flagged.length === 0) {
    flash(path, "error", "Save a result that beats the record before storing it.");
  }
  const direction = betterDirection(event.kind);
  let best = flagged[0].mark!;
  for (const row of flagged) {
    if (row.mark != null && isStrictlyBetter(row.mark, best, direction)) best = row.mark;
  }
  const athleteName = flagged
    .filter((row) => row.mark != null && marksEqual(row.mark, best))
    .map((row) => row.athleteName ?? row.team)
    .sort((left, right) => left.localeCompare(right))
    .join(" / ");
  const year = yearOf(meet.meetDate);
  const [existing] = await db
    .select()
    .from(standingRecords)
    .where(
      and(
        eq(standingRecords.organizationId, club.id),
        eq(standingRecords.discipline, event.discipline),
        eq(standingRecords.ageGroup, event.ageGroup),
        eq(standingRecords.gender, event.gender),
      ),
    )
    .limit(1);
  if (existing) {
    await db.update(standingRecords).set({ mark: best, athleteName, year }).where(eq(standingRecords.id, existing.id));
  } else {
    await db.insert(standingRecords).values({
      organizationId: club.id,
      discipline: event.discipline,
      ageGroup: event.ageGroup,
      gender: event.gender,
      mark: best,
      athleteName,
      year,
    });
  }
  const label = `${ageLabel(event.ageGroup)} ${genderLabel(event.gender).toLowerCase()} ${event.name}`;
  flash(path, "notice", `Saved the new ${label} record. Points on this sheet stay as they are.`);
}
