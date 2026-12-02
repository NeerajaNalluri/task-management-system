import { isOverdue } from "../lib/format";

export default function ProgressRing({ tasks }) {
  const count = (s) => tasks.filter((t) => t.status === s).length;
  const done = count("done");
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <div className="ring-wrap">
      <div className="ring" style={{ "--pct": percent }}>
        <span>{percent}%</span>
      </div>
      <ul className="legend">
        <li><span className="dot" style={{ background: "var(--done)" }} />Completed <b>{done}</b></li>
        <li><span className="dot" style={{ background: "var(--progress)" }} />In progress <b>{count("in_progress")}</b></li>
        <li><span className="dot" style={{ background: "var(--todo)" }} />To do <b>{count("todo")}</b></li>
        <li><span className="dot" style={{ background: "var(--danger)" }} />Overdue <b>{tasks.filter(isOverdue).length}</b></li>
      </ul>
    </div>
  );
}
