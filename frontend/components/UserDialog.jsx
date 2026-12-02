"use client";
// Add / edit a user account (admin). Parent calls ref.current.open() or ref.current.open(user).
import { useImperativeHandle, useRef, useState } from "react";
import { getCurrentUser } from "../lib/auth";
import { api } from "../lib/http";
import { toast } from "../lib/toast";
import AppIcon from "./AppIcon";

const EMPTY = { username: "", email: "", role: "user", password: "" };

export default function UserDialog({ ref, onSaved }) {
  const dialog = useRef(null);
  const usernameInput = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [roleLocked, setRoleLocked] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  useImperativeHandle(ref, () => ({
    open(user = null) {
      setEditingId(user ? user.id : null);
      setError("");
      setForm(user ? { username: user.username, email: user.email, role: user.role, password: "" } : EMPTY);
      // Admins can't demote themselves (the server blocks it too)
      setRoleLocked(Boolean(user && user.id === getCurrentUser()?.id));
      dialog.current.showModal();
      setTimeout(() => usernameInput.current.focus());
    },
  }));

  async function save(e) {
    e.preventDefault();
    const payload = { username: form.username.trim(), email: form.email.trim() };
    if (!roleLocked) payload.role = form.role;
    if (form.password) payload.password = form.password;

    if (!payload.username || !payload.email) return setError("Username and email are required.");
    if (!editingId && !payload.password) return setError("Please set a password.");
    if (payload.password && payload.password.length < 8) return setError("Password must be at least 8 characters.");

    setBusy(true);
    try {
      if (editingId) {
        await api("PUT", `/api/users/${editingId}`, payload);
        toast("User updated");
      } else {
        await api("POST", "/api/users", payload);
        toast("User added");
      }
      dialog.current.close();
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="modal">
      <form noValidate onSubmit={save}>
        <div className="modal-head">
          <h3>{editingId ? "Edit user" : "Add user"}</h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => dialog.current.close()}>
            <AppIcon name="x" />
          </button>
        </div>
        <div className="modal-body">
          <label htmlFor="u-username">Username</label>
          <input id="u-username" ref={usernameInput} maxLength={80} autoComplete="off" placeholder="e.g. priya.k" {...field("username")} />

          <label htmlFor="u-email">Email</label>
          <input id="u-email" type="email" maxLength={120} autoComplete="off" placeholder="name@company.com" {...field("email")} />

          <div className="form-row">
            <div>
              <label htmlFor="u-role">Role</label>
              <select id="u-role" disabled={roleLocked} {...field("role")}>
                <option value="user">User (read only)</option>
                <option value="admin">Admin (full access)</option>
              </select>
            </div>
            <div>
              <label htmlFor="u-password">{editingId ? "New password" : "Password"}</label>
              <input id="u-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" {...field("password")} />
            </div>
          </div>
          {editingId && <p className="hint">Leave the password empty to keep the current one.</p>}

          {error && <p className="error">{error}</p>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {editingId ? "Save changes" : "Add user"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
