"use client";
// Admin "Reports" page (needs the reports:read scope).
import { useEffect, useState } from "react";
import AppIcon from "../../../components/AppIcon";
import { ChartLegend, ChartTooltip, StackedBar } from "../../../components/Charts";
import StatCards from "../../../components/StatCards";
import { CATEGORY_LABEL, STATUSES, STATUS_LABEL, cap, fmtDate, initials, parseDate, pct, today } from "../../../lib/format";
import { api } from "../../../lib/http";
import { toast } from "../../../lib/toast";

const partsOf = (row) => STATUSES.map((s) => ({ key: s, name: STATUS_LABEL[s], value: row[s] }));
const totalOf = (row) => row.todo + row.in_progress + row.done;
const maxTotal = (rows) => Math.max(1, ...rows.map(totalOf));

async function fetchReport() {
  try {
    return await api("GET", "/api/reports/summary");
  } catch (err) {
    toast(err.message);
    return null;
  }
}

export default function ReportsPage() {
  const [report, setReport] = useState(null);
  const [updatedAt, setUpdatedAt] = useState("");

  function show(data) {
    if (!data) return false;
    setReport(data);
    setUpdatedAt(new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }));
    return true;
  }

  useEffect(() => {
    fetchReport().then(show);
  }, []);

  async function refresh() {
    if (show(await fetchReport())) toast("Report refreshed");
  }

  return (
    <div className="view">
      <section className="hero">
        <div>
          <h1>Reports</h1>
          <p>A live summary of every task{updatedAt && ` · updated ${updatedAt}`}</p>
        </div>
        <button className="btn btn-ghost" onClick={refresh}>
          <AppIcon name="clock" /> Refresh
        </button>
      </section>

      {report && <ReportBody report={report} />}
      <ChartTooltip />
    </div>
  );
}

function ReportBody({ report }) {
  const t = report.totals;
  const stats = [
    { label: "Completion rate", value: `${t.completion_rate}%`, icon: "target", tone: "done" },
    { label: "Overdue", value: t.overdue, icon: "alert", tone: t.overdue ? "danger" : "todo" },
    { label: "Due in 7 days", value: t.due_this_week, icon: "calendar", tone: "progress" },
    { label: "Unassigned", value: t.unassigned, icon: "users", tone: "accent" },
  ];
  const overdue = report.overdue.map((task) => {
    const due = parseDate(task.due_date);
    return { ...task, due, daysLate: Math.round((today() - due) / 86400000) };
  });
  const maxPerson = Math.max(1, ...report.by_assignee.map((p) => p.total));

  return (
    <>
      <StatCards cards={stats} />

      <section className="report-grid">
        <div className="card">
          <div className="card-head"><h3>Status breakdown</h3></div>
          <div className="card-body">
            {t.total ? (
              <>
                <div className="big-number">
                  {t.total}
                  <span>tasks in total</span>
                </div>
                <StackedBar parts={partsOf(t)} scaleTotal={t.total} label="All tasks" />
                <ul className="status-list">
                  {partsOf(t).map((p) => (
                    <li key={p.key}>
                      <span className={`dot ${p.key}`} />
                      {p.name}
                      <b>{p.value}</b>
                      <span className="muted">{pct(p.value, t.total)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="empty">No tasks yet.</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>By priority</h3></div>
          <div className="card-body">
            <ChartLegend />
            <div className="hbars">
              {report.by_priority.map((r) => (
                <div key={r.priority} className="hbar-row">
                  <span className="hbar-label">
                    <span className={`priority ${r.priority}`}>
                      <AppIcon name="flag" /> {cap(r.priority)}
                    </span>
                  </span>
                  <StackedBar parts={partsOf(r)} scaleTotal={maxTotal(report.by_priority)} label={`${cap(r.priority)} priority`} />
                  <span className="hbar-value">{totalOf(r)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card span-2">
          <div className="card-head"><h3>By category</h3></div>
          <div className="card-body">
            <ChartLegend />
            <div className="hbars">
              {report.by_category.map((r) => {
                const name = CATEGORY_LABEL[r.category] || r.category;
                return (
                  <div key={r.category} className="hbar-row wide">
                    <span className="hbar-label"><span className="tag">{name}</span></span>
                    {totalOf(r) ? (
                      <StackedBar parts={partsOf(r)} scaleTotal={maxTotal(report.by_category)} label={name} />
                    ) : (
                      <span className="muted small-note">No tasks</span>
                    )}
                    <span className="hbar-value">{totalOf(r)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card span-2">
          <div className="card-head"><h3>Workload by person</h3></div>
          <div className="table-wrap">
            {!report.by_assignee.length ? (
              <p className="empty">No tasks yet.</p>
            ) : (
              <>
                <div className="card-body" style={{ paddingBottom: 0 }}><ChartLegend /></div>
                <table>
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th className="hide-sm" style={{ width: "38%" }}>Workload</th>
                      <th>To do</th>
                      <th>In progress</th>
                      <th>Done</th>
                      <th>Overdue</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.by_assignee.map((p) => (
                      <tr key={p.username}>
                        <td>
                          {p.username === "Unassigned" ? (
                            <span className="unassigned">Unassigned</span>
                          ) : (
                            <span className="assignee">
                              <span className="avatar">{initials(p.username)}</span>
                              {p.username}
                            </span>
                          )}
                        </td>
                        <td className="hide-sm">
                          <StackedBar parts={partsOf(p)} scaleTotal={maxPerson} label={p.username} />
                        </td>
                        <td>{p.todo}</td>
                        <td>{p.in_progress}</td>
                        <td>{p.done}</td>
                        <td>{p.overdue ? <span className="due overdue">{p.overdue}</span> : "0"}</td>
                        <td><b>{p.total}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>

        <div className="card span-2">
          <div className="card-head"><h3>Overdue tasks</h3></div>
          {!overdue.length ? (
            <div className="empty-state">
              <AppIcon name="check" />
              <p>
                <b>Nothing overdue.</b>
                <br />
                Every open task is on schedule.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th className="hide-sm">Assignee</th>
                    <th>Status</th>
                    <th>Due</th>
                    <th>Late by</th>
                  </tr>
                </thead>
                <tbody>
                  {overdue.map((task) => (
                    <tr key={task.id}>
                      <td><div className="task-title">{task.title}</div></td>
                      <td className="hide-sm">{task.assignee || <span className="unassigned">Unassigned</span>}</td>
                      <td><span className={`chip ${task.status}`}>{STATUS_LABEL[task.status]}</span></td>
                      <td><span className="due overdue">{fmtDate(task.due)}</span></td>
                      <td>
                        {task.daysLate} day{task.daysLate === 1 ? "" : "s"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
