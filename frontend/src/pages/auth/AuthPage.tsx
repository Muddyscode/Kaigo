import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../../components/brand";
import { Card } from "../../components/ui";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 py-8">
      <Link to="/" aria-label="Kaigo Energy, home">
        <Logo />
      </Link>
      <h1 className="mt-12 mb-6 text-4xl">{title}</h1>
      <Card className="animate-rise p-6">{children}</Card>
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
