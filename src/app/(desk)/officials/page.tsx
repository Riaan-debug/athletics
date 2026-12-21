import { ConfirmButton } from "@/components/client";
import { Notice, PageIntro } from "@/components/ui";
import { readParam } from "@/lib/ids";
import { deleteOfficial, saveOfficial } from "@/server/actions/people";
import { loadOfficials } from "@/server/queries";

export const metadata = { title: "Officials" };

export default async function OfficialsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { officials } = await loadOfficials();
  return (
    <div className="stack">
      <PageIntro title="Officials" lede="Keep the roster here. Assign people to duties from inside a meeting." />
      <Notice notice={readParam(params.notice)} error={readParam(params.error)} />
      <form action={saveOfficial} className="panel fields">
        <label>
          Name
          <input name="name" required />
        </label>
        <label>
          Contact
          <input name="contact" placeholder="Phone or email" />
        </label>
        <label>
          Grade
          <input name="grade" placeholder="Level 1" />
        </label>
        <label>
          Active
          <input type="checkbox" name="active" value="1" defaultChecked />
        </label>
        <button className="btn primary" type="submit">
          Add official
        </button>
      </form>
      {officials.length === 0 ? (
        <p className="hint">No officials yet.</p>
      ) : (
        <div className="table-wrap panel">
          <table className="data">
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Grade</th>
                <th>Active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {officials.map((official) => (
                <tr key={official.id}>
                  <td>{official.name}</td>
                  <td>{official.contact || "—"}</td>
                  <td>{official.grade || "—"}</td>
                  <td>{official.active ? "Yes" : "No"}</td>
                  <td>
                    <details className="editor">
                      <summary>Edit</summary>
                      <form action={saveOfficial} className="stack">
                        <input type="hidden" name="officialId" value={official.id} />
                        <div className="fields">
                          <label>
                            Name
                            <input name="name" defaultValue={official.name} required />
                          </label>
                          <label>
                            Contact
                            <input name="contact" defaultValue={official.contact} />
                          </label>
                          <label>
                            Grade
                            <input name="grade" defaultValue={official.grade} />
                          </label>
                          <label>
                            Active
                            <input type="checkbox" name="active" value="1" defaultChecked={official.active} />
                          </label>
                        </div>
                        <button className="btn" type="submit">
                          Save
                        </button>
                      </form>
                      <form action={deleteOfficial}>
                        <input type="hidden" name="officialId" value={official.id} />
                        <ConfirmButton label="Remove" confirm={`Remove ${official.name} from the roster?`} />
                      </form>
                    </details>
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
