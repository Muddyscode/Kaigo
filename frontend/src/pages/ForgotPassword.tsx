import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { AuthCard, Field } from "./Login";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = await api<{ message: string }>("/api/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    setMessage(body.message);
  }

  return (
    <AuthCard title="Reset password">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email" value={email} onChange={setEmail} type="email" />
        <button className="w-full rounded-full bg-amber py-3 font-medium text-ink">Send link</button>
      </form>
      {message && <p className="mt-4 text-sm text-cream/70">{message}</p>}
    </AuthCard>
  );
}

export function ResetPassword() {
  const token = new URLSearchParams(location.search).get("token") ?? "";
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const body = await api<{ message: string }>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }),
      });
      setMessage(body.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    }
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="New password" value={password} onChange={setPassword} type="password" />
        {error && <p className="text-sm text-red-300">{error}</p>}
        {message && <p className="text-sm text-green-300">{message}</p>}
        <button className="w-full rounded-full bg-amber py-3 font-medium text-ink">Update password</button>
      </form>
    </AuthCard>
  );
}
