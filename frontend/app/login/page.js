"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, isSignedIn, login } from "../../lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [portal, setPortal] = useState("admin"); // which tab: "admin" or "user"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Already signed in? Go straight to the right home page.
  useEffect(() => {
    if (isSignedIn()) router.replace(`/${getCurrentUser().role}`);
  }, [router]);

  function pickPortal(p) {
    setPortal(p);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password) return setError("Please enter your username and password.");

    setBusy(true);
    try {
      const user = await login(username.trim(), password, portal);
      router.push(`/${user.role}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <h1 className="brand">Task Manager</h1>
        <p className="subtitle">Sign in to continue</p>

        <div className="tabs" role="tablist">
          <button className={`tab${portal === "admin" ? " active" : ""}`} role="tab" onClick={() => pickPortal("admin")}>
            Admin login
          </button>
          <button className={`tab${portal === "user" ? " active" : ""}`} role="tab" onClick={() => pickPortal("user")}>
            User login
          </button>
        </div>

        <form noValidate onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input id="username" type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && <p className="error">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            Sign in as {portal === "admin" ? "Admin" : "User"}
          </button>
        </form>
      </main>
    </div>
  );
}
