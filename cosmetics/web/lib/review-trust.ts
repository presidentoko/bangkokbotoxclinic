import { CONCERNS, allProducts, getRanking } from "@/lib/data";
import { hasIngredientEvidence } from "@/lib/scoreCoverage";
import type { Product } from "@/lib/types";

/**
 * What a star rating can and cannot tell a shopper, counted from the catalogue.
 *
 * Why this exists (2026-11-10): Thai consumer groups are warning about fake
 * marketplace reviews, and the honest thing a ranking site can say is that
 * stars alone do not separate products. Every figure here is computed at build
 * time from master_db.json; none is copied by hand (see scoreCoverage.ts for
 * why). The pages that print these numbers must also print the rule below.
 *
 * What the numbers rest on, and do not:
 *  - The ratings are Konvy's, scraped June 2026 (Konvy is WAF-blocked since,
 *    so they are not refreshed). `asOf` carries that date.
 *  - We hold no review TEXT for Konvy (review_summary.count is 0 on every
 *    row), so nothing here can say a review is fake. We can only say what the
 *    rating distribution looks like and whether a product's ingredient list
 *    explains its stars.
 *  - A missing Pantip mention is NOT evidence against a product: our Pantip
 *    scrape only covers search hits. It is shown as "not found", never as a
 *    warning.
 *
 * MIN_REVIEWS is the floor below which an average is not worth comparing.
 */

export const MIN_REVIEWS = 20;
export const HIGH_STAR = 4.8;
export const MANY_REVIEWS = 50;
/** A best-concern ingredient score below this means no relevant active found. */
export const NO_ACTIVE_BELOW = 40;
/** From here the ingredient list is a strong fit for at least one concern. */
export const STRONG_FROM = 70;

/** Products that appear in at least one topical concern ranking. */
function rankedSkincare(): Product[] {
  const ids = new Set<string>();
  for (const c of CONCERNS) for (const e of getRanking(c)) ids.add(e.product_id);
  return allProducts().filter((p) => ids.has(p.product_id));
}

export function bestIngredientScore(p: Pick<Product, "ingredient_score">): number {
  const v = Object.values(p.ingredient_score ?? {}).filter((x) => Number.isFinite(x));
  return v.length ? Math.max(...v) : 0;
}

export interface StarBase {
  /** Ranked products with at least MIN_REVIEWS reviews. */
  rated: number;
  /** ...of which rated HIGH_STAR or more. */
  high: number;
  pctHigh: number;
  /** ...of which rated below 4.5 (the lowest rating in the whole catalogue is rare). */
  below45: number;
  /** Oldest and newest scrape date among those rows. */
  asOfFrom: string | null;
  asOfTo: string | null;
  /** The scrape date most of those rows share — what "collected" should mean in prose. */
  asOfMain: string | null;
}

let _base: StarBase | null = null;

export function starBase(): StarBase {
  if (_base) return _base;
  const rated = rankedSkincare().filter((p) => (p.konvy_review_count ?? 0) >= MIN_REVIEWS);
  const high = rated.filter((p) => p.konvy_rating >= HIGH_STAR).length;
  const below45 = rated.filter((p) => p.konvy_rating < 4.5).length;
  const dates = rated
    .map((p) => String(p.fetched_at ?? "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const tally = new Map<string, number>();
  for (const d of dates) tally.set(d, (tally.get(d) ?? 0) + 1);
  const main = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  _base = {
    rated: rated.length,
    high,
    pctHigh: rated.length ? Math.round((high / rated.length) * 100) : 0,
    below45,
    asOfFrom: dates[0] ?? null,
    asOfTo: dates[dates.length - 1] ?? null,
    asOfMain: main,
  };
  return _base;
}

export interface StarVsIngredients {
  /** Ranked, >= MANY_REVIEWS reviews, >= HIGH_STAR. */
  highlyRated: number;
  /** ...with no ingredient list at all, so there is nothing to check the stars against. */
  noList: number;
  /** ...with an ingredient list. */
  assessable: number;
  /** ...of which no relevant active was found for any concern (many are not
   *  active-led products at all: cotton pads, cleansing water). Not a fraud signal. */
  noRelevantActive: number;
}

let _svi: StarVsIngredients | null = null;

export function starVsIngredients(): StarVsIngredients {
  if (_svi) return _svi;
  const hi = rankedSkincare().filter(
    (p) => (p.konvy_review_count ?? 0) >= MANY_REVIEWS && p.konvy_rating >= HIGH_STAR,
  );
  const withList = hi.filter(hasIngredientEvidence);
  _svi = {
    highlyRated: hi.length,
    noList: hi.length - withList.length,
    assessable: withList.length,
    noRelevantActive: withList.filter((p) => bestIngredientScore(p) < NO_ACTIVE_BELOW).length,
  };
  return _svi;
}

export type TrustRow = {
  key: "stars" | "ingredients" | "independent" | "price";
  tone: "ok" | "note" | "neutral";
  th: string;
  en: string;
};

/**
 * The per-product rows. Each states a fact and its source, never a verdict on
 * the product or the seller.
 */
export function trustRows(p: Product, opts: { stale: boolean; priceLabelTh: string | null; priceLabelEn: string | null }): TrustRow[] {
  const base = starBase();
  const rows: TrustRow[] = [];
  const n = p.konvy_review_count ?? 0;

  if (n >= MIN_REVIEWS) {
    rows.push({
      key: "stars",
      tone: "neutral",
      th: `ดาว ${p.konvy_rating.toFixed(1)} จาก ${n.toLocaleString("en-US")} รีวิว (Konvy) — แต่สินค้าในหมวดที่มีรีวิว ${MIN_REVIEWS} ขึ้นไป ${base.pctHigh}% ได้ ${HIGH_STAR} ดาวขึ้นไปอยู่แล้ว ดาวอย่างเดียวจึงแยกสินค้าไม่ออก`,
      en: `${p.konvy_rating.toFixed(1)} stars from ${n.toLocaleString("en-US")} reviews (Konvy) — but ${base.pctHigh}% of products with ${MIN_REVIEWS}+ reviews score ${HIGH_STAR}+ anyway, so stars alone do not separate products.`,
    });
  } else if (n > 0) {
    rows.push({
      key: "stars",
      tone: "note",
      th: `มีรีวิวเพียง ${n} รายการ (Konvy) ค่าเฉลี่ยดาวยังน้อยเกินกว่าจะเอามาเทียบกับสินค้าอื่น`,
      en: `Only ${n} reviews on Konvy — too few for the star average to be compared with other products.`,
    });
  }

  if (hasIngredientEvidence(p)) {
    const best = Math.round(bestIngredientScore(p));
    const strong = best >= STRONG_FROM;
    const some = best >= NO_ACTIVE_BELOW;
    rows.push({
      key: "ingredients",
      tone: strong ? "ok" : "note",
      th: strong
        ? `ส่วนผสมสอดคล้องกับปัญหาผิวที่สินค้านี้เหมาะที่สุด (${best}/100) — เราอ่านรายการส่วนผสมจริง ไม่ได้ดูแค่ชื่อบนขวด`
        : some
          ? `ส่วนผสมสอดคล้องกับปัญหาผิวที่สินค้านี้เหมาะที่สุดเพียงบางส่วน (${best}/100)`
          : `ไม่พบสารออกฤทธิ์ที่เกี่ยวกับปัญหาผิวใดเด่นชัดในรายการส่วนผสม (${best}/100) ดาวจึงไม่ได้มาจากสารออกฤทธิ์ อาจมาจากความรู้สึกตอนใช้ ราคา หรือแบรนด์`,
      en: strong
        ? `Its ingredients line up well with the skin concern it suits best (${best}/100) — we read the real list, not the name on the bottle.`
        : some
          ? `Its ingredients line up only partly with the skin concern it suits best (${best}/100).`
          : `No active that stands out for any skin concern was found in the ingredient list (${best}/100), so the stars do not come from actives — they may reflect feel, price or brand.`,
    });
  } else {
    rows.push({
      key: "ingredients",
      tone: "note",
      th: "เรายังไม่มีรายการส่วนผสมของสินค้านี้ จึงตรวจไม่ได้ว่าดาวสอดคล้องกับส่วนผสมหรือไม่",
      en: "We do not hold this product's ingredient list, so we cannot check the stars against it.",
    });
  }

  const m = p.pantip?.mention_count ?? 0;
  if (m > 0) {
    rows.push({
      key: "independent",
      tone: "ok",
      th: `พบการพูดถึงใน Pantip ${m} ครั้ง ใน ${p.pantip?.thread_count ?? 0} กระทู้ — เป็นแหล่งที่ไม่ใช่หน้าขายสินค้า`,
      en: `Mentioned ${m} times across ${p.pantip?.thread_count ?? 0} Pantip threads — a source that is not a store page.`,
    });
  } else {
    rows.push({
      key: "independent",
      tone: "neutral",
      th: "ยังไม่พบการพูดถึงใน Pantip จากการค้นของเรา (ไม่ได้แปลว่าสินค้าไม่ดี เราค้นได้เฉพาะบางกระทู้)",
      en: "Not found on Pantip in our search (this does not mean the product is bad — we only reach some threads).",
    });
  }

  if (p.price_thb > 0) {
    const whenTh = opts.priceLabelTh ?? "ไม่ทราบวันที่";
    const whenEn = opts.priceLabelEn ?? "date unknown";
    const staleTh = opts.stale ? " ราคานี้เก็บไว้นานแล้ว ราคาจริงตอนนี้อาจต่างออกไป" : "";
    const staleEn = opts.stale ? " This price is old; today's price may differ." : "";
    rows.push({
      key: "price",
      tone: "neutral",
      th: `ราคาที่ Konvy ฿${p.price_thb.toLocaleString("en-US")} (${whenTh}).${staleTh} ถ้าเจอที่อื่นถูกกว่านี้มากผิดปกติ ให้ตรวจเลขจดแจ้ง อย. และผู้ขายก่อนซื้อ`,
      en: `Konvy price ฿${p.price_thb.toLocaleString("en-US")} (${whenEn}).${staleEn} If you see it far cheaper elsewhere, check the FDA notification number and the seller before buying.`,
    });
  }
  return rows;
}
