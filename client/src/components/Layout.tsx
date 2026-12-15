import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, LayoutDashboard, LogOut, RefreshCw, Swords, Target } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/rivalry", label: "Rivalry", icon: Swords, end: false },
  { to: "/practice", label: "Practice", icon: Target, end: false },
  { to: "/accounts", label: "Accounts", icon: Link2, end: false },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? "bg-raised text-me" : "text-muted hover:bg-raised hover:text-fg"
  }`;

export default function Layout() {
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const sync = useMutation({
    mutationFn: () =>
      api<{ results: { platform: string; ok: boolean; error: string | null }[] }>("/api/accounts/sync", { method: "POST" }),
    onSettled: () => qc.invalidateQueries(),
  });
  const failed = sync.data?.results.filter((r) => !r.ok) ?? [];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="hidden flex-col border-r border-line bg-surface/60 p-4 md:flex">
        <div className="mb-8 flex items-center gap-2 px-2 pt-2">
          <Swords className="text-me" />
          <span className="font-display text-xl font-extrabold">CP Rivalry</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
              <n.icon size={18} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <button className="btn-ghost w-full" onClick={() => sync.mutate()} disabled={sync.isPending}>
            <RefreshCw size={16} className={sync.isPending ? "animate-spin" : ""} />
            {sync.isPending ? "Syncing…" : "Sync my data"}
          </button>
          {failed.map((f) => (
            <p key={f.platform} className="text-xs text-bad">
              {f.platform}: {f.error}
            </p>
          ))}
          <div className="flex items-center justify-between rounded-lg bg-ink px-3 py-2 text-sm">
            <span className="truncate font-semibold">{user?.username}</span>
            <button onClick={logout} aria-label="Sign out" className="text-muted hover:text-fg">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center gap-2 overflow-x-auto border-b border-line bg-surface/60 p-3 md:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
              <n.icon size={16} />
              {n.label}
            </NavLink>
          ))}
          <button className="ml-auto text-muted" onClick={() => sync.mutate()} aria-label="Sync my data">
            <RefreshCw size={18} className={sync.isPending ? "animate-spin" : ""} />
          </button>
          <button className="text-muted" onClick={logout} aria-label="Sign out">
            <LogOut size={18} />
          </button>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
