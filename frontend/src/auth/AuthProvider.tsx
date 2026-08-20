import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, type Role, type User } from "../api/client";

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const t = localStorage.getItem("kaigo_token");
    if (!t) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api<User>("/api/v1/auth/me");
      setUser(me);
    } catch {
      localStorage.removeItem("kaigo_token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      async login(email, password) {
        const body = await api<{ access_token: string; role: Role; user_id: number }>(
          "/api/v1/auth/login",
          { method: "POST", body: JSON.stringify({ email, password }) },
        );
        localStorage.setItem("kaigo_token", body.access_token);
        const me = await api<User>("/api/v1/auth/me");
        setUser(me);
        return me;
      },
      logout() {
        localStorage.removeItem("kaigo_token");
        setUser(null);
      },
      refresh,
    }),
    [user, loading],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth outside provider");
  return ctx;
}

export function homeFor(role: Role): string {
  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  return "/app";
}
