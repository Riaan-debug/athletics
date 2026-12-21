import { AgeGenderFilter, EventBoard, Notice, PageIntro } from "@/components/ui";
import { parseId, readParam } from "@/lib/ids";
import { loadProgramme } from "@/server/queries";
import { notFound } from "next/navigation";

export default async function ResultsPage({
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
  const shown = items.filter((item) => (age === "all" || item.ageGroup === age) && (gender === "all" || item.gender === gender));
  const started = items.filter((item) => item.entryCount > 0);
  const done = started.filter((item) => item.resultCount > 0).length;
  return (
    <div className="stack">
      <PageIntro
        level={2}
        title="Results"
        lede="Open an event to enter marks. Places and points are worked out when you save. The record for that event stays on the sheet."
      />
      <Notice notice={readParam(query.notice)} error={readParam(query.error)} />
      <p className="hint">
        {started.length === 0
          ? "No events have athletes yet."
          : `${done} of ${started.length} events with athletes have results.`}
      </p>
      <AgeGenderFilter age={age} gender={gender} />
      <EventBoard meetId={meet.id} items={shown} mode="results" />
    </div>
  );
}
