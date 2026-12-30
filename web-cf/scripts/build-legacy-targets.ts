/**
 * data/legacy_clinic_targets.json — where a 404ing place-id clinic URL goes (2026-12-04).
 * Computed at build time so the Worker never parses the full DB for it.
 * A clinic no site builds is left out and stays 404.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { loadMasterDb } from "../lib/data";
import { applySiteFilter, configForFocus, getSiteConfig, resolveOwnerFocusCandidates, urlForFocus } from "../lib/site";

async function main() {
  const cfg = getSiteConfig();
  if (cfg.focus !== "dental") throw new Error(`unexpected site focus ${cfg.focus}`);
  const db = await loadMasterDb();
  const out: Record<string, string> = {};
  for (const c of db.clinics) {
    if (!/^0x[0-9a-f]+_0x[0-9a-f]+$/i.test(c.id) || !c.url_slug || c.url_slug === c.id) continue;
    const p = `/clinic/${encodeURI(c.url_slug)}`;
    if (applySiteFilter([c], cfg).length > 0) { out[c.id] = p; continue; }
    const focus = resolveOwnerFocusCandidates(c.categories).find(
      (f) => f !== cfg.focus && f !== "hair" && applySiteFilter([c], configForFocus(f)).length > 0,
    );
    if (focus) out[c.id] = `${urlForFocus(focus)}${p}`;
  }
  // Retired slugs (scripts/build-old-clinic-slugs.ts) go where their place id goes.
  // A slug that is live in today's DB is never treated as retired.
  const old = JSON.parse(await fs.readFile(path.join(process.cwd(), "data", "old_clinic_slugs.json"), "utf8")) as Record<string, string>;
  const live = new Set(db.clinics.map((c) => c.url_slug));
  const retired: string[] = [];
  for (const [slug, id] of Object.entries(old)) {
    if (live.has(slug) || !out[id]) continue;
    out[slug] = out[id];
    retired.push(slug);
  }
  await fs.writeFile(path.join(process.cwd(), "data", "legacy_old_slugs.json"), JSON.stringify(retired));
  console.log(`retired slugs redirected: ${retired.length}`);
  await fs.writeFile(path.join(process.cwd(), "data", "legacy_clinic_targets.json"), JSON.stringify(out));
  const abs = Object.values(out).filter((v) => v.startsWith("http")).length;
  console.log(`legacy_clinic_targets: ${Object.keys(out).length} (other site ${abs})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
