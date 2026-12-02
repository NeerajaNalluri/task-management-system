export const STATUSES = ["todo", "in_progress", "done"];
export const STATUS_LABEL = { todo: "To do", in_progress: "In progress", done: "Done" };
export const CATEGORY_LABEL = {
  general: "General",
  development: "Development",
  design: "Design",
  testing: "Testing",
  documentation: "Documentation",
};
export const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
// "2026-11-08" -> local Date (avoids the timezone shift of new Date("2026-11-08"))
export const parseDate = (iso) => { if (!iso) return null; const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
export const fmtDate = (d) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
export const initials = (name) => String(name || "?").slice(0, 2);
export const isOverdue = (t) => t.status !== "done" && t.due && t.due < today();
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
export const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

export function greeting(user) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  return user ? `Good ${part}, ${user.username}` : "Welcome back";
}

// Status filter + search text from the top bar
export function filterTasks(tasks, status, query) {
  const q = (query || "").trim().toLowerCase();
  return tasks
    .filter((t) => status === "all" || t.status === status)
    .filter(
      (t) =>
        !q ||
        `${t.title} ${t.description || ""} ${t.assignee || ""} ${CATEGORY_LABEL[t.category] || ""}`.toLowerCase().includes(q)
    );
}

export function taskStatCards(tasks) {
  const count = (s) => tasks.filter((t) => t.status === s).length;
  return [
    { label: "Total tasks", value: tasks.length, icon: "layers", tone: "accent" },
    { label: "To do", value: count("todo"), icon: "circle", tone: "todo" },
    { label: "In progress", value: count("in_progress"), icon: "clock", tone: "progress" },
    { label: "Completed", value: count("done"), icon: "check", tone: "done" },
  ];
}
