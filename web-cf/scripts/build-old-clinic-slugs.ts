/**
 * data/old_clinic_slugs.json — clinic URL slugs that were live once and are not
 * any more, mapped to the clinic's place id (2026-12-04).
 *
 * A clinic's slug is its name plus its district (lib/data.ts clinicSlug), so a
 * district correction or a renamed pin moves the page and the old URL 404s.
 * GSC 404 on bangkokbotoxclinic, 2026-12-04: 26 of 1,000 examples were current-
 * shaped slugs, e.g. /clinic/to-b-clinic-chatuchak (the clinic is now in
 * Thanyaburi → /clinic/to-b-clinic-thanyaburi).
 *
 * Old slugs are recomputed with today's clinicSlugMap over every committed
 * master_db.json since slugs launched (5191c63, 2026-09-30). middleware.ts
 * sends a hit to /legacy-clinic, which redirects only if some site builds it.
 *
 * Run from web/ (or web-cf/): npx jiti scripts/build-old-clinic-slugs.ts
 */
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { clinicSlugMap, loadMasterDb } from "../lib/data";
import type { Clinic } from "../lib/types";

const SINCE = "2026-09-29";
const OUT = path.join(process.cwd(), "data", "old_clinic_slugs.json");

async function main() {
  const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"]).toString().trim();
  const current = await loadMasterDb();
  const liveSlugs = new Set(current.clinics.map((c) => c.url_slug!));
  const ids = new Set(current.clinics.map((c) => c.id));

  const revs = new Set<string>();
  for (const p of ["web/data/master_db.json", "web-cf/data/master_db.json"]) {
    const out = execFileSync("git", ["log", `--since=${SINCE}`, "--format=%H", "--", p], { cwd: repoRoot }).toString();
    for (const h of out.split("\n").filter(Boolean)) revs.add(`${h}:${p}`);
  }

  const old: Record<string, string> = {};
  const conflict = new Set<string>();
  for (const rev of revs) {
    let clinics: Clinic[];
    try {
      const raw = execFileSync("git", ["show", rev], { cwd: repoRoot, maxBuffer: 1 << 30 }).toString();
      clinics = (JSON.parse(raw) as { clinics: Clinic[] }).clinics;
    } catch (e) {
      console.warn("skip", rev, (e as Error).message.slice(0, 80));
      continue;
    }
    for (const [id, slug] of clinicSlugMap(clinics)) {
      if (liveSlugs.has(slug) || !ids.has(id) || slug === id) continue;
      if (old[slug] && old[slug] !== id) conflict.add(slug);
      else old[slug] = id;
    }
    console.log(rev.slice(0, 8), rev.split(":")[1], Object.keys(old).length);
  }
  // A slug two different clinics once held cannot be resolved honestly.
  for (const s of conflict) delete old[s];

  const sorted = Object.fromEntries(Object.entries(old).sort(([a], [b]) => a.localeCompare(b)));
  await fs.writeFile(OUT, JSON.stringify(sorted, null, 0) + "\n");
  console.log(`revisions ${revs.size} · old slugs ${Object.keys(sorted).length} · dropped (ambiguous) ${conflict.size}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
