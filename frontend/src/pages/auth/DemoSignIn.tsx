import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useConfig } from "../../api/queries";
import { homeFor, useAuth } from "../../auth/AuthProvider";
import { Icon, Problem } from "../../components/ui";

export const DEMO_CUSTOMER = "user@example.com";
const PEOPLE = [
  { email: DEMO_CUSTOMER, name: "Customer", does: "Order, pay and track" },
  { email: "admin@example.com", name: "Admin", does: "Assign drivers, set stock" },
  { email: "driver@example.com", name: "Driver", does: "Start and deliver jobs" },
];
/** Only in the bar: the one who is sent when the first driver can't deliver. */
const SECOND_DRIVER = { email: "driver2@example.com", name: "Driver 2" };

function useDemoSignIn() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const password = useConfig().data?.demo_password;
  const signIn = useMutation({
    mutationFn: (email: string) => login(email, password ?? ""),
    onSuccess: (user) => navigate(homeFor(user.role)),
  });
  return { available: Boolean(password), signIn };
}

/** One press per demo account. The API only hands out the password in demo mode. */
export function DemoSignIn({ onDark = false, narrow = false }: { onDark?: boolean; narrow?: boolean }) {
  const { available, signIn } = useDemoSignIn();
  if (!available) return null;

  const look = onDark
    ? "border-white/25 bg-white/5 hover:border-neon hover:bg-white/10"
    : "border-line bg-white hover:border-cobalt";
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {PEOPLE.map(({ email, name, does }) => (
          <button
            key={email}
            type="button"
            disabled={signIn.isPending}
            onClick={() => signIn.mutate(email)}
            className={`group rounded-2xl border p-4 text-left transition active:scale-[0.98] ${look}`}
          >
            <span className="flex items-center justify-between font-medium">
              {name}
              {signIn.isPending && signIn.variables === email ? (
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <Icon name="arrow" size={16} className={`transition-transform group-hover:translate-x-1 ${narrow ? "sm:hidden" : ""}`} />
              )}
            </span>
            <span className={`mt-1 block text-sm ${onDark ? "text-white/70" : "text-muted"} ${narrow ? "sm:hidden" : ""}`}>{does}</span>
          </button>
        ))}
      </div>
      <Problem error={signIn.error} />
    </div>
  );
}

/** Stays on top of every signed-in page, so the whole story can be played in one window. */
export function DemoBar() {
  const { user } = useAuth();
  const { available, signIn } = useDemoSignIn();
  if (!available || !user) return null;
  return (
    <div className="bg-navy text-white">
      <div className="mx-auto flex max-w-5xl items-center gap-x-1 overflow-x-auto px-5 py-2 sm:gap-x-3 text-sm">
        <span className="shrink-0 pr-1 text-white/70">Demo<span className="max-sm:hidden"> as</span></span>
        {[...PEOPLE, SECOND_DRIVER].map(({ email, name }) => (
          <button
            key={email}
            type="button"
            aria-pressed={user.email === email}
            disabled={signIn.isPending}
            onClick={() => signIn.mutate(email)}
            className="shrink-0 rounded-full px-3 py-1 font-medium transition hover:bg-white/15 active:scale-95 aria-pressed:bg-neon aria-pressed:text-navy"
          >
            {name}
          </button>
        ))}
        {signIn.error && <span role="alert">{signIn.error.message}</span>}
      </div>
    </div>
  );
}
