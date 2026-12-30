import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import { Button, Problem } from "../../components/ui";
import { AuthPage, TextLink } from "./AuthPage";

/** A press, not automatic: mail scanners open links, and would use the link up. */
export function VerifyEmail() {
  const [params] = useSearchParams();
  const confirm = useMutation({
    mutationFn: () => api("/auth/verify-email", "POST", { token: params.get("token") ?? "" }),
  });
  return (
    <AuthPage title="Confirm your email">
      {confirm.isSuccess ? (
        <p>
          Your email is confirmed. <TextLink to="/login">Sign in</TextLink>
        </p>
      ) : (
        <div className="space-y-4">
          <Problem error={confirm.error} />
          <Button busy={confirm.isPending} onClick={() => confirm.mutate()} className="w-full">
            Confirm my email
          </Button>
        </div>
      )}
    </AuthPage>
  );
}
