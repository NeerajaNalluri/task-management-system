"use client";
// Admin frame: sidebar links + the task dialogs. Each admin page shows inside it.
import { createContext, useContext, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "../lib/http";
import { toast } from "../lib/toast";
import { loadTasks, loadUsers, useWorkspace } from "../lib/workspace";
import AppIcon from "./AppIcon";
import AppShell, { useHashSection } from "./AppShell";
import ConfirmDialog from "./ConfirmDialog";
import TaskDialog from "./TaskDialog";

// Pages use these to open the shared dialogs: const { newTask, editTask, deleteTask } = useTaskActions()
const TaskActions = createContext(null);
export const useTaskActions = () => useContext(TaskActions);

const SEARCH_HINT = { "/admin": "Search tasks…", "/admin/users": "Search users…", "/admin/reports": "" };

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { tasks, users } = useWorkspace();
  const [section, setSection] = useHashSection();
  const taskDialog = useRef(null);
  const deleteDialog = useRef(null);

  useEffect(() => {
    loadTasks();
    loadUsers({ quiet: true }); // for the "Assign to" list and the sidebar count
  }, []);

  // Which sidebar link is highlighted
  const active =
    pathname === "/admin/users" ? "users" : pathname === "/admin/reports" ? "reports" : section === "#tasks" ? "tasks" : "dashboard";

  function newTask() {
    if (pathname !== "/admin") router.push("/admin");
    taskDialog.current.open();
  }

  const actions = {
    newTask,
    editTask: (task) => taskDialog.current.open(task),
    deleteTask: (task) =>
      deleteDialog.current.open({
        text: `“${task.title}” will be permanently deleted.`,
        action: async () => {
          await api("DELETE", `/api/tasks/${task.id}`);
          toast("Task deleted");
          await loadTasks();
        },
      }),
  };

  const link = (key) => `nav-item${active === key ? " active" : ""}`;

  const nav = (
    <>
      <div className="nav-label">Workspace</div>
      <Link className={link("dashboard")} href="/admin" onClick={() => setSection("")}>
        <AppIcon name="home" /> Dashboard
      </Link>
      <Link className={link("tasks")} href="/admin#tasks" onClick={() => setSection("#tasks")}>
        <AppIcon name="list" /> All tasks <span className="count">{tasks.length}</span>
      </Link>
      <a
        className="nav-item"
        href="#"
        onClick={(e) => {
          e.preventDefault();
          newTask();
        }}
      >
        <AppIcon name="plus-circle" /> Create task
      </a>

      <div className="nav-label">Administration</div>
      <Link className={link("users")} href="/admin/users">
        <AppIcon name="users" /> Users <span className="count">{users.length}</span>
      </Link>
      <Link className={link("reports")} href="/admin/reports">
        <AppIcon name="chart" /> Reports
      </Link>
    </>
  );

  const pill = (
    <span className="role-pill">
      <AppIcon name="shield" /> Admin
    </span>
  );

  return (
    <TaskActions.Provider value={actions}>
      <AppShell role="admin" profileRole="Administrator" searchPlaceholder={SEARCH_HINT[pathname] ?? ""} nav={nav} pill={pill}>
        {children}
        <TaskDialog ref={taskDialog} />
        <ConfirmDialog ref={deleteDialog} title="Delete task?" />
      </AppShell>
    </TaskActions.Provider>
  );
}
