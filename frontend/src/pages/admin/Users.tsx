import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type User } from "../../api/client";

export function AdminUsers() {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => api<User[]>("/api/v1/admin/users") });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("KaigoDev1!");
  const [error, setError] = useState("");

  const create = useMutation({
    mutationFn: () =>
      api("/api/v1/admin/drivers", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      }),
    onSuccess: () => {
      setName("");
      setEmail("");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const deactivate = useMutation({
    mutationFn: (id: number) => api(`/api/v1/admin/users/${id}/deactivate`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    create.mutate();
  }

  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl">People</h1>
      <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-4 items-end">
        <label className="text-sm">
          Driver name
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2" />
        </label>
        <label className="text-sm">
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2" />
        </label>
        <label className="text-sm">
          Password
          <input value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2" />
        </label>
        <button className="rounded-full bg-amber py-2 text-ink font-medium">Create driver</button>
      </form>
      {error && <p className="text-red-300 text-sm">{error}</p>}
      <table className="w-full text-sm">
        <thead className="text-cream/50 text-left">
          <tr>
            <th className="py-2">Name</th>
            <th>Email</th>
            <th>Role</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.data?.map((u) => (
            <tr key={u.id} className="border-t border-line">
              <td className="py-2">{u.name}</td>
              <td>{u.email}</td>
              <td>{u.role}{!u.is_active ? " (off)" : ""}</td>
              <td>
                {u.is_active && (
                  <button className="text-red-300" onClick={() => deactivate.mutate(u.id)}>
                    Deactivate
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
