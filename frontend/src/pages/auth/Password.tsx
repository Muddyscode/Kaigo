import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import { Button, Field, Problem } from "../../components/ui";
import { AuthPage, TextLink, submit } from "./AuthPage";

type Answer = { message: string };

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const send = useMutation({ mutationFn: () => api<Answer>("/auth/forgot-password", "POST", { email }) });
  return (
    <AuthPage title="Forgot your password?">
      {send.data ? (
        <p>{send.data.message}</p>
      ) : (
        <form onSubmit={submit(send.mutate)} className="space-y-4">
          <Field label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
          <Problem error={send.error} />
          <Button type="submit" busy={send.isPending} className="w-full">
            Send me a link
          </Button>
        </form>
      )}
      <p className="mt-5 text-sm">
        <TextLink to="/login">Back to sign in</TextLink>
      </p>
    </AuthPage>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const reset = useMutation({
    mutationFn: () =>
      api<Answer>("/auth/reset-password", "POST", { token: params.get("token") ?? "", new_password: password }),
  });
  return (
    <AuthPage title="Choose a new password">
      {reset.data ? (
        <p>{reset.data.message}</p>
      ) : (
        <form onSubmit={submit(reset.mutate)} className="space-y-4">
          <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={password} onValue={setPassword} hint="8 or more characters, with a letter, a number and a symbol. This signs you out everywhere." />
          <Problem error={reset.error} />
          <Button type="submit" busy={reset.isPending} className="w-full">
            Save password
          </Button>
        </form>
      )}
      <p className="mt-5 text-sm">
        <TextLink to="/login">Sign in</TextLink>
      </p>
    </AuthPage>
  );
}
