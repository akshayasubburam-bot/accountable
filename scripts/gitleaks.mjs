import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";

function run(args) {
  const result = spawnSync("gitleaks", args, { encoding: "utf8" });
  if (result.error) {
    console.error(result.error.message);
    return false;
  }
  if (result.status !== 0) {
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    return false;
  }
  return true;
}

const version = spawnSync("gitleaks", ["version"], { encoding: "utf8" });
if (version.error) {
  console.error(`Gitleaks is required but could not be started: ${version.error.message}`);
  process.exit(1);
}

console.log("Scanning committed Git history...");
let passed = run(["git", "--config", ".gitleaks.toml", "--no-banner", "--redact", "."]);

let files;
try {
  files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter((file) => file && path.basename(file).toLowerCase() !== ".env");
} catch (error) {
  console.error(`Could not list repository files: ${error.message}`);
  process.exit(1);
}

console.log(`Scanning ${files.length} tracked and non-ignored working files...`);
for (const file of files) {
  if (!run(["dir", "--config", ".gitleaks.toml", "--no-banner", "--redact", file])) passed = false;
}

if (passed) console.log("Gitleaks found no secrets.");
process.exit(passed ? 0 : 1);
