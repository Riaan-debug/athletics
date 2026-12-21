"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SideNav({ clubName }: { clubName: string }) {
  const pathname = usePathname();
  const links = [
    ["/meetings", "Meetings"],
    ["/officials", "Officials"],
  ];
  return (
    <aside className="sidebar">
      <div>
        <p className="wordmark">
          <span>Athletics</span>
          Desk
        </p>
        <p className="club-name">{clubName}</p>
      </div>
      <nav aria-label="Main">
        {links.map(([href, label]) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className={active ? "nav-link active" : "nav-link"} aria-current={active ? "page" : undefined}>
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

const TABS = [
  ["", "Programme"],
  ["/athletes", "Athletes"],
  ["/records", "Records"],
  ["/draw", "Draw"],
  ["/officials", "Officials"],
  ["/results", "Results"],
  ["/scores", "Scores"],
];

export function MeetTabs({ meetId }: { meetId: number }) {
  const pathname = usePathname();
  const base = `/meetings/${meetId}`;
  return (
    <nav className="tabs no-print" aria-label="Meeting">
      {TABS.map(([href, label]) => {
        const path = `${base}${href}`;
        const active =
          href === ""
            ? pathname === base
            : href === "/results"
              ? pathname.startsWith(`${base}/results`) || pathname.startsWith(`${base}/events`)
              : pathname.startsWith(path);
        return (
          <Link key={label} href={path} className={active ? "tab active" : "tab"} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button className="btn no-print" type="button" onClick={() => window.print()}>
      {label}
    </button>
  );
}

export function ConfirmButton({ label, confirm, className }: { label: string; confirm: string; className?: string }) {
  return (
    <button
      className={className ?? "btn danger"}
      type="submit"
      onClick={(event) => {
        if (!window.confirm(confirm)) event.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
