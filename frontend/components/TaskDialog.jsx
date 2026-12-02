"use client";
// Create / edit a task (admin). Parent calls ref.current.open() or ref.current.open(task).
import { useImperativeHandle, useRef, useState } from "react";
import { api } from "../lib/http";
import { CATEGORY_LABEL } from "../lib/format";
import { toast } from "../lib/toast";
import { loadTasks, useWorkspace } from "../lib/workspace";
import AppIcon from "./AppIcon";

const EMPTY = { title: "", description: "", status: "todo", priority: "medium", category: "general", due_date: "", assigned_to: "" };

export default function TaskDialog({ ref }) {
  const { users } = useWorkspace();
  const dialog = useRef(null);
  const titleInput = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  useImperativeHandle(ref, () => ({
    open(task = null) {
      setEditingId(task ? task.id : null);
      setError("");
      setForm(
        task
          ? {
              title: task.title,
              description: task.description || "",
              status: task.status,
              priority: task.priority,
              category: task.category || "general",
              due_date: task.due_date || "",
              assigned_to: task.assigned_to ?? "",
            }
          : EMPTY
      );
      dialog.current.showModal();
      setTimeout(() => titleInput.current.focus());
    },
  }));

  async function save(e) {
    e.preventDefault();
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      category: form.category,
      due_date: form.due_date || null,
      assigned_to: form.assigned_to === "" ? null : Number(form.assigned_to),
    };
    if (!payload.title) {
      setError("Please enter a title.");
      titleInput.current.focus();
      return;
    }

    setBusy(true);
    try {
      if (editingId) {
        await api("PUT", `/api/tasks/${editingId}`, payload);
        toast("Task updated");
      } else {
        await api("POST", "/api/tasks", payload);
        toast("Task created");
      }
      dialog.current.close();
      await loadTasks();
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
          <h3>{editingId ? "Edit task" : "New task"}</h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => dialog.current.close()}>
            <AppIcon name="x" />
          </button>
        </div>
        <div className="modal-body">
          <label htmlFor="f-title">Title</label>
          <input id="f-title" ref={titleInput} maxLength={200} placeholder="What needs to be done?" {...field("title")} />

          <label htmlFor="f-description">Description</label>
          <textarea id="f-description" rows={3} placeholder="Add some details (optional)" {...field("description")} />

          <div className="form-row">
            <div>
              <label htmlFor="f-status">Status</label>
              <select id="f-status" {...field("status")}>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label htmlFor="f-priority">Priority</label>
              <select id="f-priority" {...field("priority")}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <label htmlFor="f-category">Category</label>
          <select id="f-category" {...field("category")}>
            {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <div className="form-row">
            <div>
              <label htmlFor="f-due">Due date</label>
              <input id="f-due" type="date" {...field("due_date")} />
            </div>
            <div>
              <label htmlFor="f-assignee">Assign to</label>
              <select id="f-assignee" {...field("assigned_to")}>
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="error">{error}</p>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {editingId ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
