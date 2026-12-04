import { describe, it, expect, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: <T,>(fn: T) => fn,
  revalidateTag: () => {},
}));

import sitemap from "../../app/sitemap";
import { generateMetadata } from "../../app/[locale]/product/[slug]/page";
import { allProducts, productSlug } from "../data";
import { canonicalVariant, otherSizes, sizeGroups } from "../variants";

const BASE = "https://bangkokfillers.com";
const meta = (locale: string, slug: string) =>
  generateMetadata({ params: Promise.resolve({ locale, slug }) });

describe("size variants", () => {
  const groups = sizeGroups();

  it("only groups reviewed products, at least two per group", () => {
    expect(groups.length).toBeGreaterThan(100);
    for (const g of groups) {
      expect(g.length).toBeGreaterThan(1);
      for (const p of g) expect(p.konvy_review_count).toBeGreaterThan(0);
    }
  });

  it("picks one representative per group, never a multipack when a single exists", () => {
    const pack = /\bx\s*\d+|\d\s*x\s*\d|แพ็ค|twin pack|free!|\+\s*refill/i;
    for (const g of groups) {
      const rep = canonicalVariant(g[0]);
      for (const p of g) expect(canonicalVariant(p).product_id).toBe(rep.product_id);
      if (g.some((p) => !pack.test(p.name))) expect(rep.name).not.toMatch(pack);
    }
  });

  it("keeps mini cotton buds apart from regular ones", () => {
    for (const g of groups) {
      expect(new Set(g.map((p) => /mini buds/i.test(p.name))).size).toBe(1);
    }
  });

  it("canonicalises a variant to the representative in the same locale, without hreflang", async () => {
    const g = groups[0];
    const rep = canonicalVariant(g[0]);
    const other = g.find((p) => p.product_id !== rep.product_id)!;
    for (const l of ["th", "en"]) {
      const m = await meta(l, productSlug(other));
      expect(m.alternates?.canonical).toBe(`${BASE}/${l}/product/${productSlug(rep)}`);
      expect(m.alternates?.languages).toBeUndefined();
      const r = await meta(l, productSlug(rep));
      expect(r.alternates?.canonical).toBe(`${BASE}/${l}/product/${productSlug(rep)}`);
      expect(r.alternates?.languages).toBeDefined();
    }
    expect(otherSizes(other).map((p) => p.product_id)).toContain(rep.product_id);
    expect(otherSizes(other).map((p) => p.product_id)).not.toContain(other.product_id);
  });

  it("leaves a product without variants alone", () => {
    const grouped = new Set(groups.flat().map((p) => p.product_id));
    const solo = allProducts().find((p) => !grouped.has(p.product_id))!;
    expect(canonicalVariant(solo)).toBe(solo);
    expect(otherSizes(solo)).toEqual([]);
  });

  it("does not submit canonicalised variants in the sitemap", async () => {
    const urls = new Set((await sitemap()).map((e) => e.url));
    for (const g of groups) {
      const rep = canonicalVariant(g[0]);
      for (const p of g) {
        expect(urls.has(`${BASE}/th/product/${productSlug(p)}`)).toBe(p === rep);
      }
    }
  });
});
