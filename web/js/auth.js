import { api, config, session } from "./api.js";

/** Who is signed in. `expired` is true after the server ended a login, so the sign-in page can say
 *  why it is showing. */
export const auth = { user: null, expired: false };

export const homeFor = (role) => ({ ADMIN: "/admin", DRIVER: "/driver", USER: "/app" })[role];

export async function refresh() {
  auth.user = await api("/users/me");
  return auth.user;
}

export async function login(email, password) {
  const { access_token } = await api("/auth/login", "POST", { email, password });
  session.save(access_token);
  auth.expired = false;
  return refresh();
}

export function logout() {
  session.clear();
  auth.user = null;
  auth.expired = false;
}

/** Everyone in the demo. The API only hands out their password in demo mode. */
export const PEOPLE = {
  customer: { name: "Customer", email: "user@example.com" },
  admin: { name: "Admin", email: "admin@example.com" },
  driver: { name: "Driver", email: "driver@example.com" },
  /** The one who is sent when the first driver can't deliver */
  driver2: { name: "Driver 2", email: "driver2@example.com" },
};
export const loginAs = async (who) => login(PEOPLE[who].email, (await config()).demo_password ?? "");

/** Resolves to whether the new customer is signed in, or has an email to open first. */
export async function register(details) {
  const { verification_token } = await api("/auth/register", "POST", details);
  if (!verification_token) return false;
  // Demo mode has no mailbox to open, so the link is followed here
  await api("/auth/verify-email", "POST", { token: verification_token });
  await login(details.email, details.password);
  return true;
}
