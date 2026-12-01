import { allProducts, parseVolumeMl } from "./data";
import type { Product } from "./types";

// Face sunscreens, picked from the catalogue by what the product NAME states.
// There is no "category" field in master_db, so SPF/PA come only from the label
// text — a product whose name does not print an SPF number is left out rather
// than guessed.

const NOT_FACE = /\b(body|after\s*sun|lip|hair|cushion|foundation|primer|bb\s*cream|cc\s*(cream|primer)?|concealer|powder|spray)\b|#|ตัว/i;
const OILY_ACNE = /acne|oil|matte|dry\s*touch|blemish|sebum|pore|สิว/i;

export type Sunscreen = {
  p: Product;
  spf: number;
  pa: string | null;
  score: number;
  ml: number | null;
  oilyAcne: boolean;
};

/** Same score the product page badge shows: total_score of its first concern seed. */
export function badgeScore(p: Product): number {
  const seeds = p.concern_seeds as unknown;
  const concern = Array.isArray(seeds)
    ? String(seeds[0] ?? "acne")
    : String(seeds || "").split("|")[0] || "acne";
  return Math.round(p.total_score?.[concern as keyof typeof p.total_score] ?? 0);
}

export function parseSpf(name: string): number | null {
  const m = /spf\s*(\d{2})/i.exec(name);
  return m ? parseInt(m[1], 10) : null;
}

export function parsePa(name: string): string | null {
  const m = /PA\s*(\+{1,4})/i.exec(name);
  return m ? `PA${m[1]}` : null;
}

export function isFaceSunscreen(p: Product): boolean {
  if (p.makeup_category) return false;
  if (!p.price_thb || p.price_thb <= 0) return false;
  const spf = parseSpf(p.name);
  if (spf == null || spf < 30) return false;
  if (NOT_FACE.test(p.name)) return false;
  const ml = parseVolumeMl(p.volume) ?? parseVolumeMl(p.name);
  if (ml != null && ml > 100) return false;
  return true;
}

let cache: Sunscreen[] | null = null;

/** All face sunscreens with a score, best first (ties: more reviews first). */
export function faceSunscreens(): Sunscreen[] {
  if (cache) return cache;
  cache = allProducts()
    .filter(isFaceSunscreen)
    .map((p) => {
      const seeds = Array.isArray(p.concern_seeds) ? (p.concern_seeds as string[]) : [];
      return {
        p,
        spf: parseSpf(p.name)!,
        pa: parsePa(p.name),
        score: badgeScore(p),
        ml: parseVolumeMl(p.volume) ?? parseVolumeMl(p.name),
        oilyAcne: OILY_ACNE.test(p.name) || seeds.includes("acne") || seeds.includes("oilcontrol"),
      };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || (b.p.konvy_review_count ?? 0) - (a.p.konvy_review_count ?? 0));
  return cache;
}
