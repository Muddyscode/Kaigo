import type { useRegister } from "../../auth/useRegister";
import { Field } from "../../components/ui";

export function RegisterFields({ details, set }: Pick<ReturnType<typeof useRegister>, "details" | "set">) {
  return (
    <>
      <Field label="Name" autoComplete="name" required minLength={2} value={details.name} onValue={set("name")} />
      <Field label="Phone" type="tel" autoComplete="tel" required value={details.phone} onValue={set("phone")} hint="Only the driver on your order sees it." />
      <Field label="Email" type="email" autoComplete="email" required value={details.email} onValue={set("email")} />
      <Field label="Password" type="password" autoComplete="new-password" required minLength={8} value={details.password} onValue={set("password")} hint="8 or more characters, with a letter, a number and a symbol." />
    </>
  );
}
