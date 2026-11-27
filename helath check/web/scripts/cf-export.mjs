#!/usr/bin/env node
// Turns a finished `next build` into a Cloudflare Workers static-assets tree.
//
// Why: on 2026-11-25 the yunmin Vercel team (Hobby) was soft-blocked for
// fastOriginTransfer and the whole site answered 402 DEPLOYMENT_DISABLED
// until 2026-12-25. Every page here is prerendered (`revalidate = false`,
// `dynamicParams = false`), so the HTML Next already wrote to
// .next/server/app can be served as plain files from Cloudflare — free and
// uncounted. A small Worker (cloudflare/worker.ts) handles only what files
// cannot: the API routes, next.config redirects, the hospital-slug rescue
// that used to be middleware.ts, and 404s. Same design as web-thaigle.
//
//   node scripts/cf-export.mjs        (after `next build`)
//
// Writes:
//   .cf-dist/                        the assets directory wrangler uploads
//   cloudflare/redirects.json        prerendered redirects (permanentRedirect() in pages)
//   cloudflare/config-redirects.json next.config redirects, from routes-manifest.json
//
// Fails loudly rather than shipping a partial tree.

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const APP = path.join(ROOT, ".next", "server", "app");
const OUT = path.join(ROOT, ".cf-dist");
const MAX_ASSETS = 20_000; // Workers free plan
const MAX_FILE = 25 * 1024 * 1024;

if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
  console.error("No .next/BUILD_ID — run `next build` first.");
  process.exit(1);
}

// next.config redirects. Next applies these before routing; on Cloudflare a
// matching static asset would be served before the Worker ever runs, so any
// exported page whose path one of these rules claims is dropped below.
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, ".next", "routes-manifest.json"), "utf8"));
const configRedirects = [];
for (const r of manifest.redirects ?? []) {
  if (r.internal) continue; // Next's own trailing-slash rule
  // The only host-conditioned rule is the old *.vercel.app alias, which no
  // longer reaches this code.
  if ((r.has ?? []).some((h) => h.type === "host")) continue;
  for (const h of [...(r.has ?? []), ...(r.missing ?? [])]) {
    if (h.type !== "query") throw new Error(`redirect ${r.source}: unsupported condition ${h.type}`);
  }
  configRedirects.push({
    source: r.source,
    regex: r.regex,
    destination: r.destination,
    status: r.statusCode ?? (r.permanent ? 308 : 307),
    has: r.has ?? [],
    missing: r.missing ?? [],
  });
}
const claimedByRedirect = (route) =>
  configRedirects.some((r) => r.has.length === 0 && r.missing.length === 0 && new RegExp(r.regex).test(route));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let files = 0;
const owner = new Map();
function put(rel, src, data) {
  const dest = path.join(OUT, rel);
  if (owner.has(rel)) throw new Error(`collision: ${rel} from ${src} and ${owner.get(rel)}`);
  owner.set(rel, src);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (data !== undefined) fs.writeFileSync(dest, data);
  else fs.copyFileSync(src, dest);
  const size = fs.statSync(dest).size;
  if (size > MAX_FILE) throw new Error(`${rel} is ${size} bytes, over the 25 MiB asset limit`);
  files++;
}

function walk(dir, fn, skipDir = () => false) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!skipDir(e.name)) walk(p, fn, skipDir);
    } else fn(p);
  }
}
const posix = (p) => p.split(path.sep).join("/");

// 1. public/ and the hashed client bundles.
walk(path.join(ROOT, "public"), (p) => put(posix(path.relative(path.join(ROOT, "public"), p)), p));
walk(path.join(ROOT, ".next", "static"), (p) =>
  put("_next/static/" + posix(path.relative(path.join(ROOT, ".next", "static"), p)), p),
);

// 2. Prerendered routes.
const redirects = {};
const typedBodies = {};
const EXT_TYPES = {
  ".xml": "application/xml", ".txt": "text/plain", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
};
const counts = { html: 0, body: 0, redirect: 0, claimed: 0 };

walk(
  APP,
  (p) => {
    const rel = posix(path.relative(APP, p));
    const isHtml = rel.endsWith(".html");
    const isBody = rel.endsWith(".body");
    if (!isHtml && !isBody) return;
    const base = rel.slice(0, -5);
    if (base === "_global-error") return;
    const metaPath = path.join(APP, base + ".meta");
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
    const status = meta.status ?? 200;
    const route = base === "index" ? "/" : "/" + base;

    if (base === "_not-found") {
      put("404.html", p);
      return;
    }
    if ([301, 302, 307, 308].includes(status)) {
      const loc = meta.headers?.location;
      if (!loc) throw new Error(`${rel}: ${status} without location`);
      redirects[route] = [loc, status];
      counts.redirect++;
      return;
    }
    if (status !== 200) throw new Error(`${rel}: unexpected status ${status}`);
    if (claimedByRedirect(route)) {
      counts.claimed++;
      return;
    }

    if (isHtml) {
      put(base === "index" ? "index.html" : base + ".html", p);
      counts.html++;
    } else {
      const type = String(meta.headers?.["content-type"] ?? "");
      const ext = path.posix.extname(base);
      if (!EXT_TYPES[ext] || !type.startsWith(EXT_TYPES[ext])) {
        if (!type) throw new Error(`${rel}: no content-type in meta and none implied by the name`);
        typedBodies[route] = type;
      }
      put(base, p);
      counts.body++;
    }
  },
  (name) => name.endsWith(".segments"),
);

if (!owner.has("404.html")) throw new Error("no _not-found.html — the 404 page would be Cloudflare's");

// 2b. Routes Next renders on demand (ƒ in the build table) that pages still
//     link to: the OG cards (every page's og:image) and the bare
//     /compare-hospitals picker. They depend on nothing but the bundled data,
//     so render each once from a local `next start` and ship the result as a
//     file. The ?a=&b= pairings of compare-hospitals are noindexed and are
//     not reproduced — the picker is what a file can serve.
{
  const PORT = 3917;
  const wanted = new Set();
  for (const rel of owner.keys()) {
    if (!rel.endsWith(".html")) continue;
    const html = fs.readFileSync(path.join(OUT, rel), "utf8");
    for (const m of html.matchAll(/(?:og:image|twitter:image)" content="https:\/\/www\.bangkoktopclinic\.com(\/[^"?]+)/g)) {
      wanted.add(m[1]);
    }
  }
  for (const l of ["en", "zh", "ar", "ja", "th", "ko"]) wanted.add(`/${l}/compare-hospitals`);

  const { spawn, execSync } = await import("node:child_process");
  const server = spawn(`npx next start -p ${PORT}`, { cwd: ROOT, shell: true, stdio: "ignore" });
  const stop = () => {
    try {
      if (process.platform === "win32") execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: "ignore" });
      else server.kill("SIGTERM");
    } catch { /* already gone */ }
  };
  try {
    const base = `http://127.0.0.1:${PORT}`;
    let up = false;
    for (let i = 0; i < 120 && !up; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      up = await fetch(base + "/robots.txt").then((r) => r.ok, () => false);
    }
    if (!up) throw new Error("next start did not come up on " + base);

    let rendered = 0;
    const queue = [...wanted];
    const work = async () => {
      for (let route; (route = queue.shift()); ) {
        const res = await fetch(base + route, { redirect: "manual" });
        if (res.status !== 200) throw new Error(`${route}: ${res.status} from next start`);
        const type = res.headers.get("content-type") ?? "";
        const buf = Buffer.from(await res.arrayBuffer());
        if (type.startsWith("text/html")) {
          put(route.slice(1) + ".html", "(next start)", buf);
        } else {
          put(route.slice(1), "(next start)", buf);
          typedBodies[route] = type;
        }
        rendered++;
      }
    };
    await Promise.all(Array.from({ length: 4 }, work));
    console.log(`rendered ${rendered} on-demand routes from next start`);
  } finally {
    stop();
  }
}

// 3. _headers.
const byPattern = new Map();
for (const [route, type] of Object.entries(typedBodies)) {
  const leaf = route.split("/").pop();
  // Only OG cards get a wildcard: they share a leaf name across many routes.
  const pattern = leaf === "opengraph-image" ? (route === "/" + leaf ? route : "/*/" + leaf) : route;
  if (byPattern.has(pattern) && byPattern.get(pattern) !== type) {
    throw new Error(`${pattern}: mixed content types ${byPattern.get(pattern)} / ${type}`);
  }
  byPattern.set(pattern, type);
}
const immutable = "public, max-age=31536000, immutable";
let headers = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  X-XSS-Protection: 1; mode=block
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/_next/static/*
  Cache-Control: ${immutable}
`;
for (const [pattern, type] of byPattern) {
  headers += `\n${pattern}\n  Content-Type: ${type}\n`;
  if (/opengraph-image$|icon/.test(pattern)) headers += `  Cache-Control: ${immutable}\n`;
}
headers += `\n/llms.txt\n  Content-Type: text/plain; charset=utf-8\n`;
if (byPattern.size > 90) throw new Error(`${byPattern.size} header rules — over the _headers limit`);
put("_headers", "(generated)", headers);

fs.writeFileSync(path.join(ROOT, "cloudflare", "redirects.json"), JSON.stringify(redirects));
fs.writeFileSync(path.join(ROOT, "cloudflare", "config-redirects.json"), JSON.stringify(configRedirects));

console.log(
  `assets ${files} (html ${counts.html}, bodies ${counts.body}) · prerendered redirects ${counts.redirect} · ` +
  `config redirects ${configRedirects.length} · pages dropped for a redirect ${counts.claimed} · header rules ${byPattern.size}`,
);
for (const [p, t] of byPattern) console.log(`  ${p}  ${t}`);
if (files > MAX_ASSETS) {
  console.error(`${files} assets — over the free plan's ${MAX_ASSETS}`);
  process.exit(1);
}
