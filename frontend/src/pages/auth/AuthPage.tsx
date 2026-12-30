import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import energy from "../../assets/energy.webp";
import { Logo } from "../../components/brand";
import { Card } from "../../components/ui";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[1fr_1.1fr]">
      <img
        src={energy}
        alt=""
        width={1200}
        height={1200}
        className="h-28 w-full object-cover md:sticky md:top-0 md:h-dvh"
      />
      <div className="mx-auto w-full max-w-md px-5 py-8 md:self-center">
        <Link to="/" aria-label="Kaigo Energy, home">
          <Logo />
        </Link>
        <h1 className="mt-8 mb-6 text-4xl">{title}</h1>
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
