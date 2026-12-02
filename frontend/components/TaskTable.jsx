import { CATEGORY_LABEL, STATUS_LABEL, cap, fmtDate, initials, isOverdue } from "../lib/format";
import AppIcon from "./AppIcon";

// tasks: rows to show (already filtered); total: tasks before filtering.
// onEdit / onDelete given = admin table with action buttons.
export default function TaskTable({ tasks, total = 0, loading = false, onEdit, onDelete }) {
  const editable = Boolean(onEdit);
  const emptyMessage = loading
    ? "Loading tasks…"
    : total
      ? "No tasks match."
      : editable
        ? "No tasks yet. Click “New task” to add one."
        : "No tasks yet.";

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Task</th>
            <th className="hide-sm">Assignee</th>
            <th>Status</th>
            <th className="hide-sm">Priority</th>
            <th className="hide-sm">Due</th>
            {editable && <th className="actions">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {loading || !tasks.length ? (
            <tr>
              <td colSpan={editable ? 6 : 5} className="empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            tasks.map((t) => (
              <tr key={t.id}>
                <td>
                  <div className="task-title">
                    {t.title} <span className={`tag cat-${t.category}`}>{CATEGORY_LABEL[t.category] || t.category}</span>
                  </div>
                  {t.description && <div className="task-desc">{t.description}</div>}
                </td>
                <td className="hide-sm">
                  {t.assignee ? (
                    <span className="assignee">
                      <span className="avatar">{initials(t.assignee)}</span>
                      {t.assignee}
                    </span>
                  ) : (
                    <span className="unassigned">Unassigned</span>
                  )}
                </td>
                <td>
                  <span className={`chip ${t.status}`}>{STATUS_LABEL[t.status]}</span>
                </td>
                <td className="hide-sm">
                  <span className={`priority ${t.priority}`}>
                    <AppIcon name="flag" /> {cap(t.priority)}
                  </span>
                </td>
                <td className="hide-sm">
                  <span className={`due${isOverdue(t) ? " overdue" : ""}`}>
                    {t.due ? fmtDate(t.due) : "—"}
                    {isOverdue(t) ? " · overdue" : ""}
                  </span>
                </td>
                {editable && (
                  <td className="actions">
                    <button className="icon-btn" title="Edit" onClick={() => onEdit(t)}>
                      <AppIcon name="edit" />
                    </button>
                    <button className="icon-btn danger" title="Delete" onClick={() => onDelete(t)}>
                      <AppIcon name="trash" />
                    </button>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
