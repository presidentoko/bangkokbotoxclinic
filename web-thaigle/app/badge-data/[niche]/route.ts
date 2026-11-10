import { NICHES, loadNicheDb, qualifyingNichePlaces } from "@/lib/niches";
import type { NicheSlug } from "@/lib/niches";
import { AREAS, placesInArea } from "@/lib/areas";

/**
 * Prerendered input for the embed badge (/api/badge/{niche}/{slug}).
 *
 * Since 2026-11-08 the site is Cloudflare static assets plus a small Worker
 * (cloudflare/worker.ts), and the Worker cannot load the niche databases —
 * they are tens of MB. So the ranking the old route handler computed per
 * request is computed here once per niche at build time, and the Worker only
 * formats the SVG. Same rules as before: a venue with trust_score <= 0 gets
 * no badge, and a Bangkok venue's claim is scoped to the first named area
 * that lists it.
 *
 * Shape: { [slug]: [name, rating | null, rank, total, scopeLabel, trust] }
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return NICHES.map((n) => ({ niche: n.slug }));
}

type Row = [string, number | null, number, number, string, number];

export async function GET(_req: Request, { params }: { params: Promise<{ niche: string }> }) {
  const { niche } = await params;
  const db = await loadNicheDb(niche as NicheSlug);
  const qualifying = qualifyingNichePlaces(niche, db.places);
  const rankOf = new Map(qualifying.map((p, i) => [p.slug, i + 1]));
  const areaLists = AREAS.map((area) => ({ area, list: placesInArea(area, niche, db.places).map((p) => p.slug) }));

  const out: Record<string, Row> = {};
  for (const place of db.places) {
    if (!place.slug || place.trust_score <= 0 || out[place.slug]) continue;
    let label = "Thailand";
    let rank = rankOf.get(place.slug) ?? 0;
    let total = qualifying.length;
    if (place.city === "Bangkok") {
      for (const { area, list } of areaLists) {
        const idx = list.indexOf(place.slug);
        if (idx >= 0) {
          label = area.label;
          rank = idx + 1;
          total = list.length;
          break;
        }
      }
    }
    out[place.slug] = [place.name, place.rating ?? null, rank, total, label, place.trust_score];
  }

  return new Response(JSON.stringify(out), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
