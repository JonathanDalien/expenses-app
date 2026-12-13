import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

const repositoryRoot = fileURLToPath(new URL("../..", import.meta.url));
const projectName =
  process.env.COMPOSE_PROJECT_NAME ||
  `expenses-e2e-${createHash("sha256").update(repositoryRoot).digest("hex").slice(0, 8)}`;
const apiPort = process.env.API_PORT || "18000";
const webPort = process.env.WEB_PORT || "15173";

export const baseURL = `http://127.0.0.1:${webPort}`;

export function compose(args: string[]) {
  execFileSync("docker", ["compose", "--project-name", projectName, ...args], {
    cwd: repositoryRoot,
    env: { ...process.env, API_PORT: apiPort, WEB_PORT: webPort },
    stdio: "inherit",
  });
}

export async function restartDatabaseAndApi(page: Page) {
  compose(["restart", "db"]);
  compose(["restart", "api"]);
  await expect
    .poll(
      async () => {
        try {
          return (await page.request.get("/api/expenses")).ok();
        } catch {
          return false;
        }
      },
      { timeout: 30_000 },
    )
    .toBe(true);
}
