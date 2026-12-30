import { defineConfig } from "@playwright/test";

/** Runs against a Kaigo that is already up, e.g. after `docker compose up --wait`. */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    channel: "chrome", // the one already installed, so nothing is downloaded
    locale: "en-NG",
    timezoneId: "Africa/Lagos",
    trace: "retain-on-failure",
  },
});
