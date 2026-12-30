import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useRegister } from "../../auth/useRegister";
import { Button, Problem } from "../../components/ui";
import { AuthPage, TextLink, submit } from "./AuthPage";
import { RegisterFields } from "./RegisterFields";

export function Register() {
  const navigate = useNavigate();
  const { details, set, register } = useRegister();
  const signUp = useMutation({
    mutationFn: register,
    onSuccess: (next) => next === "signed-in" && navigate("/order"),
  });

  if (signUp.data === "check-email") {
    return (
      <AuthPage title="Check your email">
        <p>We sent a link to {details.email}. Open it to finish, then sign in.</p>
        <p className="mt-5 text-sm">
          <TextLink to="/login">Sign in</TextLink>
        </p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Create your account">
      <form onSubmit={submit(signUp.mutate)} className="space-y-4">
        <RegisterFields details={details} set={set} />
        <Problem error={signUp.error} />
        <Button type="submit" busy={signUp.isPending} className="w-full">
          Register
        </Button>
      </form>
      <p className="mt-5 text-sm text-muted">
        Have an account? <TextLink to="/login">Sign in</TextLink>
      </p>
    </AuthPage>
  );
}
