import { EventDesk } from "@/components/event-desk";
import { Notice } from "@/components/ui";
import { parseId, readParam } from "@/lib/ids";
import { loadEvent } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ meetId: string; eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { meetId, eventId } = await params;
  const meetingId = parseId(meetId);
  const itemId = parseId(eventId);
  if (!meetingId || !itemId) notFound();
  const query = await searchParams;
  const data = await loadEvent(meetingId, itemId);
  return (
    <div className="stack">
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      <EventDesk
        meetId={data.meet.id}
        meetDate={data.meet.meetDate}
        event={data.event}
        entries={data.entries}
        available={data.available}
        heights={data.heights}
        scoringRecord={data.scoringRecord}
        clubRecord={data.clubRecord}
        direction={data.direction}
      />
    </div>
  );
}
