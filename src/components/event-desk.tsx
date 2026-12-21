import Link from "next/link";
import { adoptRecord, saveResults } from "@/server/actions/results";
import { addEntry, addRelay, drawEvent, removeEntry, saveSeeds } from "@/server/actions/entries";
import { removeEvent } from "@/server/actions/meetings";
import { ageLabel, genderLabel, markStyle } from "@/lib/catalogue";
import { formatMark, isStrictlyBetter, marksEqual, recordLine, yearOf } from "@/lib/marks";
import { recordsDiffer, type DeskEntry, type RecordView } from "@/server/queries";
import { ConfirmButton } from "@/components/client";

type AthleteOption = { id: number; name: string; team: string; bib: string };
type EventInfo = {
  id: number;
  name: string;
  ageGroup: string;
  gender: string;
  kind: string;
  attempts: number;
  beatLocked: boolean;
  barHeights: string;
};

export function EventDesk({
  meetId,
  meetDate,
  event,
  entries,
  available,
  heights,
  scoringRecord,
  clubRecord,
  direction,
}: {
  meetId: number;
  meetDate: string;
  event: EventInfo;
  entries: DeskEntry[];
  available: AthleteOption[];
  heights: number[];
  scoringRecord: RecordView | null;
  clubRecord: RecordView | null;
  direction: "lower" | "higher";
}) {
  const style = markStyle(event.kind);
  const track = event.kind === "track" || event.kind === "relay";
  const highjump = event.kind === "highjump";
  const title = `${ageLabel(event.ageGroup)} ${genderLabel(event.gender).toLowerCase()} ${event.name}`;
  const setters = entries.filter((entry) => entry.record && entry.mark != null);
  let best: number | null = null;
  for (const entry of setters) {
    if (entry.mark == null) continue;
    if (best == null || isStrictlyBetter(entry.mark, best, direction)) best = entry.mark;
  }
  const names = setters
    .filter((entry) => entry.mark != null && best != null && marksEqual(entry.mark, best))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right))
    .join(" / ");
  const alreadySaved =
    clubRecord != null &&
    best != null &&
    marksEqual(clubRecord.mark, best) &&
    clubRecord.athleteName === names &&
    clubRecord.year === yearOf(meetDate);

  return (
    <div className="stack">
      <header className="page-intro">
        <div>
          <p className="kicker">
            <Link href={`/meetings/${meetId}/results`}>Results</Link>
          </p>
          <h2>{title}</h2>
        </div>
      </header>

      <section className={setters.length > 0 ? "record-banner broken" : "record-banner"}>
        <p>
          <strong>Record to beat: </strong>
          {scoringRecord
            ? recordLine(scoringRecord, style)
            : "No record read in. A new record scores 7 only after one is read in."}
        </p>
        {event.beatLocked && recordsDiffer(scoringRecord, clubRecord) && clubRecord ? (
          <p>Club record book: {recordLine(clubRecord, style)}. Points on this sheet stay on the record to beat.</p>
        ) : null}
        {setters.length > 0 && !alreadySaved ? (
          <form action={adoptRecord}>
            <input type="hidden" name="meetId" value={meetId} />
            <input type="hidden" name="eventId" value={event.id} />
            <button className="btn primary" type="submit">
              Save this record
            </button>
          </form>
        ) : null}
      </section>

      {event.kind === "relay" ? (
        <form action={addRelay} className="panel fields">
          <input type="hidden" name="meetId" value={meetId} />
          <input type="hidden" name="eventId" value={event.id} />
          <label>
            Team
            <input name="team" required />
          </label>
          <label className="wide">
            Runners, optional
            <input name="runners" />
          </label>
          <label>
            Seed time
            <input name="seed" placeholder="1:05.20" />
          </label>
          <button className="btn primary" type="submit">
            Add relay
          </button>
        </form>
      ) : available.length > 0 ? (
        <form action={addEntry} className="panel fields">
          <input type="hidden" name="meetId" value={meetId} />
          <input type="hidden" name="eventId" value={event.id} />
          <label>
            Athlete
            <select name="athleteId" required>
              {available.map((athlete) => (
                <option key={athlete.id} value={athlete.id}>
                  {athlete.name} · {athlete.team}
                  {athlete.bib ? ` · ${athlete.bib}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Seed mark
            <input name="seed" placeholder={track ? "12.34" : "4.50"} />
          </label>
          <button className="btn primary" type="submit">
            Add to this event
          </button>
        </form>
      ) : (
        <p className="hint">
          {entries.length === 0 ? (
            <>
              Add {genderLabel(event.gender).toLowerCase()} in {ageLabel(event.ageGroup).toLowerCase()} on the{" "}
              <Link href={`/meetings/${meetId}/athletes`}>Athletes</Link> page, then come back to enter them.
            </>
          ) : (
            "Every matching athlete is already in this event."
          )}
        </p>
      )}

      {entries.length > 0 ? (
        <>
          {highjump ? (
            <label className="field">
              Bar heights in metres
              <input
                name="heights"
                form="results"
                defaultValue={heights.map((height) => height.toFixed(2)).join(", ")}
                placeholder="1.00, 1.05, 1.10"
                autoComplete="off"
              />
              <span className="hint">O cleared, XO cleared on the second jump, XXX failed, - passed. Save once after changing the heights.</span>
            </label>
          ) : null}
          <div className="table-wrap panel">
            <table className="data">
              <thead>
                <tr>
                  <th>{track ? "Heat" : "Order"}</th>
                  {track ? <th>Lane</th> : null}
                  {event.kind === "relay" ? null : <th>Bib</th>}
                  <th>{event.kind === "relay" ? "Team" : "Athlete"}</th>
                  {event.kind === "relay" ? <th>Runners</th> : <th>Team</th>}
                  <th>Seed</th>
                  {track ? <th>Time</th> : null}
                  {event.kind === "horizontal" || event.kind === "throw"
                    ? Array.from({ length: event.attempts }, (_, index) => <th key={index}>{index + 1}</th>)
                    : null}
                  {highjump ? heights.map((height) => <th key={height}>{height.toFixed(2)}</th>) : null}
                  {track ? null : <th>Best</th>}
                  <th>Status</th>
                  <th className="num">Place</th>
                  <th className="num">Points</th>
                  <th className="no-print" />
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className={entry.record ? "row-record" : undefined}>
                    <td className="num">{track ? entry.heat ?? "—" : entry.lane ?? "—"}</td>
                    {track ? <td className="num">{entry.lane ?? "—"}</td> : null}
                    {event.kind === "relay" ? null : <td>{entry.bib || "—"}</td>}
                    <td>{entry.name}</td>
                    {event.kind === "relay" ? (
                      <td>
                        <input
                          name={`runners-${entry.id}`}
                          form="seeds"
                          defaultValue={entry.runners}
                          aria-label={`Runners for ${entry.name}`}
                        />
                      </td>
                    ) : (
                      <td>{entry.team}</td>
                    )}
                    <td>
                      {event.kind === "relay" ? (
                        <input
                          className="mark-input"
                          name={`team-${entry.id}`}
                          form="seeds"
                          defaultValue={entry.team}
                          aria-label={`Team for ${entry.name}`}
                          required
                        />
                      ) : null}
                      <input
                        className="mark-input"
                        name={`seed-${entry.id}`}
                        form="seeds"
                        defaultValue={entry.seed == null ? "" : formatMark(entry.seed, style)}
                        aria-label={`Seed for ${entry.name}`}
                        autoComplete="off"
                      />
                    </td>
                    {track ? (
                      <td>
                        <input
                          className="mark-input"
                          name={`mark-${entry.id}`}
                          form="results"
                          defaultValue={entry.mark == null ? "" : formatMark(entry.mark, "time")}
                          aria-label={`Time for ${entry.name}`}
                          autoComplete="off"
                        />
                      </td>
                    ) : null}
                    {event.kind === "horizontal" || event.kind === "throw"
                      ? Array.from({ length: event.attempts }, (_, index) => {
                          const attempt = entry.attempts.find((item) => item.attemptNumber === index + 1);
                          const value = attempt?.foul ? "X" : attempt?.mark != null ? formatMark(attempt.mark, "distance") : "";
                          return (
                            <td key={index}>
                              <input
                                className="attempt-input"
                                name={`attempt-${entry.id}-${index + 1}`}
                                form="results"
                                defaultValue={value}
                                aria-label={`Attempt ${index + 1} for ${entry.name}`}
                                autoComplete="off"
                              />
                            </td>
                          );
                        })
                      : null}
                    {highjump
                      ? heights.map((height) => (
                          <td key={height}>
                            <input
                              className="cell-input"
                              name={`cell-${entry.id}-${height.toFixed(2)}`}
                              form="results"
                              defaultValue={entry.clearances.find((cell) => marksEqual(cell.height, height))?.notation ?? ""}
                              aria-label={`${height.toFixed(2)} for ${entry.name}`}
                              autoComplete="off"
                            />
                          </td>
                        ))
                      : null}
                    {track ? null : (
                      <td className="num">{entry.mark == null ? "" : formatMark(entry.mark, "distance")}</td>
                    )}
                    <td>
                      <select name={`status-${entry.id}`} form="results" defaultValue={entry.status ?? "ok"} aria-label={`Status for ${entry.name}`}>
                        <option value="ok">Competed</option>
                        <option value="dns">Did not start</option>
                        <option value="dnf">Did not finish</option>
                        <option value="dq">Disqualified</option>
                      </select>
                    </td>
                    <td className="num">{entry.place ?? (entry.status ? "—" : "")}</td>
                    <td className="num">
                      {entry.points ?? ""}
                      {entry.record ? <span className="tag">Record</span> : null}
                    </td>
                    <td className="no-print">
                      <form action={removeEntry}>
                        <input type="hidden" name="meetId" value={meetId} />
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="entryId" value={entry.id} />
                        <button className="btn quiet" type="submit">
                          Remove
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form id="seeds" action={saveSeeds} className="button-row no-print">
            <input type="hidden" name="meetId" value={meetId} />
            <input type="hidden" name="eventId" value={event.id} />
            <button className="btn" type="submit">
              Save seeds
            </button>
            <button className="btn" type="submit" formAction={drawEvent}>
              {track ? "Draw heats" : "Draw the order"}
            </button>
          </form>
          <form id="results" action={saveResults} className="button-row no-print">
            <input type="hidden" name="meetId" value={meetId} />
            <input type="hidden" name="eventId" value={event.id} />
            <button className="btn primary" type="submit">
              Save results
            </button>
          </form>
          <p className="hint">
            New record 7 · 1st 6 · 2nd 5 · 3rd 4 · everyone else who takes part 1. A record replaces place points. Did not
            start and disqualified score 0.
            {event.kind === "horizontal" || event.kind === "throw" ? " X is a foul, and the best valid mark counts." : ""}
          </p>
        </>
      ) : null}

      <form action={removeEvent} className="no-print">
        <input type="hidden" name="meetId" value={meetId} />
        <input type="hidden" name="eventId" value={event.id} />
        <ConfirmButton label="Remove this event" confirm="Remove this event and its entries?" />
      </form>
    </div>
  );
}
