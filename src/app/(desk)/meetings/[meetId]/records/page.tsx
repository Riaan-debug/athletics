import { AgeGenderFilter, AgeJump, Notice, PageIntro } from "@/components/ui";
import { AGE_GROUPS, ageLabel, genderLabel, markStyle } from "@/lib/catalogue";
import { parseId, readParam } from "@/lib/ids";
import { saveRecords } from "@/server/actions/records";
import { loadRecords } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function RecordsPage({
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
  const { meet, items } = await loadRecords(id);
  const shown = items.filter((item) => (age === "all" || item.ageGroup === age) && (gender === "all" || item.gender === gender));
  const ages = AGE_GROUPS.filter((group) => shown.some((item) => item.ageGroup === group));
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Records"
        lede="Read in the standing record for each event. It is shown while results are entered. Read them in before you save results. A better mark scores 7 and can be saved as the new club record."
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      {items.some((item) => item.locked) ? (
        <p className="hint">Some events already have results. Saving here updates the club book and leaves those points on the record they started with.</p>
      ) : null}
      <AgeGenderFilter age={age} gender={gender} />
      <AgeJump ages={[...ages]} />
      <form action={saveRecords} className="stack">
        <input type="hidden" name="meetId" value={meet.id} />
        <div className="table-wrap panel">
          <table className="data">
            <thead>
              <tr>
                <th>Event</th>
                <th>Record</th>
                <th>Athlete</th>
                <th>Year</th>
              </tr>
            </thead>
            {ages.map((group) => (
              <tbody key={group}>
                <tr id={group} className="group-row">
                  <th colSpan={4}>{ageLabel(group)}</th>
                </tr>
                {shown
                  .filter((item) => item.ageGroup === group)
                  .map((item) => (
                    <tr key={item.id}>
                      <td>
                        {genderLabel(item.gender)} {item.name}
                        <input type="hidden" name="eventId" value={item.id} />
                      </td>
                      <td>
                        <input
                          className="mark-input"
                          name={`mark-${item.id}`}
                          defaultValue={item.mark}
                          placeholder={markStyle(item.kind) === "time" ? "12.34" : "4.50"}
                          aria-label={`Record for ${item.name}`}
                          autoComplete="off"
                        />
                      </td>
                      <td>
                        <input name={`name-${item.id}`} defaultValue={item.athleteName} aria-label={`Record holder for ${item.name}`} />
                      </td>
                      <td>
                        <input className="mark-input" name={`year-${item.id}`} defaultValue={item.year} aria-label={`Year for ${item.name}`} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
        <div className="save-bar">
          <button className="btn primary" type="submit">
            Save records
          </button>
        </div>
      </form>
    </div>
  );
}
