#!/usr/bin/env node
// Turns a finished `next build` into a Cloudflare Workers static-assets tree.
// Adapted from web-golf (2026-12-06), when the Vercel project behind
// bangkokfillers.com started answering 402 DEPLOYMENT_DISABLED.
// Admin pages, cron jobs and Redis-backed ad slots do not exist on this host.
//
//   npm run build && node scripts/cf-export.mjs
//
// Writes .cf-dist/ (the assets) and cloudflare/redirects.json (for the Worker).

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

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let files = 0;
const owner = new Map(); // out path -> source, to catch collisions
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
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!skipDir(e.name)) walk(p, fn, skipDir);
    } else fn(p);
  }
}
const posix = (p) => p.split(path.sep).join("/");

// 1. public/ and the hashed client bundles.
// public/_headers is the old Cloudflare Pages file (pre-Vercel); step 3 below
// generates the real one, so it is skipped here. public/_redirects is kept:
// it serves the Agoda/Naver verification files at their .html URLs with a 200.
walk(path.join(ROOT, "public"), (p) => {
  const rel = posix(path.relative(path.join(ROOT, "public"), p));
  if (rel !== "_headers") put(rel, p);
});
walk(path.join(ROOT, ".next", "static"), (p) =>
  put("_next/static/" + posix(path.relative(path.join(ROOT, ".next", "static"), p)), p),
);

// 2. Prerendered routes.
const redirects = {};
const typedBodies = {}; // route -> content-type, for bodies whose name has no extension
const EXT_TYPES = {
  ".xml": "application/xml", ".txt": "text/plain", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
};
const counts = { html: 0, body: 0, redirect: 0 };

walk(
  APP,
  (p) => {
    const rel = posix(path.relative(APP, p));
    const isHtml = rel.endsWith(".html");
    const isBody = rel.endsWith(".body");
    if (!isHtml && !isBody) return;
    const base = rel.slice(0, -(isHtml ? 5 : 5));
    if (base === "_global-error") return;
    const metaPath = path.join(APP, base + ".meta");
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
    const status = meta.status ?? 200;
    const route = base === "index" ? "/" : "/" + base;

    if (base === "_not-found") {
      put("404.html", p);
      return;
    }
    if (status === 307 || status === 308 || status === 301 || status === 302) {
      const loc = meta.headers?.location;
      if (!loc) throw new Error(`${rel}: ${status} without location`);
      redirects[route] = [loc, status];
      counts.redirect++;
      return;
    }
    if (status !== 200) throw new Error(`${rel}: unexpected status ${status}`);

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

// 3. _headers. Content types for extension-less bodies are grouped into
//    wildcard rules so the file stays far under the 100-rule limit.
const byPattern = new Map();
for (const [route, type] of Object.entries(typedBodies)) {
  const leaf = route.split("/").pop();
  // Only the OG cards get a wildcard: they share a leaf name across hundreds
  // of routes. Anything else stays exact — `/*/spa` (from /badge-data/spa)
  // would also match the /activities/spa page and serve it as JSON.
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
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/_next/static/*
  Cache-Control: ${immutable}

/:locale/search
  X-Robots-Tag: noindex, follow
`;
for (const [pattern, type] of byPattern) {
  headers += `\n${pattern}\n  Content-Type: ${type}\n`;
  // OG cards are referenced as /<route>/opengraph-image?<content-hash>, so a
  // changed card has a new URL — same reasoning as next.config.ts.
  if (/opengraph-image$|icon/.test(pattern)) headers += `  Cache-Control: ${immutable}\n`;
}
if (byPattern.size > 90) throw new Error(`${byPattern.size} header rules — over the _headers limit`);
put("_headers", "(generated)", headers);

fs.writeFileSync(path.join(ROOT, "cloudflare", "redirects.json"), JSON.stringify(redirects));

console.log(
  `assets ${files} (html ${counts.html}, bodies ${counts.body}) · redirects ${counts.redirect} · header rules ${byPattern.size}`,
);
for (const [p, t] of byPattern) console.log(`  ${p}  ${t}`);
if (files > MAX_ASSETS) {
  console.error(`${files} assets — over the free plan's ${MAX_ASSETS}`);
  process.exit(1);
}
