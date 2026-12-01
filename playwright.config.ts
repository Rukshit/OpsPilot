import fs from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const systemChromePath =
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const hasSystemChrome = fs.existsSync(systemChromePath);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000",
    trace: "on-first-retry",
    ...(hasSystemChrome ? { channel: "chrome" as const } : {}),
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
