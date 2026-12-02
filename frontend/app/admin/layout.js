"use client";
// Wraps every /admin page: only admins get in, and they all share the sidebar and dialogs.
import AdminShell from "../../components/AdminShell";
import RequireRole from "../../components/RequireRole";

export default function AdminLayout({ children }) {
  return (
    <RequireRole role="admin">
      <AdminShell>{children}</AdminShell>
    </RequireRole>
  );
}
