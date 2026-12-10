import { defineConfig, devices } from "@playwright/test";
const port = 4173;
const local = process.env.TEST_SUPABASE_URL;
if (
  local &&
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(local).hostname)
) {
  throw new Error("TEST_SUPABASE_URL phải trỏ vào Supabase cục bộ.");
}
const chrome = process.env.PLAYWRIGHT_CHROME;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: Number(process.env.COI_NGUON_TEST_TIMEOUT ?? 90000),
  expect: { timeout: 35000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:" + port,
    trace: process.env.COI_NGUON_TEST_NO_TRACE ? "off" : "retain-on-failure",
    reducedMotion: "reduce",
    launchOptions: chrome
      ? { executablePath: chrome, args: ["--disable-gpu"] }
      : {},
  },
  webServer: {
    command:
      JSON.stringify(process.env.PLAYWRIGHT_WEB_NODE ?? process.execPath) +
      " node_modules/next/dist/bin/next " +
      (process.env.COI_NGUON_E2E_PREBUILT ? "start" : "dev --webpack") +
      " --hostname 127.0.0.1 --port " +
      port,
    url: "http://127.0.0.1:" + port,
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      COI_NGUON_FAMILY_ID: "",
      COI_NGUON_ADDITIONAL_FAMILY_IDS: "",
      NEXT_PUBLIC_SUPABASE_URL: local ?? "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local
        ? (process.env.TEST_SUPABASE_KEY ?? "")
        : "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:" + port,
      NEXT_TELEMETRY_DISABLED: "1",
      COI_NGUON_TEST_BUILD: "1",
    },
  },
});
