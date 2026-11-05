import master from "@/data/master_db.json";
import ingredientDb from "@/data/ingredient_db.json";
import type { MasterDb, Product, RankingEntry, IngredientEntry } from "./types";
import { slugify, productSlug, productIdFromSlug } from "./format";
import { CONCERNS, type Concern } from "./quiz-config";
import { productTypeKey } from "./thai-names";

const db = master as unknown as MasterDb;
const ingDb = ingredientDb as unknown as Record<string, IngredientEntry>;

// Re-exported for existing server-side callers of "@/lib/data" — the
// canonical, client-safe definitions live in ./format and ./quiz-config
// so "use client" components can import just these without pulling in
// the 8.6MB master_db.json bundled here.
export { CONCERNS, type Concern, productSlug, productIdFromSlug };

export const generatedAt = () => db.generated_at;
export const allProducts = (): Product[] => Object.values(db.products);
export const getProduct = (id: string): Product | undefined => db.products[id];
export const getRanking = (concern: string): RankingEntry[] => db.rankings[concern] ?? [];

/** Oral-supplement ranking for a concern — scored on labelled dose, not just
 * presence of an active. See scoring.oral_ingredient_score. Empty when the
 * concern has no supplement with a parseable single-active dose. */
export const getOralRanking = (concern: string): RankingEntry[] =>
  db.oral_rankings?.[concern] ?? [];

/** Categories with a live ranking page. A category only appears here once the
 * pipeline finds >=8 listings to build a price median from — see
 * build_master_db.py's med_by_makeup_cat. */
export const MAKEUP_CATEGORIES = Object.keys(db.makeup_rankings ?? {});

export const getMakeupRanking = (category: string): RankingEntry[] =>
  db.makeup_rankings?.[category] ?? [];

export const MAKEUP_CATEGORY_META: Record<string, { th: string; en: string; emoji: string }> = {
  concealer:  { th: "คอนซีลเลอร์",     en: "Concealer",  emoji: "🩹" },
  cushion:    { th: "คุชชั่น",         en: "Cushion",    emoji: "💧" },
  foundation: { th: "รองพื้น",         en: "Foundation", emoji: "🎨" },
  powder:     { th: "แป้ง",            en: "Powder",     emoji: "🌸" },
};

export const allIngredients = (): [string, IngredientEntry][] => Object.entries(ingDb);
export const ingredientSlug = (inci: string) => slugify(inci);

export const brandSlug = (brand: string) => slugify(brand);

// slugify() keeps Thai characters (see lib/format.ts), so a brand like
// "Chaonang เจ้านาง" produces a slug that travels the wire percent-encoded.
// Next.js hands the route param over still encoded, and re-running slugify on
// "chaonang-%E0%B9%80..." turns every % and hex digit into a separator — the
// comparison could never match, so /th/brand/chaonang-เจ้านาง 404'd even though
// it was listed in sitemap.xml. Compare against the decoded form too.
// (The product route dodged this because productIdFromSlug only reads the
// trailing numeric id and never round-trips the brand text.)
export const brandFromSlug = (slug: string): string | undefined => {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // Malformed %-sequence — fall back to the raw value.
  }
  return allBrands().find((b) => {
    const s = slugify(b);
    return s === slug || s === decoded;
  });
};

export function allBrands(): string[] {
  const counts: Record<string, number> = {};
  for (const p of allProducts()) {
    counts[p.brand] = (counts[p.brand] ?? 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([b]) => b);
}

export function brandProducts(brand: string): Product[] {
  return allProducts()
    .filter((p) => p.brand === brand)
    .sort((a, b) => {
      const aMax = Math.max(...Object.values(a.total_score));
      const bMax = Math.max(...Object.values(b.total_score));
      return bMax - aMax;
    });
}

export function brandStats(brand: string): {
  count: number;
  avgScore: number;
  minPrice: number;
  maxPrice: number;
  concerns: string[];
} {
  const products = brandProducts(brand);
  if (!products.length) return { count: 0, avgScore: 0, minPrice: 0, maxPrice: 0, concerns: [] };
  const prices = products.filter((p) => p.price_thb > 0).map((p) => p.price_thb);
  const allScores = products.flatMap((p) => Object.values(p.total_score));
  const concernSet = new Set<string>();
  for (const p of products) {
    const seeds = p.concern_seeds;
    const arr = Array.isArray(seeds) ? seeds : String(seeds).split("|").map((s) => s.trim());
    for (const c of arr) if (c) concernSet.add(c);
  }
  return {
    count: products.length,
    avgScore: allScores.length ? allScores.reduce((s, v) => s + v, 0) / allScores.length : 0,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    concerns: [...concernSet].filter((c) => CONCERNS.includes(c as Concern)),
  };
}
export function getIngredient(slug: string): (IngredientEntry & { inci: string }) | undefined {
  for (const [inci, e] of Object.entries(ingDb)) {
    if (slugify(inci) === slug) return { inci, ...e };
  }
  return undefined;
}
export function productsWithIngredient(inci: string): Product[] {
  return allProducts().filter((p) => p.ingredient_analysis.some((a) => a.inci === inci));
}

const QUESTION_MARKERS = ["ไหม", "หรือ", "ยังไง", "อย่างไร", "?", "ดีกว่า", "ตัวไหน"];

/**
 * Pantip snippets (across all products) that mention this ingredient by any
 * of its known Thai/English names. These are real forum text, not authored
 * Q&A — snippets containing a question marker are surfaced first since
 * they read most naturally as "what people are actually asking". Deduped
 * by topic_id so the same thread doesn't appear twice.
 */
export function pantipMentionsForIngredient(
  ing: IngredientEntry & { inci: string },
  limit = 5
): { text: string; topicId: string; author?: string; productName: string }[] {
  const needles = [ing.th_name, ing.en_name, ing.inci, ...(ing.alt_th_names ?? []), ...(ing.aliases ?? [])]
    .filter(Boolean)
    .map((s) => s.toLowerCase());
  if (needles.length === 0) return [];

  const seen = new Set<string>();
  const hits: { text: string; topicId: string; author?: string; productName: string; isQuestion: boolean }[] = [];

  for (const p of allProducts()) {
    for (const s of p.pantip?.snippets ?? []) {
      const lower = s.text.toLowerCase();
      if (!needles.some((n) => lower.includes(n))) continue;
      // One card per Pantip thread — different products can carry different
      // excerpt windows from the same topic_id, which reads as a near-duplicate.
      if (seen.has(s.topic_id)) continue;
      seen.add(s.topic_id);
      hits.push({
        text: s.text,
        topicId: s.topic_id,
        author: s.author,
        productName: p.name,
        isQuestion: QUESTION_MARKERS.some((m) => s.text.includes(m)),
      });
    }
  }

  hits.sort((a, b) => Number(b.isQuestion) - Number(a.isQuestion));
  return hits.slice(0, limit).map((h) => ({
    text: h.text,
    topicId: h.topicId,
    author: h.author,
    productName: h.productName,
  }));
}

// concern_efficacy scores each concern 0-3; 0 means "not effective for this",
// not "unknown" or "applicable" — callers must filter it out, not just take
// every key, or they'll assert efficacy the data explicitly says is zero.
// ---------------------------------------------------------------------------
// Price position — how this product's ฿/ml compares to others of the same form
// ---------------------------------------------------------------------------

/** "30ml" | "100 g" | "2pcs" -> millilitres (grams treated as ml). */
export function parseVolumeMl(volume: string | undefined): number | null {
  if (!volume) return null;
  const m = /([\d.]+)\s*(ml|g)\b/i.exec(volume);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function pricePerMl(p: Product): number | null {
  const ml = parseVolumeMl(p.volume);
  if (!ml || !p.price_thb) return null;
  return p.price_thb / ml;
}

let peerCache: Map<string, number[]> | null = null;

function peerPricesPerMl(typeKey: string): number[] {
  if (!peerCache) {
    peerCache = new Map();
    for (const q of allProducts()) {
      const k = productTypeKey(q.name);
      const v = pricePerMl(q);
      if (!k || v === null) continue;
      const arr = peerCache.get(k);
      if (arr) arr.push(v);
      else peerCache.set(k, [v]);
    }
    for (const arr of peerCache.values()) arr.sort((a, b) => a - b);
  }
  return peerCache.get(typeKey) ?? [];
}

/**
 * Where this product sits on price among products of the *same form*.
 *
 * The peer group is per form on purpose. An earlier ranking compared every
 * product against one catalogue-wide ฿/ml median, which is how a 400ml body
 * lotion ended up beating serums on "value" — a 400ml tub is always cheaper
 * per ml than a 30ml serum without being better value at all.
 *
 * Returns null when the volume is unparseable (68 products carry no volume) or
 * when the form has too few peers for a median to mean anything.
 */
export function pricePosition(p: Product): {
  perMl: number;
  medianPerMl: number;
  cheaperThanPct: number;
  peerCount: number;
} | null {
  const key = productTypeKey(p.name);
  const perMl = pricePerMl(p);
  if (!key || perMl === null) return null;
  const peers = peerPricesPerMl(key);
  if (peers.length < 8) return null;
  const median = peers[Math.floor(peers.length / 2)];
  const cheaperThan = peers.filter((v) => v > perMl).length;
  return {
    perMl,
    medianPerMl: median,
    cheaperThanPct: Math.round((cheaperThan / peers.length) * 100),
    peerCount: peers.length,
  };
}

export function effectiveConcerns(concernEfficacy: Record<string, number> | undefined): { concern: Concern; score: number }[] {
  return Object.entries(concernEfficacy ?? {})
    .filter(([c, score]) => score > 0 && CONCERNS.includes(c as Concern))
    .map(([c, score]) => ({ concern: c as Concern, score }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Returns products from the same concern ranking that are cheaper than `p`
 * and not much worse in score (within 10 points). Excludes `p` itself.
 * Sorted by total_score[concern] descending, capped to `limit`.
 */
export function cheaperAlternatives(p: Product, concern: string, limit = 4): Product[] {
  const ranking = getRanking(concern);
  const pScore = p.total_score[concern] ?? 0;
  const pPrice = p.price_thb;
  if (pPrice <= 0) return [];
  return ranking
    .map((r) => getProduct(r.product_id))
    .filter((q): q is Product =>
      q !== undefined &&
      q.product_id !== p.product_id &&
      q.price_thb > 0 &&
      q.price_thb < pPrice &&
      (q.total_score[concern] ?? 0) >= pScore - 10
    )
    .sort((a, b) => (b.total_score[concern] ?? 0) - (a.total_score[concern] ?? 0))
    .slice(0, limit);
}

/**
 * Returns products from the same concern ranking that share at least one
 * matched active ingredient INCI with `p`. If fewer than `limit` are found,
 * fills with nearest-ranked products in that concern. Excludes `p`.
 * Sorted by (shared ingredient count desc, then total_score desc), capped to `limit`.
 */
export function similarProducts(p: Product, concern: string, limit = 4): Product[] {
  const ranking = getRanking(concern);
  const pIncis = new Set(p.ingredient_analysis.map((a) => a.inci));

  const withShared: { product: Product; shared: number }[] = [];
  const others: Product[] = [];

  for (const r of ranking) {
    const q = getProduct(r.product_id);
    if (!q || q.product_id === p.product_id) continue;
    const sharedCount = q.ingredient_analysis.filter((a) => pIncis.has(a.inci)).length;
    if (sharedCount > 0) {
      withShared.push({ product: q, shared: sharedCount });
    } else {
      others.push(q);
    }
  }

  withShared.sort((a, b) => {
    if (b.shared !== a.shared) return b.shared - a.shared;
    return (b.product.total_score[concern] ?? 0) - (a.product.total_score[concern] ?? 0);
  });

  const result = withShared.map((x) => x.product);

  if (result.length < limit) {
    // Fill with nearest-ranked products (others already in ranking order)
    for (const q of others) {
      if (result.length >= limit) break;
      result.push(q);
    }
  }

  return result.slice(0, limit);
}

// ---------------------------------------------------------------------------
// Internal helper: test whether a product belongs to a concern pool.
// concern_seeds may be a string ("|"-joined or single), or a string[].
// ---------------------------------------------------------------------------
function productHasConcern(p: Product, concern: string): boolean {
  const seeds = p.concern_seeds;
  if (Array.isArray(seeds)) {
    return seeds.includes(concern);
  }
  // string — could be "|"-joined or a bare value. Guarded the same way as
  // brandStats() below: concern_seeds is typed as string here, but this reads
  // straight from JSON, and a product missing the field entirely would be
  // `undefined` at runtime despite the type — .split() on that throws.
  return String(seeds ?? "").split("|").map((s) => s.trim()).includes(concern);
}

// ---------------------------------------------------------------------------
// Curation helpers — power discovery strips (Our Picks / Bestsellers / Most Loved)
// ---------------------------------------------------------------------------

/**
 * Top-scored products for a concern: the highest total_score[concern] products
 * (top of getRanking(concern) resolved to Product objects). Capped to `limit`.
 * Only includes products whose concern_seeds actually matches the concern,
 * preventing misclassified pipeline entries from surfacing in the picks strip.
 */
export function topPicks(concern: string, limit = 8): Product[] {
  return getRanking(concern)
    .map((r) => getProduct(r.product_id))
    .filter((p): p is Product => p !== undefined && productHasConcern(p, concern))
    .slice(0, limit);
}

/**
 * Keep the first (best-sorted) product of each variant_key, so a 40ml tube and
 * its 7ml sachet don't take two slots of the same strip. Mirrors the collapse
 * the pipeline applies to the score rankings (cosmetics/concern_fit.py).
 */
function oneVariantEach(sorted: Product[]): Product[] {
  const seen = new Set<string>();
  return sorted.filter((p) => {
    const k = p.variant_key ?? p.product_id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Products in the concern pool sorted by sold_count descending.
 * Concern pool = products whose concern_seeds includes the concern.
 * Falls back to all products if the pool is empty.
 * Capped to `limit`.
 */
export function bestSellers(concern: string, limit = 8): Product[] {
  let pool = allProducts().filter((p) => productHasConcern(p, concern));
  if (pool.length === 0) pool = allProducts();
  return oneVariantEach(pool.slice().sort((a, b) => b.sold_count - a.sold_count)).slice(0, limit);
}

/**
 * Products in the concern pool with konvy_review_count >= 20, sorted by
 * konvy_review_count desc then konvy_rating desc.
 * If fewer than `limit` meet the threshold, fills with next highest review_count.
 * Capped to `limit`.
 */
export function mostLoved(concern: string, limit = 8): Product[] {
  let pool = allProducts().filter((p) => productHasConcern(p, concern));
  if (pool.length === 0) pool = allProducts();

  const sorted = oneVariantEach(pool.slice().sort((a, b) => {
    if (b.konvy_review_count !== a.konvy_review_count)
      return b.konvy_review_count - a.konvy_review_count;
    return b.konvy_rating - a.konvy_rating;
  }));

  const qualified = sorted.filter((p) => p.konvy_review_count >= 20);
  if (qualified.length >= limit) return qualified.slice(0, limit);

  // Fill shortfall from the rest of the sorted pool (already ordered by review_count desc)
  const qualifiedIds = new Set(qualified.map((p) => p.product_id));
  const fill = sorted.filter((p) => !qualifiedIds.has(p.product_id));
  return [...qualified, ...fill].slice(0, limit);
}

/**
 * Products with discount_pct >= minDiscount, sorted by discount_pct desc.
 * For a "hot deals" strip on the homepage.
 */
export function hotDeals(minDiscount = 30, limit = 10): Product[] {
  return allProducts()
    .filter((p) => (p.discount_pct ?? 0) >= minDiscount && p.price_thb > 0)
    .sort((a, b) => (b.discount_pct ?? 0) - (a.discount_pct ?? 0))
    .slice(0, limit);
}

/**
 * Site-wide aggregate stats for homepage trust signals.
 */
export function siteStats(): { products: number; reviews: number; sold: number } {
  const products = allProducts();
  return {
    products: products.length,
    reviews: products.reduce((s, p) => s + (Number(p.konvy_review_count) || 0), 0),
    sold: products.reduce((s, p) => s + (Number(p.sold_count) || 0), 0),
  };
}

/**
 * Across ALL products, sorted by sold_count descending.
 * For the homepage trending strip. Capped to `limit`.
 */
export function bestSellersAllConcerns(limit = 8): Product[] {
  return oneVariantEach(allProducts().slice().sort((a, b) => b.sold_count - a.sold_count)).slice(0, limit);
}

/**
 * Top ingredients for a concern from the ingredient DB, sorted by efficacy desc.
 * Returns entries with efficacy >= minEfficacy, enriched with product count.
 */
export function topIngredientsForConcern(
  concern: string,
  limit = 6,
  minEfficacy = 2
): {
  inci: string;
  th_name: string;
  en_name: string;
  mechanism_th: string;
  mechanism_en: string;
  efficacy: number;
  slug: string;
  productCount: number;
}[] {
  const products = allProducts();
  return Object.entries(ingDb)
    .filter(([, e]) => (e.concern_efficacy[concern] ?? 0) >= minEfficacy)
    .sort(([, a], [, b]) => (b.concern_efficacy[concern] ?? 0) - (a.concern_efficacy[concern] ?? 0))
    .slice(0, limit)
    .map(([inci, e]) => ({
      inci,
      th_name: e.th_name,
      en_name: e.en_name,
      mechanism_th: e.mechanism_th,
      mechanism_en: e.mechanism_en,
      efficacy: e.concern_efficacy[concern] ?? 0,
      slug: ingredientSlug(inci),
      productCount: products.filter((p) =>
        p.ingredient_analysis.some((a) => a.inci === inci)
      ).length,
    }));
}

/**
 * Returns key ingredient explainer entries for `p` in the given concern,
 * filtered to those with concern_efficacy[concern] > 0, enriched from the
 * ingredient DB. Sorted by efficacy desc, capped to `limit`.
 */
export function keyIngredients(
  p: Product,
  concern: string,
  limit = 5
): {
  inci: string;
  th_name: string;
  en_name: string;
  mechanism_th: string;
  mechanism_en: string;
  efficacy: number;
  slug: string;
}[] {
  return p.ingredient_analysis
    .map((a) => {
      const efficacy = a.concern_efficacy[concern] ?? 0;
      if (efficacy <= 0) return null;
      const entry = getIngredient(ingredientSlug(a.inci));
      if (!entry) return null;
      return {
        inci: a.inci,
        th_name: entry.th_name,
        en_name: entry.en_name,
        mechanism_th: entry.mechanism_th,
        mechanism_en: entry.mechanism_en,
        efficacy,
        slug: ingredientSlug(a.inci),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.efficacy - a.efficacy)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Filter pages — SEO-optimised sub-pages per concern
// ---------------------------------------------------------------------------

function ingrText(p: Product): string {
  if (Array.isArray(p.ingredients)) return p.ingredients.join(" ").toLowerCase();
  return String(p.ingredients ?? "").toLowerCase();
}

function hasIngredientFn(keywords: string[]) {
  return (p: Product) =>
    keywords.some(
      (k) =>
        p.ingredient_analysis.some((a) => a.inci.toLowerCase().includes(k.toLowerCase())) ||
        ingrText(p).includes(k.toLowerCase())
    );
}

// Ingredient filters are decided by the pipeline (ingredient_filters, see
// cosmetics/concern_fit.py). The substring fallback below is only for a
// master_db.json built before that field existed. It matched anywhere in the
// list, which is how a snail gel with trace retinyl palmitate led "With
// Retinol" and an acne mask with vitamin C at #22 of 30 led "With Vitamin C".
function pipelineFilter(slug: string, fallback: (p: Product) => boolean) {
  return (p: Product) =>
    Array.isArray(p.ingredient_filters) ? p.ingredient_filters.includes(slug) : fallback(p);
}

function isFragranceFree(p: Product): boolean {
  const flags = ["parfum", "fragrance"];
  const ia = p.ingredient_analysis;
  const raw = ingrText(p);
  if (!ia.length && !raw) return false;
  return !flags.some(
    (f) => ia.some((a) => a.inci.toLowerCase().includes(f)) || raw.includes(f)
  );
}

export interface FilterConfig {
  slug: string;
  th: string;
  en: string;
  emoji: string;
  apply: (p: Product) => boolean;
}

export const FILTER_CONFIGS: FilterConfig[] = [
  { slug: "under-300",      th: "ราคา ฿300 ลงมา",    en: "Under ฿300",           emoji: "💰", apply: (p) => p.price_thb > 0 && p.price_thb < 300 },
  { slug: "under-500",      th: "ราคา ฿500 ลงมา",    en: "Under ฿500",           emoji: "💰", apply: (p) => p.price_thb > 0 && p.price_thb < 500 },
  { slug: "under-1000",     th: "ราคา ฿1,000 ลงมา",  en: "Under ฿1,000",         emoji: "💰", apply: (p) => p.price_thb > 0 && p.price_thb < 1000 },
  { slug: "fragrance-free", th: "ไม่มีน้ำหอม",       en: "Fragrance-free",       emoji: "🌿", apply: pipelineFilter("fragrance-free", isFragranceFree) },
  { slug: "niacinamide",    th: "มีไนอาซินาไมด์",    en: "With Niacinamide",     emoji: "✨", apply: pipelineFilter("niacinamide", hasIngredientFn(["niacinamide"])) },
  { slug: "salicylic-acid", th: "มีซาลิไซลิกแอซิด", en: "With Salicylic Acid",  emoji: "🔬", apply: pipelineFilter("salicylic-acid", hasIngredientFn(["salicylic acid", "salicylate"])) },
  { slug: "vitamin-c",      th: "มีวิตามินซี",        en: "With Vitamin C",       emoji: "🍊", apply: pipelineFilter("vitamin-c", hasIngredientFn(["ascorbic acid", "ascorbyl", "vitamin c"])) },
  { slug: "retinol",        th: "มีเรตินอล",         en: "With Retinol",         emoji: "⚡", apply: pipelineFilter("retinol", hasIngredientFn(["retinol", "retinyl", "retinal"])) },
  { slug: "hyaluronic-acid",th: "มีไฮยาลูโรนิก",    en: "With Hyaluronic Acid", emoji: "💧", apply: pipelineFilter("hyaluronic-acid", hasIngredientFn(["hyaluronic acid", "hyaluronate"])) },
  { slug: "serum",          th: "เซรั่ม",            en: "Serum",                emoji: "🧴", apply: (p) => /serum/i.test(p.name) },
  { slug: "moisturizer",    th: "ครีม/มอยส์เจอไรเซอร์", en: "Cream / Moisturizer", emoji: "🫙", apply: (p) => /(moisturi[sz]|cream|lotion|gel cream)/i.test(p.name) },
  { slug: "toner",          th: "โทนเนอร์",          en: "Toner / Essence",      emoji: "💦", apply: (p) => /toner|essence|mist/i.test(p.name) },
  { slug: "cleanser",       th: "คลีนเซอร์/เจลล้างหน้า", en: "Cleanser",         emoji: "🧼", apply: (p) => /cleans|facial wash|foam|face wash/i.test(p.name) },
];

export { CONCERN_FILTER_SLUGS } from "./concern-filters";

export function getFilter(slug: string): FilterConfig | undefined {
  return FILTER_CONFIGS.find((f) => f.slug === slug);
}

export function filterRanking(concern: string, filterSlug: string): Product[] {
  const config = getFilter(filterSlug);
  if (!config) return [];
  return getRanking(concern)
    .map((e) => getProduct(e.product_id))
    .filter((p): p is Product => p != null)
    .filter(config.apply);
}
