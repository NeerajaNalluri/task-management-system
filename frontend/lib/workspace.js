// Tasks and users shared between pages (sidebar counts, dashboard, users page).
import { api } from "./http";
import { parseDate } from "./format";
import { createStore, useStore } from "./store";
import { toast } from "./toast";

const workspace = createStore({ tasks: [], tasksLoaded: false, users: [], usersLoaded: false });
export const useWorkspace = () => useStore(workspace);

export async function loadTasks() {
  try {
    const data = await api("GET", "/api/tasks");
    workspace.set({ tasks: data.map((t) => ({ ...t, due: parseDate(t.due_date) })) });
  } catch (err) {
    toast(err.message);
  } finally {
    workspace.set({ tasksLoaded: true });
  }
}

// quiet: don't show an error toast (used for the "Assign to" dropdown)
export async function loadUsers({ quiet = false } = {}) {
  try {
    workspace.set({ users: await api("GET", "/api/users"), usersLoaded: true });
  } catch (err) {
    if (!quiet) toast(err.message);
  }
}

export function resetWorkspace() {
  workspace.set(workspace.initial);
}
