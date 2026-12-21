import { SideNav } from "@/components/client";
import { getClub } from "@/server/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const club = await getClub();
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="shell">
        <SideNav clubName={club.name} />
        <main id="content" className="main">
          <div className="wrap">{children}</div>
        </main>
      </div>
    </>
  );
}
