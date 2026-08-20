import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { AuthCard } from "./Login";

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [message, setMessage] = useState("Verifying…");

  useEffect(() => {
    if (!token) {
      setMessage("Missing token.");
      return;
    }
    api<{ message: string }>(`/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then((body) => setMessage(body.message))
      .catch((err: Error) => setMessage(err.message));
  }, [token]);

  return (
    <AuthCard title="Email verification">
      <p className="text-cream/80">{message}</p>
      <Link to="/login" className="mt-6 inline-block text-amber">
        Sign in
      </Link>
    </AuthCard>
  );
}
