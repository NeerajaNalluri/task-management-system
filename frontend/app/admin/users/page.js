"use client";
// Admin "Users" page: list, add, edit and delete accounts (needs the users:manage scope).
import { useEffect, useRef, useState } from "react";
import AppIcon from "../../../components/AppIcon";
import { useSearch } from "../../../components/AppShell";
import ConfirmDialog from "../../../components/ConfirmDialog";
import FilterButtons from "../../../components/FilterButtons";
import StatCards from "../../../components/StatCards";
import UserDialog from "../../../components/UserDialog";
import { useCurrentUser } from "../../../lib/auth";
import { initials } from "../../../lib/format";
import { api } from "../../../lib/http";
import { toast } from "../../../lib/toast";
import { loadTasks, loadUsers, useWorkspace } from "../../../lib/workspace";

const SCOPE_INFO = {
  "tasks:read": "View tasks",
  "tasks:write": "Create, edit, delete tasks",
  "users:manage": "Manage user accounts",
  "reports:read": "View reports",
};
const ROLE_SCOPES = {
  admin: ["tasks:read", "tasks:write", "users:manage", "reports:read"],
  user: ["tasks:read"],
};
const ROLE_FILTERS = [
  { value: "all", label: "All" },
  { value: "admin", label: "Admins" },
  { value: "user", label: "Users" },
];

const joined = (u) =>
  u.created_at ? new Date(u.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

export default function UsersPage() {
  const me = useCurrentUser();
  const query = useSearch().trim().toLowerCase();
  const { users, usersLoaded } = useWorkspace();
  const [roleFilter, setRoleFilter] = useState("all");
  const userDialog = useRef(null);
  const deleteDialog = useRef(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const isMe = (u) => me && u.id === me.id;
  const admins = users.filter((u) => u.role === "admin").length;
  const stats = [
    { label: "Total users", value: users.length, icon: "users", tone: "accent" },
    { label: "Admins", value: admins, icon: "shield", tone: "progress" },
    { label: "Read-only users", value: users.length - admins, icon: "eye", tone: "todo" },
    { label: "Tasks assigned", value: users.reduce((n, u) => n + u.task_count, 0), icon: "check", tone: "done" },
  ];
  const rows = users
    .filter((u) => roleFilter === "all" || u.role === roleFilter)
    .filter((u) => !query || `${u.username} ${u.email}`.toLowerCase().includes(query));

  // After a change: refresh users, and tasks too (assignee names may have changed)
  async function refresh() {
    await loadUsers();
    loadTasks();
  }

  function confirmDelete(user) {
    const n = user.task_count;
    deleteDialog.current.open({
      text:
        `“${user.username}” will be removed and can no longer sign in.` +
        (n ? ` Their ${n} task${n === 1 ? "" : "s"} will become unassigned.` : ""),
      action: async () => {
        await api("DELETE", `/api/users/${user.id}`);
        toast("User deleted");
        await refresh();
      },
    });
  }

  return (
    <div className="view">
      <section className="hero">
        <div>
          <h1>Users</h1>
          <p>Manage who can sign in and what they&apos;re allowed to do.</p>
        </div>
        <button className="btn btn-primary" onClick={() => userDialog.current.open()}>
          <AppIcon name="user-plus" /> Add user
        </button>
      </section>

      <StatCards cards={stats} />

      <section className="grid">
        <div className="card">
          <div className="card-head">
            <h3>All users</h3>
            <FilterButtons options={ROLE_FILTERS} value={roleFilter} onChange={setRoleFilter} />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th className="hide-sm">Tasks</th>
                  <th className="hide-sm">Joined</th>
                  <th className="actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!rows.length && (
                  <tr>
                    <td colSpan={5} className="empty">
                      {usersLoaded ? "No users match." : "Loading users…"}
                    </td>
                  </tr>
                )}
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="user-cell">
                        <span className="avatar">{initials(u.username)}</span>
                        <div>
                          <div className="task-title">
                            {u.username} {isMe(u) && <span className="you">You</span>}
                          </div>
                          <div className="task-desc">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`role-chip ${u.role}`}>
                        <AppIcon name={u.role === "admin" ? "shield" : "eye"} /> {u.role === "admin" ? "Admin" : "User"}
                      </span>
                    </td>
                    <td className="hide-sm">{u.task_count}</td>
                    <td className="hide-sm">{joined(u)}</td>
                    <td className="actions">
                      <button className="icon-btn" title="Edit" onClick={() => userDialog.current.open(u)}>
                        <AppIcon name="edit" />
                      </button>
                      <button
                        className="icon-btn danger"
                        title={isMe(u) ? "You can't delete your own account" : "Delete"}
                        disabled={isMe(u)}
                        onClick={() => confirmDelete(u)}
                      >
                        <AppIcon name="trash" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="side-col">
          <div className="card">
            <div className="card-head">
              <h3>Roles &amp; permissions</h3>
            </div>
            <div className="card-body">
              <p className="muted small">Each role receives these OAuth scopes in its access token.</p>
              <div className="perm-table">
                <table className="perm-grid">
                  <thead>
                    <tr>
                      <th>Scope</th>
                      <th>Admin</th>
                      <th>User</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(SCOPE_INFO).map(([scope, info]) => (
                      <tr key={scope}>
                        <td>
                          <code>{scope}</code>
                          <div className="task-desc">{info}</div>
                        </td>
                        {["admin", "user"].map((role) => (
                          <td key={role}>
                            {ROLE_SCOPES[role].includes(scope) ? (
                              <span className="yes">
                                <AppIcon name="check" />
                              </span>
                            ) : (
                              <span className="no">—</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <UserDialog ref={userDialog} onSaved={refresh} />
      <ConfirmDialog ref={deleteDialog} title="Delete user?" />
    </div>
  );
}
