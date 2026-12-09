import { expect, request } from "@playwright/test";
import { baseURL, compose } from "./stack";

export default async function globalSetup() {
  compose(["down", "--volumes", "--remove-orphans"]);
  try {
    compose(["up", "--build", "-d", "--wait"]);
    const context = await request.newContext({ baseURL });
    try {
      await expect
        .poll(
          async () => {
            try {
              return (await context.get("/api/expenses")).ok();
            } catch {
              return false;
            }
          },
          { timeout: 60_000 },
        )
        .toBe(true);
    } finally {
      await context.dispose();
    }
  } catch (error) {
    compose(["down", "--volumes", "--remove-orphans"]);
    throw error;
  }
}
