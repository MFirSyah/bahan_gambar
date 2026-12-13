/**
 * Secret-safe server-side `.env` loader for Node.js scripts (CLI/tooling ONLY).
 *
 * Security rules:
 * - NEVER import this module into `src/` browser/Remotion React bundles.
 * - NEVER print, log, or serialize raw secret values.
 * - Does not overwrite variables already set in `process.env` unless `override: true`.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_ENV_PATH = path.resolve(import.meta.dirname, "..", "..", ".env");

export function loadWorkspaceEnv(options = {}) {
  const envPath = path.resolve(options.envPath || DEFAULT_ENV_PATH);
  const override = Boolean(options.override);
  if (!fs.existsSync(envPath)) {
    return { envPath, exists: false, loadedKeys: [] };
  }
  const content = fs.readFileSync(envPath, "utf-8");
  const loadedKeys = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf("=");
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = cleaned.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }
    if (override || process.env[key] === undefined || process.env[key] === "") {
      process.env[key] = val;
      loadedKeys.push(key);
    }
  }
  return { envPath, exists: true, loadedKeys };
}

export function checkEnvVarPresent(varName, options = {}) {
  const status = loadWorkspaceEnv(options);
  const present = Boolean((process.env[varName] || "").trim());
  return {
    envPath: status.envPath.replace(/\\/g, "/"),
    envFileExists: status.exists,
    varName,
    present,
  };
}

// Allow safe CLI check: `node cartoon-short-kit/scripts/env-loader.mjs --check GERAIKITA_API_KEY`
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const idx = process.argv.indexOf("--check");
  const varName = idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : "GERAIKITA_API_KEY";
  console.log(JSON.stringify(checkEnvVarPresent(varName), null, 2));
}
