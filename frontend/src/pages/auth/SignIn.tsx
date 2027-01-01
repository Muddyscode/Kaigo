import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useConfig } from "../../api/queries";
import { homeFor, useAuth } from "../../auth/AuthProvider";
import { Button, Field, Problem } from "../../components/ui";
import { AuthPage, TextLink, submit } from "./AuthPage";
import { DemoSignIn } from "./DemoSignIn";

export function SignIn() {
  const { login, expired } = useAuth();
  const navigate = useNavigate();
  const ordering = useSearchParams()[0].has("order");
  const demo = useConfig().data?.demo_mode;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (user) => navigate(ordering && user.role === "USER" ? "/order" : homeFor(user.role)),
  });

  return (
    <AuthPage title="Sign in">
      {expired && <p className="mb-5 rounded-xl bg-cobalt/8 px-4 py-3 text-sm">Your login ended. Sign in again to carry on.</p>}
      {demo && (
        <div className="mb-6 border-b border-line pb-6">
          <p className="mb-3 font-medium">Look around with one press</p>
          <DemoSignIn narrow />
        </div>
      )}
      <form onSubmit={submit(signIn.mutate)} className="space-y-4">
        <Field label="Email" type="email" autoComplete="email" required value={email} onValue={setEmail} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onValue={setPassword} />
        <Problem error={signIn.error} />
        <Button type="submit" busy={signIn.isPending} className="w-full">
          Sign in
        </Button>
      </form>
      <div className="mt-5 flex justify-between text-sm">
        <TextLink to="/register">Create an account</TextLink>
        <TextLink to="/forgot">Forgot password</TextLink>
      </div>
    </AuthPage>
  );
}
