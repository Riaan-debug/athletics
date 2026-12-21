import { ConfirmButton } from "@/components/client";
import { Notice, PageIntro } from "@/components/ui";
import { formatDate } from "@/lib/marks";
import { readParam } from "@/lib/ids";
import { deleteMeet, createMeet } from "@/server/actions/meetings";
import { renameClub } from "@/server/actions/people";
import { loadMeetings } from "@/server/queries";
import Link from "next/link";

export const metadata = { title: "Meetings" };

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { club, meets } = await loadMeetings();
  return (
    <div className="stack">
      <PageIntro
        title="Meetings"
        lede="Create a meeting, add the athletes, read in the records, then enter results from this desk."
      />
      <Notice notice={readParam(params.notice)} error={readParam(params.error)} />
      <form action={renameClub} className="panel fields">
        <label>
          Club or school
          <input name="name" defaultValue={club.name} required />
        </label>
        <button className="btn" type="submit">
          Save name
        </button>
      </form>
      <form action={createMeet} className="panel fields">
        <h2 className="wide">New meeting</h2>
        <label>
          Name
          <input name="name" required placeholder="Interhouse athletics" />
        </label>
        <label>
          Date
          <input name="meetDate" type="date" required />
        </label>
        <label>
          Venue
          <input name="venue" placeholder="School field" />
        </label>
        <button className="btn primary" type="submit">
          Create meeting
        </button>
      </form>
      {meets.length === 0 ? (
        <p className="hint">No meetings yet.</p>
      ) : (
        <div className="cards">
          {meets.map((meet) => (
            <article key={meet.id} className="card">
              <div>
                <h2>{meet.name}</h2>
                <p>
                  {formatDate(meet.meetDate)}
                  {meet.venue ? ` · ${meet.venue}` : ""}
                </p>
              </div>
              <div className="row-actions">
                <Link className="btn primary" href={`/meetings/${meet.id}`}>
                  Open
                </Link>
                <form action={deleteMeet}>
                  <input type="hidden" name="meetId" value={meet.id} />
                  <ConfirmButton label="Delete" confirm="Delete this meeting, including athletes and results? Club records are kept." />
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
