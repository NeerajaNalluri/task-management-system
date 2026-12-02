"use client";
// Admin dashboard: stats, the task table with edit/delete, and overall progress.
import { useState } from "react";
import AppIcon from "../../components/AppIcon";
import { useSearch } from "../../components/AppShell";
import { useTaskActions } from "../../components/AdminShell";
import FilterButtons from "../../components/FilterButtons";
import ProgressRing from "../../components/ProgressRing";
import StatCards from "../../components/StatCards";
import TaskTable from "../../components/TaskTable";
import { useCurrentUser } from "../../lib/auth";
import { STATUS_FILTERS, filterTasks, greeting, taskStatCards } from "../../lib/format";
import { useWorkspace } from "../../lib/workspace";

export default function AdminDashboard() {
  const user = useCurrentUser();
  const query = useSearch();
  const { tasks, tasksLoaded } = useWorkspace();
  const { newTask, editTask, deleteTask } = useTaskActions();
  const [filter, setFilter] = useState("all");

  return (
    <div className="view">
      <section className="hero">
        <div>
          <h1>{greeting(user)}</h1>
          <p>Here&apos;s what&apos;s happening across your team today.</p>
        </div>
        <button className="btn btn-primary" onClick={newTask}>
          <AppIcon name="plus" /> New task
        </button>
      </section>

      <StatCards cards={taskStatCards(tasks)} />

      <section className="grid">
        <div id="tasks" className="card">
          <div className="card-head">
            <h3>All tasks</h3>
            <FilterButtons options={STATUS_FILTERS} value={filter} onChange={setFilter} />
          </div>
          <TaskTable
            tasks={filterTasks(tasks, filter, query)}
            total={tasks.length}
            loading={!tasksLoaded}
            onEdit={editTask}
            onDelete={deleteTask}
          />
        </div>

        <div className="side-col">
          <div className="card">
            <div className="card-head">
              <h3>Overall progress</h3>
            </div>
            <div className="card-body">
              <ProgressRing tasks={tasks} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
