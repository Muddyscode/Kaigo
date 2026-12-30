import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button, Card, Field, Heading, Problem } from "../../components/ui";
import { submit } from "../auth/AuthPage";

export function Profile() {
  return (
    <>
      <Heading>Profile</Heading>
      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <Details />
        <SignInDetails />
      </div>
    </>
  );
}

function Details() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const save = useMutation({
    mutationFn: () => api("/users/me", "PATCH", { name, phone: phone.trim() || null }),
    onSuccess: refresh,
  });
  return (
    <Card>
      <form onSubmit={submit(save.mutate)} className="space-y-4">
        <h2 className="text-xl">About you</h2>
        <Field label="Name" required minLength={2} value={name} onValue={setName} />
        <Field label="Phone" type="tel" value={phone} onValue={setPhone} hint="Only the driver on your order sees it." />
        <Problem error={save.error} />
        <Button type="submit" busy={save.isPending}>
          {save.isSuccess ? "Saved" : "Save"}
        </Button>
      </form>
    </Card>
  );
}

function SignInDetails() {
  const { user, login, refresh } = useAuth();
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [current, setCurrent] = useState("");
  const newEmail = email.trim().toLowerCase() !== user?.email;

  const save = useMutation({
    mutationFn: async () => {
      await api("/users/me", "PATCH", {
        ...(newEmail && { email: email.trim() }),
        ...(password && { password }),
        current_password: current,
      });
      // A new password ends every login, this one included, so start a fresh one.
      if (password && user) await login(user.email, password);
      else await refresh();
    },
    onSuccess: () => {
      setPassword("");
      setCurrent("");
    },
  });
  return (
    <Card>
      <form onSubmit={submit(save.mutate)} className="space-y-4">
        <h2 className="text-xl">Signing in</h2>
        <Field label="Email" type="email" required value={email} onValue={setEmail} />
        {user?.pending_email && (
          <p className="text-sm text-muted">
            Waiting for you to open the link sent to {user.pending_email}. Until then you sign in with {user.email}.
          </p>
        )}
        <Field label="New password" type="password" autoComplete="new-password" minLength={8} value={password} onValue={setPassword} hint="Leave empty to keep the one you have." />
        <Field label="Current password" type="password" autoComplete="current-password" required value={current} onValue={setCurrent} />
        <Problem error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={!newEmail && !password}>
          Save
        </Button>
      </form>
    </Card>
  );
}
