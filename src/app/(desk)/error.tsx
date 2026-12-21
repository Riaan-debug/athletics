"use client";

export default function DeskError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel stack">
      <h1>Something went wrong</h1>
      <p>{error.message}</p>
      <button className="btn" type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
