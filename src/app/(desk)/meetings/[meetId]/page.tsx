import { AgeGenderFilter, EventBoard, Notice, PageIntro } from "@/components/ui";
import { AGE_GROUPS, DISCIPLINES, GENDERS, ageLabel, genderLabel, type AgeGroup, type Gender } from "@/lib/catalogue";
import { parseId, readParam } from "@/lib/ids";
import { addEvent, updateMeet } from "@/server/actions/meetings";
import { loadProgramme } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function ProgrammePage({
  params,
  searchParams,
}: {
  params: Promise<{ meetId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { meetId } = await params;
  const id = parseId(meetId);
  if (!id) notFound();
  const query = await searchParams;
  const age = readParam(query.age) || "all";
  const gender = readParam(query.gender) || "all";
  const { meet, items } = await loadProgramme(id);
  const shown = items.filter(
    (item) =>
      (age === "all" || item.ageGroup === age) &&
      (gender === "all" || item.gender === gender) &&
      (AGE_GROUPS.includes(age as AgeGroup) || age === "all") &&
      (GENDERS.includes(gender as Gender) || gender === "all"),
  );
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Programme"
        lede="Under 6 includes 60m and 80m. Discus and javelin are with the older groups. An event this school does not run can be left empty, or you can add any item to another age."
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      <details className="editor no-print">
        <summary>Meeting details</summary>
        <form action={updateMeet} className="fields">
          <input type="hidden" name="meetId" value={meet.id} />
          <label>
            Name
            <input name="name" defaultValue={meet.name} required />
          </label>
          <label>
            Date
            <input name="meetDate" type="date" defaultValue={meet.meetDate} required />
          </label>
          <label>
            Venue
            <input name="venue" defaultValue={meet.venue} />
          </label>
          <button className="btn" type="submit">
            Save details
          </button>
        </form>
      </details>
      <AgeGenderFilter age={age} gender={gender} />
      <EventBoard meetId={meet.id} items={shown} mode="programme" />
      <form action={addEvent} className="panel fields no-print">
        <h2 className="wide">Add an event</h2>
        <input type="hidden" name="meetId" value={meet.id} />
        <label>
          Event
          <select name="discipline" required>
            {DISCIPLINES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Age
          <select name="ageGroup" defaultValue={age !== "all" ? age : "U6"}>
            {AGE_GROUPS.map((item) => (
              <option key={item} value={item}>
                {ageLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Gender
          <select name="gender" defaultValue={gender !== "all" ? gender : "girls"}>
            {GENDERS.map((item) => (
              <option key={item} value={item}>
                {genderLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" type="submit">
          Add to programme
        </button>
      </form>
    </div>
  );
}
