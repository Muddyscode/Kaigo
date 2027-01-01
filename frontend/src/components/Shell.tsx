import { Link, NavLink, Outlet } from "react-router-dom";
import type { Role } from "../api/client";
import { homeFor, useAuth } from "../auth/AuthProvider";
import { DemoBar } from "../pages/auth/DemoSignIn";
import { Logo } from "./brand";

const LINKS: Record<Role, [path: string, label: string][]> = {
  USER: [
    ["/app", "Orders"],
    ["/order", "Order now"],
    ["/app/profile", "Profile"],
  ],
  DRIVER: [["/driver", "Jobs"]],
  ADMIN: [
    ["/admin", "Board"],
    ["/admin/orders", "Orders"],
    ["/admin/users", "People"],
    ["/admin/stock", "Stock"],
  ],
};

/** The frame around every page of the app. Only ordering can be reached without signing in. */
export function Shell() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-dvh">
      <DemoBar />
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3.5">
          <Link to={user ? homeFor(user.role) : "/"} aria-label="Kaigo Energy, home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1 text-sm font-medium">
            {(user ? LINKS[user.role] : []).map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                end
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 transition-colors ${isActive ? "bg-navy text-white" : "text-muted hover:text-navy"}`
                }
              >
                {label}
              </NavLink>
            ))}
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-navy"
              >
                Sign out
              </button>
            ) : (
              <Link to="/login?order" className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-navy">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl animate-rise px-5 py-8 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
