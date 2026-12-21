import type { Metadata } from "next";
import { MeetTabs } from "@/components/client";
import { formatDate } from "@/lib/marks";
import { parseId } from "@/lib/ids";
import { loadMeet } from "@/server/queries";
import { notFound } from "next/navigation";

export async function generateMetadata({ params }: { params: Promise<{ meetId: string }> }): Promise<Metadata> {
  const { meetId } = await params;
  const id = parseId(meetId);
  if (!id) return { title: "Meeting" };
  const { meet } = await loadMeet(id);
  return { title: meet.name };
}

export default async function MeetLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ meetId: string }>;
}) {
  const { meetId } = await params;
  const id = parseId(meetId);
  if (!id) notFound();
  const { club, meet } = await loadMeet(id);
  return (
    <div className="stack">
      <header className="meet-head">
        <p className="print-only">{club.name}</p>
        <p className="kicker">
          {formatDate(meet.meetDate)}
          {meet.venue ? ` · ${meet.venue}` : ""}
        </p>
        <h1>{meet.name}</h1>
        <MeetTabs meetId={meet.id} />
      </header>
      {children}
    </div>
  );
}
