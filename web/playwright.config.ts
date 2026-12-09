import { defineConfig, devices } from "@playwright/test";
import { baseURL } from "./e2e/stack";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
  },
});
