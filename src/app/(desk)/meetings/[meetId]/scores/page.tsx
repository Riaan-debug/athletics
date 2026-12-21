import { PrintButton } from "@/components/client";
import { Notice, PageIntro } from "@/components/ui";
import { parseId, readParam } from "@/lib/ids";
import { loadScores } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function ScoresPage({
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
  const { teams, lines } = await loadScores(id);
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Scores"
        lede="Each team’s points are the sum of its athletes and relays. A new record is 7 instead of place points. 1st is 6, 2nd is 5, 3rd is 4, and everyone else who takes part gets 1."
        actions={<PrintButton label="Print scores" />}
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      {teams.length === 0 ? (
        <p className="hint">Save results on an event and the team totals will appear here.</p>
      ) : (
        <>
          <div className="score-grid">
            {teams.map((team) => (
              <article key={team.team} className="panel score-card">
                <p className="kicker">
                  {team.position}
                  {team.records ? ` · ${team.records} record${team.records === 1 ? "" : "s"}` : ""}
                </p>
                <h2>{team.team}</h2>
                <strong>{team.points}</strong>
              </article>
            ))}
          </div>
          <div className="table-wrap panel">
            <table className="data">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Athlete</th>
                  <th>Team</th>
                  <th>Result</th>
                  <th className="num">Place</th>
                  <th className="num">Points</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={`${line.eventLabel}-${line.name}-${index}`} className={line.record ? "row-record" : undefined}>
                    <td>{line.eventLabel}</td>
                    <td>{line.name}</td>
                    <td>{line.team}</td>
                    <td>{line.detail}</td>
                    <td className="num">{line.place ?? "—"}</td>
                    <td className="num">
                      {line.points}
                      {line.record ? <span className="tag">Record</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
