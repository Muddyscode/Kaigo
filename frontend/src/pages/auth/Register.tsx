import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button, Field, Problem } from "../../components/ui";
import { AuthPage, TextLink, submit } from "./AuthPage";

export function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const register = useMutation({
    mutationFn: async () => {
      const body = { name, email, phone, password };
      const { verification_token } = await api<{ verification_token: string | null }>("/auth/register", "POST", body);
      if (!verification_token) return "check-email" as const;
      // Demo mode has no mailbox to open, so the link is followed here.
      await api("/auth/verify-email", "POST", { token: verification_token });
      await login(email, password);
      navigate("/app/new");
      return "signed-in" as const;
    },
  });

  if (register.data === "check-email") {
    return (
      <AuthPage title="Check your email">
        <p>We sent a link to {email}. Open it to finish, then sign in.</p>
        <p className="mt-5 text-sm">
          <TextLink to="/login">Sign in</TextLink>
        </p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Create your account">
      <form onSubmit={submit(register.mutate)} className="space-y-4">
        <Field label="Name" autoComplete="name" required minLength={2} value={name} onValue={setName} />
        <Field label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
        <Field label="Phone" type="tel" autoComplete="tel" required value={phone} onValue={setPhone} hint="Only the driver on your order sees it." />
        <Field label="Password" type="password" autoComplete="new-password" required minLength={8} value={password} onValue={setPassword} hint="8 or more characters, with a letter, a number and a symbol." />
        <Problem error={register.error} />
        <Button type="submit" busy={register.isPending} className="w-full">
          Register
        </Button>
      </form>
      <p className="mt-5 text-sm text-muted">
        Have an account? <TextLink to="/login">Sign in</TextLink>
      </p>
    </AuthPage>
  );
}
