"use client";
// Read-only home for regular users.
import { useEffect, useState } from "react";
import Link from "next/link";
import AppIcon from "../../components/AppIcon";
import AppShell, { useHashSection, useSearch } from "../../components/AppShell";
import DeadlineList from "../../components/DeadlineList";
import FilterButtons from "../../components/FilterButtons";
import RequireRole from "../../components/RequireRole";
import StatCards from "../../components/StatCards";
import TaskTable from "../../components/TaskTable";
import { useCurrentUser } from "../../lib/auth";
import { STATUS_FILTERS, filterTasks, greeting, taskStatCards } from "../../lib/format";
import { loadTasks, useWorkspace } from "../../lib/workspace";

export default function UserPage() {
  return (
    <RequireRole role="user">
      <UserShell />
    </RequireRole>
  );
}

function UserShell() {
  const { tasks } = useWorkspace();
  const [section, setSection] = useHashSection();

  useEffect(() => {
    loadTasks();
  }, []);

  const link = (hash) => `nav-item${section === hash ? " active" : ""}`;
  const nav = (
    <>
      <div className="nav-label">Menu</div>
      <Link className={link("")} href="/user" onClick={() => setSection("")}>
        <AppIcon name="home" /> Home
      </Link>
      <Link className={link("#tasks")} href="/user#tasks" onClick={() => setSection("#tasks")}>
        <AppIcon name="list" /> Tasks <span className="count">{tasks.length}</span>
      </Link>
      <Link className={link("#deadlines-card")} href="/user#deadlines-card" onClick={() => setSection("#deadlines-card")}>
        <AppIcon name="calendar" /> Deadlines
      </Link>
    </>
  );
  const pill = (
    <span className="role-pill">
      <AppIcon name="eye" /> Read only
    </span>
  );

  return (
    <AppShell role="user" profileRole="Team member" searchPlaceholder="Search tasks…" nav={nav} pill={pill}>
      <UserContent />
    </AppShell>
  );
}

function UserContent() {
  const user = useCurrentUser();
  const query = useSearch();
  const { tasks, tasksLoaded } = useWorkspace();
  const [filter, setFilter] = useState("all");

  return (
    <>
      <section className="hero">
        <div>
          <h1>{greeting(user)}</h1>
          <p>Here&apos;s an overview of the team&apos;s tasks.</p>
        </div>
        <div className="notice">
          <AppIcon name="lock" /> You have view-only access. Contact an admin to change a task.
        </div>
      </section>

      <StatCards cards={taskStatCards(tasks)} />

      <section className="grid">
        <div id="tasks" className="card">
          <div className="card-head">
            <h3>Tasks</h3>
            <FilterButtons options={STATUS_FILTERS} value={filter} onChange={setFilter} />
          </div>
          <TaskTable tasks={filterTasks(tasks, filter, query)} total={tasks.length} loading={!tasksLoaded} />
        </div>

        <div className="side-col">
          <div id="deadlines-card" className="card">
            <div className="card-head">
              <h3>Upcoming deadlines</h3>
            </div>
            <div className="card-body">
              <DeadlineList tasks={tasks} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
