/**
 * Repo-local wrapper for `remotion studio` that keeps TEMP/TMP/REMOTION_TMP
 * on drive D: (`cartoon-short-kit/.remotion-tmp`) without modifying global
 * Windows environment variables.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const kitRoot = path.resolve(import.meta.dirname, "..");
const tmpDir = process.env.REMOTION_TMP || path.join(kitRoot, ".remotion-tmp");
fs.mkdirSync(tmpDir, { recursive: true });

const env = {
  ...process.env,
  REMOTION_TMP: tmpDir,
  TEMP: tmpDir,
  TMP: tmpDir,
};

const extraArgs = process.argv.slice(2);
const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
console.log(`[studio] Using temp dir: ${tmpDir}`);
const child = spawn(cmd, ["remotion", "studio", "src/index.ts", ...extraArgs], {
  cwd: kitRoot,
  env,
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
