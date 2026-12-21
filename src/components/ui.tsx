import Link from "next/link";
import { AGE_GROUPS, ageLabel, GENDERS, genderLabel } from "@/lib/catalogue";

export function Notice({ notice, error }: { notice?: string; error?: string }) {
  if (!notice && !error) return null;
  return (
    <div className="banners">
      {error ? (
        <p className="banner bad" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="banner good" role="status">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

export function PageIntro({
  title,
  lede,
  actions,
  level = 1,
}: {
  title: string;
  lede?: string;
  actions?: React.ReactNode;
  level?: 1 | 2;
}) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <header className="page-intro">
      <div>
        <Title>{title}</Title>
        {lede ? <p>{lede}</p> : null}
      </div>
      {actions ? <div className="row-actions no-print">{actions}</div> : null}
    </header>
  );
}

export function AgeJump({ ages }: { ages: string[] }) {
  if (ages.length === 0) return null;
  return (
    <nav className="jumps no-print" aria-label="Age groups">
      {ages.map((age) => (
        <a key={age} href={`#${age}`}>
          {ageLabel(age)}
        </a>
      ))}
    </nav>
  );
}

export function AgeGenderFilter({ age, gender }: { age: string; gender: string }) {
  return (
    <form className="filters no-print" method="get">
      <label>
        Age
        <select name="age" defaultValue={age}>
          <option value="all">All ages</option>
          {AGE_GROUPS.map((item) => (
            <option key={item} value={item}>
              {ageLabel(item)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Gender
        <select name="gender" defaultValue={gender}>
          <option value="all">Boys and girls</option>
          {GENDERS.map((item) => (
            <option key={item} value={item}>
              {genderLabel(item)}
            </option>
          ))}
        </select>
      </label>
      <button className="btn" type="submit">
        Show
      </button>
    </form>
  );
}

export function EventBoard({
  meetId,
  items,
  mode,
}: {
  meetId: number;
  mode: "programme" | "results";
  items: Array<{
    id: number;
    name: string;
    ageGroup: string;
    gender: string;
    entryCount: number;
    resultCount: number;
    recordText: string | null;
  }>;
}) {
  const ages = AGE_GROUPS.filter((age) => items.some((item) => item.ageGroup === age));
  return (
    <div className="stack">
      <AgeJump ages={[...ages]} />
      {ages.map((age) => {
        const rows = items.filter((item) => item.ageGroup === age);
        return (
          <section key={age} id={age} className="panel">
            <h2>{ageLabel(age)}</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Record</th>
                    <th className="num">{mode === "results" ? "Results" : "Entries"}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link href={`/meetings/${meetId}/events/${item.id}`}>
                          {genderLabel(item.gender)} {item.name}
                        </Link>
                      </td>
                      <td>{item.recordText ?? <span className="muted">No record read in</span>}</td>
                      <td className="num">
                        {mode === "results" ? resultState(item.entryCount, item.resultCount) : entryState(item.entryCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function entryState(count: number) {
  return count === 0 ? "No entries" : String(count);
}

function resultState(entries: number, results: number) {
  if (entries === 0) return "No entries";
  if (results === 0) return "Needs results";
  if (results < entries) return `${results} of ${entries}`;
  return "Entered";
}
