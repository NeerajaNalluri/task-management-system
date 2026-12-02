import { STATUS_LABEL, isOverdue } from "../lib/format";

export default function DeadlineList({ tasks }) {
  // The next 4 open tasks with a due date
  const upcoming = tasks
    .filter((t) => t.status !== "done" && t.due)
    .sort((a, b) => a.due - b.due)
    .slice(0, 4);

  return (
    <ul className="deadlines">
      {upcoming.map((t) => (
        <li key={t.id}>
          <div className="date-box">
            <b>{t.due.getDate()}</b>
            <small>{t.due.toLocaleDateString(undefined, { month: "short" })}</small>
          </div>
          <div>
            <div className="t">{t.title}</div>
            <div className="s">
              {STATUS_LABEL[t.status]}
              {isOverdue(t) && (
                <>
                  {" · "}
                  <span className="due overdue">overdue</span>
                </>
              )}
            </div>
          </div>
        </li>
      ))}
      {!upcoming.length && <li className="muted">Nothing due. Nice!</li>}
    </ul>
  );
}
