import { setup, runSync } from "./setup.mjs";

const quickOnly = process.argv.includes("--quick");
const formatOnly = process.argv.includes("--format");

setup();

const tasks = formatOnly
  ? [
      ["Prettier", "npm", ["exec", "--", "prettier", "--write", "frontend"]],
      ["Ruff format", "uv", ["run", "--no-sync", "ruff", "format", "backend"]],
    ]
  : [
      ["Prettier", "npm", ["exec", "--", "prettier", "--check", "frontend"]],
      ["ESLint", "npm", ["exec", "--", "eslint", "frontend/src"]],
      ["Ruff format", "uv", ["run", "--no-sync", "ruff", "format", "--check", "backend"]],
      ["Ruff check", "uv", ["run", "--no-sync", "ruff", "check", "backend"]],
      ["TypeScript", "npm", ["exec", "--", "tsc", "--noEmit", "-p", "frontend"]],
      ["ty", "uv", ["run", "--no-sync", "ty", "check", "backend/accountable"]],
      ["Gitleaks", process.execPath, ["scripts/gitleaks.mjs"]],
      ["Tests", "npm", quickOnly ? ["run", "test:quick"] : ["test"]],
    ];

let passed = true;
for (const [name, command, args] of tasks) {
  console.log(`\n=== ${name} ===`);
  const result = runSync(command, args);
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) passed = false;
}

if (!formatOnly) {
  console.log(`\n${passed ? "All checks passed." : "One or more checks failed."}`);
}
process.exit(passed ? 0 : 1);
