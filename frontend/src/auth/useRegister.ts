import { useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthProvider";

const EMPTY = { name: "", email: "", phone: "", password: "" };

/** Shared by the register page and the last step of a first order. */
export function useRegister() {
  const { login } = useAuth();
  const [details, setDetails] = useState(EMPTY);

  const set = (field: keyof typeof EMPTY) => (value: string) =>
    setDetails((before) => ({ ...before, [field]: value }));

  /** Resolves to whether the new customer is signed in, or has an email to open first. */
  async function register(): Promise<"signed-in" | "check-email"> {
    const { verification_token } = await api<{ verification_token: string | null }>("/auth/register", "POST", details);
    if (!verification_token) return "check-email";
    // Demo mode has no mailbox to open, so the link is followed here.
    await api("/auth/verify-email", "POST", { token: verification_token });
    await login(details.email, details.password);
    return "signed-in";
  }
  return { details, set, register };
}
