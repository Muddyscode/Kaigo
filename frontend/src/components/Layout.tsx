import { Link, NavLink, Outlet } from "react-router-dom";
import { homeFor, useAuth } from "../auth/AuthProvider";

export function Shell() {
  const { user, logout } = useAuth();
  const links =
    user?.role === "ADMIN"
      ? [
          ["/admin", "Overview"],
          ["/admin/orders", "Orders"],
          ["/admin/users", "People"],
          ["/admin/stock", "Stock"],
        ]
      : user?.role === "DRIVER"
        ? [
            ["/driver", "Jobs"],
          ]
        : [
            ["/app", "Orders"],
            ["/app/new", "New order"],
            ["/app/profile", "Profile"],
          ];

  return (
    <div className="min-h-screen bg-ink">
      <header className="border-b border-line px-5 py-4 flex items-center justify-between gap-4">
        <Link to={user ? homeFor(user.role) : "/"} className="font-display text-2xl tracking-tight">
          KAIGO
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/admin" || to === "/app" || to === "/driver"}
              className={({ isActive }) => (isActive ? "text-amber" : "text-cream/70 hover:text-cream")}
            >
              {label}
            </NavLink>
          ))}
          {user && (
            <button type="button" onClick={logout} className="text-cream/50 hover:text-cream">
              Sign out
            </button>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">
        <Outlet />
      </main>
    </div>
  );
}
