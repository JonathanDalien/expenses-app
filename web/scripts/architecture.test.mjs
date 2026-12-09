import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const checker = fileURLToPath(
  new URL("./check-architecture.mjs", import.meta.url),
);
const sources = {
  "tsconfig.json": JSON.stringify({
    compilerOptions: { paths: { "@/*": ["./src/*"] } },
  }),
  "src/app/App.ts":
    'import "../pages/ExpensesPage"; import "../shared/format";',
  "src/pages/ExpensesPage.ts":
    'import "../features/expenses"; import "../shared/format";',
  "src/features/expenses/index.ts":
    'export { expense } from "./nested/service";',
  "src/features/expenses/nested/service.ts": `
    import type { Budget } from "../../budgets";
    import { http } from "../../../shared/api/http";
    export const expense: Budget = http;
  `,
  "src/features/budgets/index.ts": 'export type { Budget } from "./internal";',
  "src/features/budgets/internal.ts": "export type Budget = number;",
  "src/shared/api/http.ts": "export const http = 1;",
  "src/shared/format.ts": 'export const globExample = "import.meta.glob()";',
};

for (const [name, overrides, diagnostic] of [
  ["allowed dependencies", {}, undefined],
  [
    "upward dependency",
    {
      "src/shared/api/http.ts":
        'import "../../pages/ExpensesPage"; export const http = 1;',
    },
    /shared-depends-downward.*src\/shared\/api\/http\.ts.*src\/pages\/ExpensesPage\.ts/,
  ],
  [
    "page bypasses the feature HTTP API",
    { "src/pages/ExpensesPage.ts": 'import "../shared/api/http";' },
    /no-http-from-ui.*src\/pages\/ExpensesPage\.ts.*src\/shared\/api\/http\.ts/,
  ],
  [
    "app bypasses the feature HTTP API",
    { "src/app/App.ts": 'import "../shared/api/http";' },
    /no-http-from-ui.*src\/app\/App\.ts.*src\/shared\/api\/http\.ts/,
  ],
  [
    "eager Vite glob can import feature internals",
    {
      "src/pages/ExpensesPage.ts":
        'export const modules = import.meta.glob("../features/*/internal.ts", { eager: true });',
    },
    /no-vite-glob.*src\/pages\/ExpensesPage\.ts.*import\.meta\.glob/,
  ],
  [
    "private type import using a path alias",
    {
      "src/features/expenses/nested/service.ts": `
        import type { Budget } from "@/features/budgets/internal";
        export const expense: Budget = 1;
      `,
    },
    /private-feature.*src\/features\/expenses\/nested\/service\.ts.*src\/features\/budgets\/internal\.ts/,
  ],
  [
    "private re-export from a page",
    {
      "src/pages/ExpensesPage.ts":
        'export type { Budget } from "../features/budgets/internal";',
    },
    /private-feature.*src\/pages\/ExpensesPage\.ts.*src\/features\/budgets\/internal\.ts/,
  ],
  [
    "cycle within one layer",
    {
      "src/shared/first.ts": 'import "./second";',
      "src/shared/second.ts": 'import "./first";',
    },
    /file-cycle.*src\/shared\/(first|second)\.ts.*src\/shared\/(first|second)\.ts/,
  ],
  [
    "cycle between features through public interfaces",
    { "src/features/budgets/nested/service.ts": 'import "../../expenses";' },
    /feature-cycle.*src\/features\/budgets.*src\/features\/expenses.*src\/features\/budgets/,
  ],
]) {
  test(name, (context) => {
    const directory = mkdtempSync(join(tmpdir(), "expenses-web-architecture-"));
    context.after(() => rmSync(directory, { recursive: true, force: true }));
    for (const [name, source] of Object.entries({ ...sources, ...overrides })) {
      const file = join(directory, name);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, source);
    }

    const result = spawnSync(process.execPath, [checker], {
      cwd: directory,
      encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.equal(
      result.status,
      diagnostic === undefined ? 0 : 1,
      result.stderr,
    );
    if (diagnostic) assert.match(result.stderr, diagnostic);
  });
}
