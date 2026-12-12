import { existsSync } from "node:fs"
import { defineConfig, devices } from "@playwright/test"

// Test accounts live in .env.test.local (gitignored). See docs/QUALITY.md.
if (existsSync(".env.test.local")) process.loadEnvFile(".env.test.local")
if (existsSync(".env.local")) process.loadEnvFile(".env.local")

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000"

export default defineConfig({
  testDir: "e2e",
  // One shared test account: run serially so tests never race on its data.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "en-US",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/p3.json" },
      dependencies: ["setup"],
    },
    {
      // Same suite on a phone-sized touch device (Chromium, so one browser install covers both).
      name: "mobile",
      use: { ...devices["Pixel 7"], storageState: "e2e/.auth/p3.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "pnpm dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
})
