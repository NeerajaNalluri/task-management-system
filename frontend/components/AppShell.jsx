"use client";
// Page frame shared by the admin and user homes: sidebar, top bar with search, content area.
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logout, useCurrentUser } from "../lib/auth";
import { initials } from "../lib/format";
import { resetWorkspace } from "../lib/workspace";
import AppIcon from "./AppIcon";

// Pages read the search box text with useSearch()
const SearchContext = createContext("");
export const useSearch = () => useContext(SearchContext);

export default function AppShell({ role, profileRole, searchPlaceholder = "", nav, pill, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // New page: clear the search box
  useEffect(() => setQuery(""), [pathname]);

  async function signOut() {
    await logout();
    resetWorkspace();
    router.push("/login");
  }

  return (
    <div className={`app role-${role}`}>
      {/* Close the mobile menu after picking a link */}
      <aside
        className={`sidebar${menuOpen ? " open" : ""}`}
        onClick={(e) => e.target.closest(".nav-item") && setMenuOpen(false)}
      >
        <div className="sidebar-brand">
          <span className="logo">TM</span> Task Manager
        </div>

        {nav}

        <div className="sidebar-footer">
          <div className="profile">
            <div className="avatar">{initials(user?.username)}</div>
            <div>
              <div className="profile-name">{user?.username || "…"}</div>
              <div className="profile-role">{profileRole}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={signOut}>
            <AppIcon name="logout" /> Logout
          </button>
        </div>
      </aside>
      <div className={`backdrop${menuOpen ? " show" : ""}`} onClick={() => setMenuOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <AppIcon name="menu" />
          </button>
          <label className="search" style={{ visibility: searchPlaceholder ? "visible" : "hidden" }}>
            <AppIcon name="search" />
            <input type="search" placeholder={searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="topbar-right">{pill}</div>
        </header>

        <main className="content">
          <SearchContext.Provider value={query}>{children}</SearchContext.Provider>
        </main>
      </div>
    </div>
  );
}

// Tracks the #section part of the address, so the sidebar can highlight "All tasks" etc.
export function useHashSection() {
  const pathname = usePathname();
  const [section, setSection] = useState("");
  useEffect(() => {
    const read = () => setSection(window.location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [pathname]);
  return [section, setSection];
}
