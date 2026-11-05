import { describe, it, expect } from "vitest";
import { CONCERNS, CONCERN_FILTER_SLUGS, getRanking, getProduct, filterRanking, bestSellers, mostLoved, bestSellersAllConcerns } from "../data";
import type { Product } from "../types";

// Regression guard for the 2026-11-05 concern-fit rebuild (cosmetics/concern_fit.py).
// Before it, one acne sheet mask led anti-aging, whitening and sensitive at once,
// a snail gel with trace retinyl palmitate led "With Retinol", and one sunscreen
// in two sizes took two slots of the same list.

const top = (concern: string, n = 10): Product[] =>
  getRanking(concern)
    .slice(0, n)
    .map((e) => getProduct(e.product_id))
    .filter((p): p is Product => !!p);

const sizeless = (p: Product) =>
  p.name
    .toLowerCase()
    .replace(/\d+(?:[.,]\d+)?\s*(ml|g|pcs?|sheets?|tablets?|capsules?)\b/g, "")
    .replace(/\(.*?\)|\[.*?\]|sachet|mini|refill/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

describe("concern fit", () => {
  it("never ranks a product named only for acne in anti-aging or whitening", () => {
    // Named for both ("Bright Complete Anti-Acne Booster") is a legitimate fit.
    const alsoNamedFor: Record<string, RegExp> = {
      antiaging: /aging|ageing|wrinkle|firm|lift|retin|peptide|collagen|youth/i,
      whitening: /whiten|white|bright|glow|aura|dark\s*spot|melasma|vit(amin)?\s*c\b|gluta/i,
    };
    for (const c of ["antiaging", "whitening"]) {
      for (const p of top(c, 30)) {
        const acneOnly = /\bacne\b/i.test(p.name) && !alsoNamedFor[c].test(p.name);
        expect(acneOnly, `${p.name} in ${c}`).toBe(false);
      }
    }
  });

  it("keeps fragrance out of the sensitive-skin list", () => {
    for (const p of top("sensitive", 30)) {
      expect(p.ingredient_filters ?? [], p.name).toContain("fragrance-free");
    }
  });

  it("gives each product one slot per list regardless of size", () => {
    for (const c of CONCERNS) {
      const keys = top(c, 20).map((p) => `${p.brand.toLowerCase()}|${sizeless(p)}`);
      expect(new Set(keys).size, c).toBe(keys.length);
    }
  });

  it("gives each product one slot in the bestseller and most-loved strips", () => {
    const strips = [bestSellersAllConcerns(20), ...CONCERNS.flatMap((c) => [bestSellers(c, 20), mostLoved(c, 20)])];
    for (const s of strips) {
      const keys = s.map((p) => p.variant_key ?? p.product_id);
      expect(new Set(keys).size, s.map((p) => p.name).join(" | ")).toBe(keys.length);
    }
  });

  it("only lists products under 'With Retinol' that carry a retinoid", () => {
    for (const p of filterRanking("antiaging", "retinol").slice(0, 10)) {
      const inci = (Array.isArray(p.ingredients) ? p.ingredients.join("|") : p.ingredients).toLowerCase();
      expect(/retinol|retinal|retinoate|retinyl/.test(inci), p.name).toBe(true);
      expect(/retinol|retinal|retinoate/.test(inci) || /retin/i.test(p.name), p.name).toBe(true);
    }
  });

  it("keeps every published concern x filter page above its 3-product floor", () => {
    for (const c of CONCERNS) {
      for (const f of CONCERN_FILTER_SLUGS[c] ?? []) {
        expect(filterRanking(c, f).length, `${c}/${f}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
