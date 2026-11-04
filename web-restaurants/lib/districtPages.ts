import type { Restaurant } from "./types";
import { platformFlag, platformGap, type PlatformRow } from "./insights";
import { filterByDistrict } from "./data";

export type Kind = "overrated" | "locals";

export const OVERRATED_MIN_ROWS = 3; // fewer than 3 significant splits in a district -> no page
export const LOCALS_MIN_ROWS = 5;
export const LOCAL_MIN_RATING = 4.0;
export const LOCAL_MIN_N = 50; // Wongnai raters

export type LocalRow = {
  r: Restaurant;
  local: number;
  localN: number;
  google: number | null;
  googleN: number;
  foreignShare: number | null; // only with 20+ text reviews
};

export function overratedRows(rs: Restaurant[]): PlatformRow[] {
  return platformGap(rs).googleHigher;
}

export function localRows(rs: Restaurant[]): LocalRow[] {
  const out: LocalRow[] = [];
  for (const r of rs) {
    const lr = r.local_rating;
    if (!lr || lr.rating < LOCAL_MIN_RATING || lr.rating_count < LOCAL_MIN_N) continue;
    const f = platformFlag(r);
    if (f && f.gap > 0) continue; // Google-only love is not "local favourite"
    const l = r.insights?.lang;
    out.push({
      r,
      local: lr.rating,
      localN: lr.rating_count,
      google: r.rating ?? null,
      googleN: r.total_reviews ?? 0,
      foreignShare: l && l.th_n + l.foreign_n >= 20 ? l.foreign_n / (l.th_n + l.foreign_n) : null,
    });
  }
  out.sort((a, b) => b.local - a.local || b.localN - a.localN);
  return out;
}

export function qualifyingDistricts(restaurants: Restaurant[], districts: string[], kind: Kind): string[] {
  return districts.filter((d) => {
    const rs = filterByDistrict(restaurants, d);
    return kind === "overrated" ? overratedRows(rs).length >= OVERRATED_MIN_ROWS : localRows(rs).length >= LOCALS_MIN_ROWS;
  });
}
