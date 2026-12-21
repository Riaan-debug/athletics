import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  athletes,
  attempts,
  clearances,
  draws,
  duties,
  entries,
  events,
  meets,
  officials,
  results,
  standingRecords,
} from "@/db/schema";
import { ageIndex, ageLabel, betterDirection, genderIndex, genderLabel, markStyle } from "@/lib/catalogue";
import { marksEqual, parseHeightList, recordLine, withUnit } from "@/lib/marks";
import { getClub, requireEvent, requireMeet } from "@/server/context";

export type RecordView = { mark: number; athleteName: string; year: string };

export type ProgrammeItem = {
  id: number;
  name: string;
  ageGroup: string;
  gender: string;
  kind: string;
  sortOrder: number;
  entryCount: number;
  resultCount: number;
  recordText: string | null;
};

function byProgramme<T extends { ageGroup: string; gender: string; sortOrder: number }>(rows: T[]): T[] {
  return [...rows].sort(
    (left, right) =>
      ageIndex(left.ageGroup) - ageIndex(right.ageGroup) ||
      genderIndex(left.gender) - genderIndex(right.gender) ||
      left.sortOrder - right.sortOrder,
  );
}

function recordKey(discipline: string, ageGroup: string, gender: string) {
  return `${discipline}|${ageGroup}|${gender}`;
}

function bibRank(bib: string): number {
  const value = Number(bib);
  return bib.trim() && Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
}

async function meetContext(meetId: number) {
  const { db, club, meet } = await requireMeet(meetId);
  const eventList = byProgramme(await db.select().from(events).where(eq(events.meetId, meet.id)));
  const eventIds = eventList.map((event) => event.id);
  const entryList = eventIds.length ? await db.select().from(entries).where(inArray(entries.eventId, eventIds)) : [];
  const entryIds = entryList.map((entry) => entry.id);
  const resultList = entryIds.length ? await db.select().from(results).where(inArray(results.entryId, entryIds)) : [];
  const books = await db.select().from(standingRecords).where(eq(standingRecords.organizationId, club.id));
  const book = new Map(
    books.map((record) => [
      recordKey(record.discipline, record.ageGroup, record.gender),
      { mark: record.mark, athleteName: record.athleteName, year: record.year },
    ]),
  );
  return { db, club, meet, eventList, entryList, resultList, book };
}

function shownRecord(
  event: { discipline: string; ageGroup: string; gender: string; beatLocked: boolean; beatMark: number | null; beatName: string; beatYear: string },
  book: Map<string, { mark: number; athleteName: string; year: string }>,
): RecordView | null {
  if (event.beatLocked) {
    if (event.beatMark == null) return null;
    return { mark: event.beatMark, athleteName: event.beatName, year: event.beatYear };
  }
  return book.get(recordKey(event.discipline, event.ageGroup, event.gender)) ?? null;
}

export async function loadMeetings() {
  const db = await getDb();
  const club = await getClub();
  const list = await db.select().from(meets).where(eq(meets.organizationId, club.id));
  list.sort((left, right) => right.meetDate.localeCompare(left.meetDate) || right.id - left.id);
  return { club, meets: list };
}

export async function loadOfficials() {
  const db = await getDb();
  const club = await getClub();
  const list = await db.select().from(officials).where(eq(officials.organizationId, club.id));
  list.sort((left, right) => Number(right.active) - Number(left.active) || left.name.localeCompare(right.name));
  return { club, officials: list };
}

export async function loadMeet(meetId: number) {
  const { club, meet } = await requireMeet(meetId);
  return { club, meet };
}

export async function loadProgramme(meetId: number) {
  const { meet, eventList, entryList, resultList, book } = await meetContext(meetId);
  const items: ProgrammeItem[] = eventList.map((event) => {
    const mine = entryList.filter((entry) => entry.eventId === event.id);
    const resultIds = new Set(resultList.map((result) => result.entryId));
    const record = shownRecord(event, book);
    return {
      id: event.id,
      name: event.name,
      ageGroup: event.ageGroup,
      gender: event.gender,
      kind: event.kind,
      sortOrder: event.sortOrder,
      entryCount: mine.length,
      resultCount: mine.filter((entry) => resultIds.has(entry.id)).length,
      recordText: record ? recordLine(record, markStyle(event.kind)) : null,
    };
  });
  return { meet, items };
}

export async function loadAthletes(meetId: number) {
  const { db, meet, eventList, entryList } = await meetContext(meetId);
  const people = await db.select().from(athletes).where(eq(athletes.meetId, meet.id));
  people.sort(
    (left, right) =>
      ageIndex(left.ageGroup) - ageIndex(right.ageGroup) ||
      genderIndex(left.gender) - genderIndex(right.gender) ||
      left.name.localeCompare(right.name),
  );
  const rows = people.map((athlete) => {
    const mine = entryList.filter((entry) => entry.athleteId === athlete.id);
    const eventNames = eventList
      .filter((event) => mine.some((entry) => entry.eventId === event.id) && event.kind !== "relay")
      .map((event) => event.name);
    return { ...athlete, eventIds: mine.map((entry) => entry.eventId), eventNames };
  });
  return {
    meet,
    athletes: rows,
    events: eventList.filter((event) => event.kind !== "relay"),
  };
}

export async function loadRecords(meetId: number) {
  const { meet, eventList, book } = await meetContext(meetId);
  const items = eventList.map((event) => {
    const record = book.get(recordKey(event.discipline, event.ageGroup, event.gender));
    return {
      id: event.id,
      name: event.name,
      ageGroup: event.ageGroup,
      gender: event.gender,
      kind: event.kind,
      sortOrder: event.sortOrder,
      mark: record ? withUnit(record.mark, markStyle(event.kind)).replace(/ m$/, "") : "",
      athleteName: record?.athleteName ?? "",
      year: record?.year ?? "",
      locked: event.beatLocked,
    };
  });
  return { meet, items };
}

export async function loadDraw(meetId: number) {
  const { db, meet, eventList, entryList } = await meetContext(meetId);
  const entryIds = entryList.map((entry) => entry.id);
  const drawList = entryIds.length ? await db.select().from(draws).where(inArray(draws.entryId, entryIds)) : [];
  const athleteList = await db.select().from(athletes).where(eq(athletes.meetId, meet.id));
  const athleteById = new Map(athleteList.map((athlete) => [athlete.id, athlete]));
  const sections = eventList
    .map((event) => {
      const mine = entryList.filter((entry) => entry.eventId === event.id);
      if (mine.length === 0) return null;
      const slots = new Map(drawList.filter((slot) => mine.some((entry) => entry.id === slot.entryId)).map((slot) => [slot.entryId, slot]));
      const rows = mine.map((entry) => {
        const athlete = entry.athleteId ? athleteById.get(entry.athleteId) : undefined;
        const slot = slots.get(entry.id);
        return {
          heat: slot?.heatNumber ?? null,
          lane: slot?.lane ?? null,
          name: athlete?.name ?? entry.team,
          team: athlete?.team ?? entry.team,
          bib: athlete?.bib ?? "",
          runners: entry.relayName,
        };
      });
      rows.sort((left, right) => {
        if (left.heat != null && right.heat != null) return left.heat - right.heat || (left.lane ?? 0) - (right.lane ?? 0);
        return left.name.localeCompare(right.name);
      });
      return {
        id: event.id,
        name: event.name,
        ageGroup: event.ageGroup,
        gender: event.gender,
        kind: event.kind,
        sortOrder: event.sortOrder,
        drawn: rows.some((row) => row.heat != null),
        rows,
      };
    })
    .filter((section) => section != null);
  return { meet, sections };
}

export async function loadDuties(meetId: number) {
  const { db, club, meet, eventList } = await meetContext(meetId);
  const roster = await db.select().from(officials).where(eq(officials.organizationId, club.id));
  roster.sort((left, right) => left.name.localeCompare(right.name));
  const assigned = await db.select().from(duties).where(eq(duties.meetId, meet.id));
  const dutyRows = assigned
    .map((duty) => {
      const official = roster.find((person) => person.id === duty.officialId);
      const event = eventList.find((item) => item.id === duty.eventId);
      return {
        id: duty.id,
        role: duty.role,
        officialName: official?.name ?? "Removed official",
        eventLabel: event ? `${ageLabel(event.ageGroup)} ${genderLabel(event.gender)} ${event.name}` : null,
      };
    })
    .sort((left, right) => left.role.localeCompare(right.role) || left.officialName.localeCompare(right.officialName));
  return { meet, officials: roster, events: eventList, duties: dutyRows };
}

export async function loadScores(meetId: number) {
  const { db, meet, eventList, entryList, resultList } = await meetContext(meetId);
  const athleteList = await db.select().from(athletes).where(eq(athletes.meetId, meet.id));
  const athleteById = new Map(athleteList.map((athlete) => [athlete.id, athlete]));
  const lines = resultList
    .map((result) => {
      const entry = entryList.find((item) => item.id === result.entryId);
      const event = entry ? eventList.find((item) => item.id === entry.eventId) : undefined;
      if (!entry || !event) return null;
      const athlete = entry.athleteId ? athleteById.get(entry.athleteId) : undefined;
      const detail =
        result.status === "dns"
          ? "Did not start"
          : result.status === "dnf"
            ? "Did not finish"
            : result.status === "dq"
              ? "Disqualified"
              : result.mark == null
                ? "No mark"
                : withUnit(result.mark, markStyle(event.kind));
      return {
        ageGroup: event.ageGroup,
        gender: event.gender,
        sortOrder: event.sortOrder,
        eventLabel: `${ageLabel(event.ageGroup)} ${genderLabel(event.gender)} ${event.name}`,
        name: athlete?.name ?? entry.team,
        team: athlete?.team ?? entry.team,
        detail,
        place: result.place,
        points: result.points,
        record: result.recordFlag,
      };
    })
    .filter((line) => line != null)
    .sort(
      (left, right) =>
        ageIndex(left.ageGroup) - ageIndex(right.ageGroup) ||
        genderIndex(left.gender) - genderIndex(right.gender) ||
        left.sortOrder - right.sortOrder ||
        (left.place ?? 99) - (right.place ?? 99) ||
        left.name.localeCompare(right.name),
    );

  const totals = new Map<string, { points: number; records: number }>();
  for (const line of lines) {
    const current = totals.get(line.team) ?? { points: 0, records: 0 };
    current.points += line.points;
    if (line.record) current.records += 1;
    totals.set(line.team, current);
  }
  const ranked = [...totals.entries()].sort((left, right) => right[1].points - left[1].points || left[0].localeCompare(right[0]));
  let position = 0;
  let previous = Number.NaN;
  const teams = ranked.map(([team, total], index) => {
    if (total.points !== previous) position = index + 1;
    previous = total.points;
    return { position, team, points: total.points, records: total.records };
  });
  return { meet, teams, lines };
}

export type DeskEntry = {
  id: number;
  name: string;
  bib: string;
  team: string;
  runners: string;
  seed: number | null;
  heat: number | null;
  lane: number | null;
  status: string | null;
  mark: number | null;
  place: number | null;
  points: number | null;
  record: boolean;
  attempts: Array<{ attemptNumber: number; mark: number | null; foul: boolean }>;
  clearances: Array<{ height: number; notation: string }>;
};

export async function loadEvent(meetId: number, eventId: number) {
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const entryList = await db.select().from(entries).where(eq(entries.eventId, event.id));
  const entryIds = entryList.map((entry) => entry.id);
  const [attemptList, clearanceList, drawList, resultList, athleteList, bookRows] = await Promise.all([
    entryIds.length ? db.select().from(attempts).where(inArray(attempts.entryId, entryIds)) : Promise.resolve([]),
    entryIds.length ? db.select().from(clearances).where(inArray(clearances.entryId, entryIds)) : Promise.resolve([]),
    entryIds.length ? db.select().from(draws).where(inArray(draws.entryId, entryIds)) : Promise.resolve([]),
    entryIds.length ? db.select().from(results).where(inArray(results.entryId, entryIds)) : Promise.resolve([]),
    db.select().from(athletes).where(eq(athletes.meetId, meet.id)),
    db.select().from(standingRecords).where(eq(standingRecords.organizationId, meet.organizationId)),
  ]);
  const athleteById = new Map(athleteList.map((athlete) => [athlete.id, athlete]));
  const deskEntries: DeskEntry[] = entryList.map((entry) => {
    const athlete = entry.athleteId ? athleteById.get(entry.athleteId) : undefined;
    const slot = drawList.find((item) => item.entryId === entry.id);
    const result = resultList.find((item) => item.entryId === entry.id);
    return {
      id: entry.id,
      name: athlete?.name ?? entry.team,
      bib: athlete?.bib ?? "",
      team: athlete?.team ?? entry.team,
      runners: entry.relayName,
      seed: entry.seedMark,
      heat: slot?.heatNumber ?? null,
      lane: slot?.lane ?? null,
      status: result?.status ?? null,
      mark: result?.mark ?? null,
      place: result?.place ?? null,
      points: result ? result.points : null,
      record: result?.recordFlag ?? false,
      attempts: attemptList
        .filter((attempt) => attempt.entryId === entry.id)
        .sort((left, right) => left.attemptNumber - right.attemptNumber),
      clearances: clearanceList.filter((cell) => cell.entryId === entry.id),
    };
  });
  const drawn = deskEntries.some((entry) => entry.heat != null);
  deskEntries.sort((left, right) => {
    if (drawn && left.heat != null && right.heat != null) {
      return left.heat - right.heat || (left.lane ?? 0) - (right.lane ?? 0);
    }
    return bibRank(left.bib) - bibRank(right.bib) || left.name.localeCompare(right.name);
  });
  const taken = new Set(entryList.map((entry) => entry.athleteId));
  const available = athleteList
    .filter((athlete) => athlete.ageGroup === event.ageGroup && athlete.gender === event.gender && !taken.has(athlete.id))
    .sort((left, right) => left.name.localeCompare(right.name));
  const clubRecord = bookRows.find(
    (record) =>
      record.discipline === event.discipline && record.ageGroup === event.ageGroup && record.gender === event.gender,
  );
  const scoringRecord = shownRecord(
    event,
    new Map(clubRecord ? [[recordKey(event.discipline, event.ageGroup, event.gender), clubRecord]] : []),
  );
  return {
    meet,
    event,
    entries: deskEntries,
    available,
    heights: parseHeightList(event.barHeights),
    scoringRecord,
    clubRecord: clubRecord ? { mark: clubRecord.mark, athleteName: clubRecord.athleteName, year: clubRecord.year } : null,
    direction: betterDirection(event.kind),
  };
}

export function recordsDiffer(scoring: RecordView | null, club: RecordView | null): boolean {
  if (!club) return false;
  if (!scoring) return true;
  return !marksEqual(scoring.mark, club.mark) || scoring.athleteName !== club.athleteName || scoring.year !== club.year;
}
