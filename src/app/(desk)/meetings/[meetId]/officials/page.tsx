import Link from "next/link";
import { PrintButton } from "@/components/client";
import { Notice, PageIntro } from "@/components/ui";
import { AGE_GROUPS, DUTY_ROLES, ageLabel, genderLabel } from "@/lib/catalogue";
import { parseId, readParam } from "@/lib/ids";
import { assignDuty, removeDuty } from "@/server/actions/people";
import { loadDuties } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function DutiesPage({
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
  const { meet, officials, events, duties } = await loadDuties(id);
  const eventChoices = [...events].sort(
    (left, right) =>
      AGE_GROUPS.indexOf(left.ageGroup as (typeof AGE_GROUPS)[number]) -
        AGE_GROUPS.indexOf(right.ageGroup as (typeof AGE_GROUPS)[number]) ||
      left.name.localeCompare(right.name),
  );
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Officials"
        lede="Assign the duties for this meeting. A field judge can also be tied to one event. The roster lives under Officials in the sidebar."
        actions={<PrintButton label="Print duty sheet" />}
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      {officials.length === 0 ? (
        <p className="hint">
          Add people on the <Link href="/officials">roster</Link> first.
        </p>
      ) : (
        <form action={assignDuty} className="panel fields no-print">
          <input type="hidden" name="meetId" value={meet.id} />
          <label>
            Official
            <select name="officialId" required>
              {officials.map((official) => (
                <option key={official.id} value={official.id}>
                  {official.name}
                  {official.active ? "" : " (inactive)"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Duty
            <select name="role" required>
              {DUTY_ROLES.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </label>
          <label>
            Event, optional
            <select name="eventId" defaultValue="">
              <option value="">Whole meeting</option>
              {eventChoices.map((event) => (
                <option key={event.id} value={event.id}>
                  {ageLabel(event.ageGroup)} {genderLabel(event.gender)} {event.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary" type="submit">
            Assign
          </button>
        </form>
      )}
      {duties.length === 0 ? (
        <p className="hint">No duties assigned yet.</p>
      ) : (
        <div className="table-wrap panel">
          <table className="data">
            <thead>
              <tr>
                <th>Duty</th>
                <th>Official</th>
                <th>Event</th>
                <th className="no-print" />
              </tr>
            </thead>
            <tbody>
              {duties.map((duty) => (
                <tr key={duty.id}>
                  <td>{duty.role}</td>
                  <td>{duty.officialName}</td>
                  <td>{duty.eventLabel ?? "Whole meeting"}</td>
                  <td className="no-print">
                    <form action={removeDuty}>
                      <input type="hidden" name="meetId" value={meet.id} />
                      <input type="hidden" name="dutyId" value={duty.id} />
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
      )}
    </div>
  );
}
