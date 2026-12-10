// Run after `opennextjs-cloudflare build`, before `wrangler deploy`.
//
// 2026-11-16: sitemap.xml (640KB) answered 503 almost every time on the Worker.
// Workers Free allows 10ms CPU per request, and sending a 600KB+ prerendered
// response from the incremental cache goes over it (city/district pages of the
// same size fail ~1 in 3). The sitemap also carries `max-age=0, must-revalidate`,
// so the edge never caches it and every Googlebot fetch runs the Worker.
//
// Fix: copy the prerendered body into the static assets directory. Cloudflare
// serves a matching asset before the Worker runs, so it costs no Worker CPU.
// robots.txt is small and already fine, but goes the same way for consistency.
//
// 2026-12-04: every page listed in the sitemap goes the same way (503s right
// after a deploy, when Googlebot-sized traffic hits cold Worker instances).
// Asset matching ignores request headers, so client-side navigation to these
// pages gets HTML instead of the RSC payload and Next falls back to a normal
// full page load. Pages outside the sitemap still go through the Worker.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname } from "node:path";

const APP = ".next/server/app";
const ASSETS = ".open-next/assets";
const ASSET_LIMIT = 20000; // Workers Free: static files per version

function copy(from, to) {
  if (!existsSync(from)) throw new Error(`missing ${from} — run the build first`);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}

for (const name of ["sitemap.xml", "robots.txt"]) {
  copy(`${APP}/${name}.body`, `${ASSETS}/${name}`);
  console.log(`static: ${name}`);
}

const xml = readFileSync(`${APP}/sitemap.xml.body`, "utf8");
const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeURIComponent(new URL(m[1]).pathname));
if (paths.length === 0) throw new Error("sitemap has no <loc> entries");
for (const path of paths) {
  const base = `${APP}${path}`;
  copy(`${base}.html`, `${ASSETS}${path}.html`);
  const { status = 200 } = JSON.parse(readFileSync(`${base}.meta`, "utf8"));
  if (status !== 200) throw new Error(`${path} prerendered with status ${status}`);
}
console.log(`static: ${paths.length} sitemap pages`);

const total = readdirSync(ASSETS, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
if (total > ASSET_LIMIT) throw new Error(`${total} asset files, over the ${ASSET_LIMIT} limit`);
console.log(`static: ${total}/${ASSET_LIMIT} asset files`);
