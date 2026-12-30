import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useConfig } from "../../api/queries";
import { homeFor, useAuth } from "../../auth/AuthProvider";
import { Icon, Problem } from "../../components/ui";

const PEOPLE = [
  { email: "user@example.com", name: "Customer", does: "Order, pay and track" },
  { email: "admin@example.com", name: "Admin", does: "Assign drivers, set stock" },
  { email: "driver@example.com", name: "Driver", does: "Start and deliver jobs" },
];

/** One press per demo account. The API only hands out the password in demo mode. */
export function DemoSignIn({ onDark = false }: { onDark?: boolean }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const password = useConfig().data?.demo_password;
  const signIn = useMutation({
    mutationFn: (email: string) => login(email, password ?? ""),
    onSuccess: (user) => navigate(homeFor(user.role)),
  });
  if (!password) return null;

  const look = onDark
    ? "border-white/20 hover:border-neon hover:bg-white/5"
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
              <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
            </span>
            <span className={`mt-1 block text-sm ${onDark ? "text-white/60" : "text-muted"}`}>{does}</span>
          </button>
        ))}
      </div>
      <Problem error={signIn.error} />
    </div>
  );
}
