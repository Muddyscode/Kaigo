import { FormEvent, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";

export function Profile() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await api("/api/v1/users/me", { method: "PATCH", body: JSON.stringify({ name }) });
    await refresh();
    setMessage("Saved.");
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4">
      <h1 className="font-display text-4xl">Profile</h1>
      <p className="text-cream/60">{user?.email}</p>
      <label className="block text-sm">
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"
        />
      </label>
      {message && <p className="text-green-300 text-sm">{message}</p>}
      <button className="rounded-full bg-amber px-6 py-3 text-ink font-medium">Save</button>
    </form>
  );
}
