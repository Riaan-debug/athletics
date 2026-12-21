import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel stack">
      <h1>That page is not on this desk</h1>
      <Link className="btn" href="/meetings">
        Back to meetings
      </Link>
    </div>
  );
}
