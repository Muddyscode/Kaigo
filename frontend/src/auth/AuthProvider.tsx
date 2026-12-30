import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, api, session, type Role, type User } from "../api/client";

type Auth = {
  user: User | null;
  loading: boolean;
  /** True after the server ended a login, so the sign-in page can say why it is showing. */
  expired: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
};

/** The unfinished order, kept while its owner signs in or opens an email. */
export const DRAFT = "kaigo_draft";

const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  const logout = useCallback(() => {
    session.clear();
    localStorage.removeItem(DRAFT); // it holds an address
    setUser(null);
    setExpired(false);
    queries.clear(); // the next person on this phone must not see these orders
  }, [queries]);

  const refresh = useCallback(async () => {
    setUser(await api<User>("/users/me"));
  }, []);

  useEffect(() => {
    session.onExpired = () => {
      logout();
      setExpired(true);
    };
    if (!session.token()) {
      setLoading(false);
      return;
    }
    refresh()
      // Being offline is no reason to sign someone out; a 401 already has.
      .catch((error) => error instanceof ApiError && error.status === 0 && console.warn(error.message))
      .finally(() => setLoading(false));
  }, [logout, refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { access_token } = await api<{ access_token: string }>("/auth/login", "POST", {
        email,
        password,
      });
      queries.clear();
      session.save(access_token);
      const me = await api<User>("/users/me");
      setExpired(false);
      setUser(me);
      return me;
    },
    [queries],
  );

  const value = useMemo(
    () => ({ user, loading, expired, login, logout, refresh }),
    [user, loading, expired, login, logout, refresh],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error("useAuth needs AuthProvider above it");
  return auth;
}

export function homeFor(role: Role): string {
  return { ADMIN: "/admin", DRIVER: "/driver", USER: "/app" }[role];
}
