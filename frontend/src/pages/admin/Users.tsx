import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Role, type User } from "../../api/client";
import { Button, Card, Field, Heading, Problem, Waiting } from "../../components/ui";
import { submit } from "../auth/AuthPage";

const ROLE: Record<Role, string> = { ADMIN: "Admin", DRIVER: "Driver", USER: "Customer" };

export function AdminUsers() {
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<User[]>("/admin/users") });
  const flip = useMutation({
    mutationFn: ({ id, is_active }: User) =>
      api(`/admin/users/${id}/${is_active ? "deactivate" : "reactivate"}`, "POST"),
  });
  if (!users.data) return <Waiting error={users.error} retry={users.refetch} />;

  return (
    <>
      <Heading>People</Heading>
      <AddDriver />
      <div className="my-4 empty:hidden">
        <Problem error={flip.error} />
      </div>
      <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
        {users.data.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
            <div className={`min-w-0 flex-1 basis-48 ${user.is_active ? "" : "opacity-50"}`}>
              <p className="font-medium">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
            <span className="text-sm text-muted">
              {ROLE[user.role]}
              {!user.is_active && ", switched off"}
            </span>
            <Button
              look={user.is_active ? "danger" : "quiet"}
              size="sm"
              disabled={flip.isPending}
              onClick={() => flip.mutate(user)}
            >
              {user.is_active ? "Switch off" : "Switch on"}
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function AddDriver() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const add = useMutation({
    mutationFn: () => api("/admin/drivers", "POST", { name, email, password, phone: phone.trim() || null }),
    onSuccess: () => [setName, setEmail, setPhone, setPassword].forEach((clear) => clear("")),
  });
  return (
    <Card>
      <form onSubmit={submit(add.mutate)}>
        <h2 className="text-xl">Add a driver</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Name" required minLength={2} value={name} onValue={setName} />
          <Field label="Email" type="email" required value={email} onValue={setEmail} />
          <Field label="Phone" type="tel" value={phone} onValue={setPhone} />
          <Field label="First password" type="password" autoComplete="new-password" required minLength={8} value={password} onValue={setPassword} hint="8 or more characters, with a letter, a number and a symbol." />
        </div>
        <div className="mt-4 space-y-3">
          <Problem error={add.error} />
          <Button type="submit" size="sm" busy={add.isPending}>
            Add driver
          </Button>
        </div>
      </form>
    </Card>
  );
}
