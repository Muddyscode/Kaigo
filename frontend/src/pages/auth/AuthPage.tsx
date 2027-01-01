import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import energy from "../../assets/energy.webp";
import { Logo } from "../../components/brand";
import { Card } from "../../components/ui";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_1.1fr]">
      <Link to="/" className="md:sticky md:top-0 md:h-dvh">
        <img src={energy} alt="Kaigo Energy, home" width={1200} height={1200} className="h-28 w-full object-cover md:h-dvh" />
      </Link>
      <div className="mx-auto w-full max-w-md px-5 py-8 md:self-center">
        <span className="max-md:hidden">
          <Logo />
        </span>
        <h1 className="mb-6 text-4xl md:mt-8">{title}</h1>
        <Card className="animate-rise p-6">{children}</Card>
      </div>
    </div>
  );
}

export function submit(run: () => void) {
  return (event: FormEvent) => {
    event.preventDefault();
    run();
  };
}

export const TextLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="font-medium text-cobalt underline-offset-4 hover:underline">
    {children}
  </Link>
);
