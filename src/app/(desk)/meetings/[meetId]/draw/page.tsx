import Link from "next/link";
import { PrintButton } from "@/components/client";
import { AgeJump, Notice, PageIntro } from "@/components/ui";
import { AGE_GROUPS, ageLabel, genderLabel } from "@/lib/catalogue";
import { parseId, readParam } from "@/lib/ids";
import { drawMeet } from "@/server/actions/entries";
import { loadDraw } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function DrawPage({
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
  const { meet, sections } = await loadDraw(id);
  const ages = AGE_GROUPS.filter((age) => sections.some((section) => section.ageGroup === age));
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Draw"
        lede="Track heats are balanced and the fastest seeds get the middle lanes. Field events run from the lowest seed to the highest. Places still follow the mark, across every heat."
        actions={
          <>
            <form action={drawMeet}>
              <input type="hidden" name="meetId" value={meet.id} />
              <button className="btn primary" type="submit">
                Draw events with athletes
              </button>
            </form>
            <PrintButton label="Print start lists" />
          </>
        }
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      {sections.length === 0 ? (
        <p className="hint">Add athletes to events before drawing. Events with nobody in them stay off this list.</p>
      ) : (
        <>
          <AgeJump ages={[...ages]} />
          {sections.map((section) => {
            const heats = [...new Set(section.rows.map((row) => row.heat ?? 0))];
            return (
              <section key={section.id} id={section.ageGroup} className="panel stack">
                <h2>
                  <Link href={`/meetings/${meet.id}/events/${section.id}`}>
                    {ageLabel(section.ageGroup)} {genderLabel(section.gender)} {section.name}
                  </Link>
                </h2>
                {!section.drawn ? <p className="hint">Not drawn yet.</p> : null}
                {heats.map((heat) => (
                  <div key={heat} className="table-wrap">
                    {section.drawn && (section.kind === "track" || section.kind === "relay") ? <h3>Heat {heat}</h3> : null}
                    <table className="data">
                      <thead>
                        <tr>
                          <th>{section.kind === "track" || section.kind === "relay" ? "Lane" : "Order"}</th>
                          <th>Bib</th>
                          <th>{section.kind === "relay" ? "Team" : "Athlete"}</th>
                          <th>{section.kind === "relay" ? "Runners" : "Team"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.rows
                          .filter((row) => (row.heat ?? 0) === heat)
                          .map((row, index) => (
                            <tr key={`${section.id}-${heat}-${index}`}>
                              <td>{row.lane ?? "—"}</td>
                              <td>{row.bib || "—"}</td>
                              <td>{row.name}</td>
                              <td>{section.kind === "relay" ? row.runners || "—" : row.team}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
