import console from "node:console";
import process from "node:process";
import { cruise } from "dependency-cruiser";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";

const feature = (path) =>
  /^src\/features\/[^/]+\//.exec(path)?.[0].slice(0, -1);

const rules = [
  {
    name: "shared-depends-downward",
    from: { path: "^src/shared/" },
    to: { path: "^src/(?!shared/)" },
  },
  {
    name: "features-depend-downward",
    from: { path: "^src/features/" },
    to: { path: "^src/(?!features/|shared/)" },
  },
  {
    name: "pages-depend-downward",
    from: { path: "^src/pages/" },
    to: { path: "^src/(?!pages/|features/|shared/)" },
  },
  {
    name: "app-composes-pages",
    from: { path: "^src/app/" },
    to: { path: "^src/(?!app/|pages/|shared/)" },
  },
  {
    name: "entry-composes-app",
    from: { path: "^src/main\\.tsx$" },
    to: { path: "^src/(?!app/|style\\.css$)" },
  },
  {
    name: "private-feature-from-outside",
    from: { path: "^src/", pathNot: "^src/features/" },
    to: { path: "^src/features/", pathNot: "^src/features/[^/]+/index\\.ts$" },
  },
  {
    name: "private-feature-from-sibling",
    from: { path: "^src/features/([^/]+)/" },
    to: {
      path: "^src/features/",
      pathNot: "^src/features/(?:$1/|[^/]+/index\\.ts$)",
    },
  },
  {
    name: "source-stays-in-src",
    from: { path: "^src/" },
    to: { pathNot: "^src/", dependencyTypes: ["localmodule"] },
  },
  { name: "file-cycle", from: { path: "^src/" }, to: { circular: true } },
  {
    name: "unresolved-import",
    from: { path: "^src/" },
    to: { couldNotResolve: true },
  },
];

function findFeatureCycle(modules) {
  const edges = new Map();
  for (const { source, dependencies } of modules) {
    const owner = feature(source);
    if (!owner) continue;
    if (!edges.has(owner)) edges.set(owner, new Set());
    for (const { resolved } of dependencies) {
      const target = feature(resolved);
      if (target && target !== owner) edges.get(owner).add(target);
    }
  }

  const visited = new Set();
  const active = new Set();
  function visit(owner) {
    if (active.has(owner)) {
      const path = [...active];
      return [...path.slice(path.indexOf(owner)), owner];
    }
    if (visited.has(owner)) return;
    visited.add(owner);
    active.add(owner);
    for (const target of edges.get(owner) ?? []) {
      const cycle = visit(target);
      if (cycle) return cycle;
    }
    active.delete(owner);
  }
  for (const owner of [...edges.keys()].sort()) {
    const cycle = visit(owner);
    if (cycle) return cycle.join(" -> ");
  }
}

const tsConfigFile = "tsconfig.json";
const { output } = await cruise(
  ["src"],
  {
    outputType: "json",
    validate: true,
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: tsConfigFile },
    ruleSet: {
      forbidden: rules.map((rule) => ({ ...rule, severity: "error" })),
    },
  },
  {},
  { tsConfig: extractTSConfig(tsConfigFile) },
);

const { modules, summary } = JSON.parse(output);
const violations = summary.violations.map(
  ({ rule, from, to }) => `${rule.name}: ${from} -> ${to}`,
);
const featureCycle = findFeatureCycle(modules);
if (featureCycle) violations.push(`feature-cycle: ${featureCycle}`);

if (violations.length) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Web architecture passed (${summary.totalCruised} files).`);
}
