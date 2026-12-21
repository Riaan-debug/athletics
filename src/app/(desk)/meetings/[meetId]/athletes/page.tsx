import { Notice, PageIntro } from "@/components/ui";
import { AGE_GROUPS, GENDERS, ageLabel, genderLabel } from "@/lib/catalogue";
import { parseId, readParam } from "@/lib/ids";
import { addAthletes, deleteAthlete, saveAthlete, saveAthleteEvents } from "@/server/actions/people";
import { loadAthletes } from "@/server/queries";
import { ConfirmButton } from "@/components/client";
import { notFound } from "next/navigation";

export default async function AthletesPage({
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
  const q = readParam(query.q).trim().toLowerCase();
  const { meet, athletes, events } = await loadAthletes(id);
  const shown = athletes.filter((athlete) => {
    const ageOk = age === "all" || athlete.ageGroup === age;
    const genderOk = gender === "all" || athlete.gender === gender;
    const text = `${athlete.name} ${athlete.team} ${athlete.bib}`.toLowerCase();
    return ageOk && genderOk && (!q || text.includes(q));
  });
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Athletes"
        lede="Add each athlete with a team. Points for the meeting are totalled by team. Relays are added on the relay event itself."
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      <div className="pair">
        <form action={saveAthlete} className="panel fields">
          <h2 className="wide">Add one athlete</h2>
          <input type="hidden" name="meetId" value={meet.id} />
          <label>
            Name
            <input name="name" required />
          </label>
          <label>
            Team
            <input name="team" required placeholder="Red" />
          </label>
          <label>
            Age
            <select name="ageGroup" defaultValue="U6">
              {AGE_GROUPS.map((item) => (
                <option key={item} value={item}>
                  {ageLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Gender
            <select name="gender" defaultValue="girls">
              {GENDERS.map((item) => (
                <option key={item} value={item}>
                  {genderLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bib
            <input name="bib" />
          </label>
          <button className="btn primary" type="submit">
            Add athlete
          </button>
        </form>
        <form action={addAthletes} className="panel fields">
          <h2 className="wide">Add several</h2>
          <input type="hidden" name="meetId" value={meet.id} />
          <label>
            Age
            <select name="ageGroup" defaultValue="U6">
              {AGE_GROUPS.map((item) => (
                <option key={item} value={item}>
                  {ageLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Gender
            <select name="gender" defaultValue="girls">
              {GENDERS.map((item) => (
                <option key={item} value={item}>
                  {genderLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Team if a line has none
            <input name="team" placeholder="Red" />
          </label>
          <label className="wide">
            One athlete per line: Name | Team | Bib
            <textarea name="lines" placeholder={"Mia Jacobs | Red | 12\nAnele Dlamini | Blue | 13"} />
          </label>
          <button className="btn" type="submit">
            Add list
          </button>
        </form>
      </div>
      <form className="filters no-print" method="get">
        <label>
          Search
          <input name="q" defaultValue={readParam(query.q)} placeholder="Name or team" />
        </label>
        <label>
          Age
          <select name="age" defaultValue={age}>
            <option value="all">All ages</option>
            {AGE_GROUPS.map((item) => (
              <option key={item} value={item}>
                {ageLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Gender
          <select name="gender" defaultValue={gender}>
            <option value="all">Boys and girls</option>
            {GENDERS.map((item) => (
              <option key={item} value={item}>
                {genderLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" type="submit">
          Show
        </button>
      </form>
      {shown.length === 0 ? (
        <p className="hint">No athletes to show.</p>
      ) : (
        <div className="table-wrap panel">
          <table className="data">
            <thead>
              <tr>
                <th>Bib</th>
                <th>Name</th>
                <th>Team</th>
                <th>Age</th>
                <th>Gender</th>
                <th>Events</th>
                <th className="no-print" />
              </tr>
            </thead>
            <tbody>
              {shown.map((athlete) => {
                const choices = events.filter(
                  (event) => event.ageGroup === athlete.ageGroup && event.gender === athlete.gender,
                );
                return (
                  <tr key={athlete.id}>
                    <td>{athlete.bib || "—"}</td>
                    <td>{athlete.name}</td>
                    <td>{athlete.team}</td>
                    <td>{ageLabel(athlete.ageGroup)}</td>
                    <td>{genderLabel(athlete.gender)}</td>
                    <td>{athlete.eventNames.length ? athlete.eventNames.join(", ") : "—"}</td>
                    <td className="no-print">
                      <details className="editor">
                        <summary>Edit</summary>
                        <div className="stack">
                          <form action={saveAthlete} className="fields">
                            <input type="hidden" name="meetId" value={meet.id} />
                            <input type="hidden" name="athleteId" value={athlete.id} />
                            <label>
                              Name
                              <input name="name" defaultValue={athlete.name} required />
                            </label>
                            <label>
                              Team
                              <input name="team" defaultValue={athlete.team} required />
                            </label>
                            <label>
                              Age
                              <select name="ageGroup" defaultValue={athlete.ageGroup}>
                                {AGE_GROUPS.map((item) => (
                                  <option key={item} value={item}>
                                    {ageLabel(item)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Gender
                              <select name="gender" defaultValue={athlete.gender}>
                                {GENDERS.map((item) => (
                                  <option key={item} value={item}>
                                    {genderLabel(item)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Bib
                              <input name="bib" defaultValue={athlete.bib} />
                            </label>
                            <button className="btn" type="submit">
                              Save athlete
                            </button>
                          </form>
                          <form action={saveAthleteEvents} className="stack">
                            <input type="hidden" name="meetId" value={meet.id} />
                            <input type="hidden" name="athleteId" value={athlete.id} />
                            <p className="hint">Tick the events this athlete is in.</p>
                            <div className="check-grid">
                              {choices.map((event) => (
                                <label key={event.id}>
                                  <input
                                    type="checkbox"
                                    name="eventId"
                                    value={event.id}
                                    defaultChecked={athlete.eventIds.includes(event.id)}
                                  />
                                  {event.name}
                                </label>
                              ))}
                            </div>
                            <button className="btn" type="submit">
                              Save events
                            </button>
                          </form>
                          <form action={deleteAthlete}>
                            <input type="hidden" name="meetId" value={meet.id} />
                            <input type="hidden" name="athleteId" value={athlete.id} />
                            <ConfirmButton label="Remove athlete" confirm={`Remove ${athlete.name} and their entries?`} />
                          </form>
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
