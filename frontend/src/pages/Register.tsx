import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { AuthCard, Field } from "./Login";

export function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const created = await api<{ verification_token?: string }>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      if (created.verification_token) {
        await api(`/api/v1/auth/verify-email?token=${encodeURIComponent(created.verification_token)}`);
        setOk("Account created and verified (demo). You can sign in.");
      } else {
        setOk("Account created. Use the email link (or API logs) to verify, then sign in.");
      }
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register");
    }
  }

  return (
    <AuthCard title="Create account">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Email" value={email} onChange={setEmail} type="email" />
        <Field label="Password" value={password} onChange={setPassword} type="password" />
        <p className="text-xs text-cream/50">8+ characters, letters, numbers, special character.</p>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {ok && <p className="text-sm text-green-300">{ok}</p>}
        <button className="w-full rounded-full bg-amber py-3 font-medium text-ink">Register</button>
      </form>
      <p className="mt-4 text-sm text-cream/60">
        Already have an account? <Link to="/login" className="text-amber">Sign in</Link>
      </p>
    </AuthCard>
  );
}
