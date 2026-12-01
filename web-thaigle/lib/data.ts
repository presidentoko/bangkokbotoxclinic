// master_db.json 로딩 + 필터링 헬퍼.

import { promises as fs } from "node:fs";
import path from "node:path";
import type { MasterDb, Restaurant } from "./types";
import { reliableTrend } from "./ratingChange";
import { inferBangkokDistrict } from "./districtInfer";

const DATA_PATH = path.join(process.cwd(), "data", "master_db.json");

let _cache: MasterDb | null = null;

export async function loadMasterDb(): Promise<MasterDb> {
  if (_cache) return _cache;
  const raw = await fs.readFile(DATA_PATH, "utf-8");
  const db = JSON.parse(raw) as MasterDb;
  for (const r of db.restaurants) {
    // Round once, here. trust_score is fractional in 2,873 of 3,269 rows and
    // was printed raw in the lists ("Trust 87.3") while TrustDonut rendered
    // Math.round of the same number ("87") a few hundred pixels away on the
    // same page. One value, one rounding.
    r.trust_score = Math.round(Math.max(0, Math.min(100, r.trust_score)));
    // The build labels a trend on any sample size; one rule, applied once,
    // so no badge can disagree with the rating-changes page (lib/ratingChange.ts).
    if (r.rating_trend) r.rating_trend.trend = reliableTrend(r.rating_trend);
    // 596 Bangkok rows came without a district and were all listed under
    // "Other Areas"; their addresses name it (lib/districtInfer.ts). Listing
    // and display only — venue URLs come from slug-map.json and stay put.
    // Three rows were cut mid-character by the scraper and print "�" (one
    // address also has a Maps feature id glued on after it). Cut addresses at
    // the break; drop the stray character from review text.
    if (r.address?.includes("�")) r.address = r.address.split("�")[0].trim();
    for (const rv of [...(r.sample_reviews_en ?? []), ...(r.sample_reviews_th ?? [])]) {
      if (rv.text?.includes("�")) rv.text = rv.text.replace(/�/g, "");
    }
    if (!r.district && r.city === "bangkok") r.district = inferBangkokDistrict(r.address?.replace(/\s+/g, " ")) ?? "";
    // 2026-11-22 감사: 구글맵 주소 아이콘 글리프(U+E0C8)+개행이 식당 3,255장의 JSON-LD
    // streetAddress·본문에 그대로 나갔다. 읽는 지점에서 한 번 정리한다.
    if (r.address) r.address = r.address.replace(/[-]/g, "").replace(/\s+/g, " ").trim();
  }
  _cache = db;
  return _cache;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function filterByCuisine(restaurants: Restaurant[], cuisine: string): Restaurant[] {
  return restaurants.filter((r) => isListable(r) && r.cuisines.includes(cuisine));
}

export function filterByDistrict(
  restaurants: Restaurant[], district: string, city?: string
): Restaurant[] {
  return restaurants.filter((r) => isListable(r) && r.district === district && (!city || r.city === city));
}

export function filterByCity(restaurants: Restaurant[], city: string): Restaurant[] {
  return restaurants.filter((r) => isListable(r) && r.city === city);
}

const NON_FOOD_TYPES = [
  "shopping mall", "shopping centre", "department store", "supermarket",
  "tourist attraction", "amusement park", "trampoline park",
];

export function isFood(r: Restaurant): boolean {
  const cat = (r.primary_type || "").toLowerCase();
  return !NON_FOOD_TYPES.some((t) => cat.includes(t));
}

/**
 * Permanently-closed venues, per Google. Temporarily-closed ones deliberately
 * stay: they reopen, and the detail page warns about it.
 */
export function isOpen(r: Restaurant): boolean {
  return !/^Permanently closed$/i.test((r.business_status || "").trim());
}

/**
 * Whether a venue belongs in a ranked list at all.
 *
 * isFood existed and nothing in the restaurant tree called it, so
 * /restaurants/cuisine/halal opened with "Central Pinklao" — a shopping
 * centre — at #1 of 103, and a trampoline park had a full restaurant page.
 * business_status was read only by the listing card, never by the ranking,
 * so a permanently-closed venue could hold a Trust Score of 92 on a hub.
 * Both gates belong at the same place: the point where a list is built.
 */
export function isListable(r: Restaurant): boolean {
  return isFood(r) && isOpen(r);
}

export function topByTrust(restaurants: Restaurant[], n: number): Restaurant[] {
  return [...restaurants].filter(isFood).sort((a, b) => b.trust_score - a.trust_score).slice(0, n);
}

export function getRestaurantById(restaurants: Restaurant[], id: string): Restaurant | undefined {
  return restaurants.find((r) => r.id === id);
}
