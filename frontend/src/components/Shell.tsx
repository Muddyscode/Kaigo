import { Link, NavLink, Outlet } from "react-router-dom";
import type { Role } from "../api/client";
import { homeFor, useAuth } from "../auth/AuthProvider";
import { DemoBar } from "../pages/auth/DemoSignIn";
import { Logo } from "./brand";
import { Icon, type IconName } from "./ui";

const LINKS: Record<Role, [path: string, label: string, icon: IconName][]> = {
  USER: [
    ["/order", "Order now", "bolt"],
    ["/app", "Orders", "list"],
    ["/app/profile", "Profile", "person"],
  ],
  DRIVER: [["/driver", "Jobs", "truck"]],
  ADMIN: [
    ["/admin", "Board", "street"],
    ["/admin/orders", "Orders", "list"],
    ["/admin/users", "People", "people"],
    ["/admin/stock", "Stock", "tank"],
  ],
};

/** The frame around every page of the app. Only ordering can be reached without signing in.
 *  On a phone the links sit under the thumb, and --bar tells pages how much room they take. */
export function Shell() {
  const { user, logout } = useAuth();
  const links = user ? LINKS[user.role] : [];
  const tabs = links.length > 1;
  return (
    <div className={`flex min-h-dvh flex-col ${tabs ? "max-md:[--bar:4.25rem]" : ""}`}>
      <DemoBar />
      <header className="bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-5 py-3">
          <Link to={user ? homeFor(user.role) : "/"} aria-label="Kaigo Energy, home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 text-sm font-medium">
            <nav className={`flex items-center gap-1 ${tabs ? "max-md:hidden" : ""}`}>
              {links.map(([path, label]) => (
                <NavLink key={path} to={path} end className={({ isActive }) => `rounded-full px-3.5 py-1.5 transition-colors ${isActive ? "bg-navy text-white" : "text-muted hover:text-navy"}`}>
                  {label}
                </NavLink>
              ))}
            </nav>
            {user ? (
              <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-navy">
                <Icon name="out" size={17} /> Sign out
              </button>
            ) : (
              <Link to="/login?order" className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-navy">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 animate-rise px-4 pt-6 pb-10 sm:px-5 md:py-10">
        <Outlet />
      </main>
      {tabs && (
        <nav className="sticky bottom-0 z-20 flex h-[--spacing(17)] border-t border-line bg-white/95 backdrop-blur md:hidden">
          {links.map(([path, label, icon]) => (
            <NavLink key={path} to={path} end className="group flex flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-navy">
              <span className="rounded-full px-4 py-1 transition-colors duration-300 group-aria-[current=page]:bg-bulb">
                <Icon name={icon} />
              </span>
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
