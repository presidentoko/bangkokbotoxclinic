// Bundles and runs scripts/build-legacy-targets.ts (prebuild), so it shares lib/.
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const out = path.join(process.cwd(), "scripts", ".build-legacy-targets.mjs");
await build({
  entryPoints: [path.join(process.cwd(), "scripts", "build-legacy-targets.ts")],
  bundle: true, platform: "node", format: "esm", outfile: out,
  external: ["@opennextjs/cloudflare"], logLevel: "error",
});
// Next reads .env files itself; this plain node process only needs the site focus.
const env = { ...process.env, NEXT_PUBLIC_SITE_FOCUS: process.env.NEXT_PUBLIC_SITE_FOCUS || "dental" };
try { execFileSync(process.execPath, [out], { stdio: "inherit", env }); }
finally { await fs.rm(out); }
