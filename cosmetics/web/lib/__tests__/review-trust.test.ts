import { describe, it, expect } from "vitest";
import { allProducts } from "../data";
import { starBase, starVsIngredients, trustRows, MIN_REVIEWS } from "../review-trust";

// The trust block must state facts and sources, never call a review or a seller
// fake (we hold no review text), and must not turn missing data into a warning.

const opts = { stale: true, priceLabelTh: "ราคา ณ 3 มิ.ย. 2026", priceLabelEn: "Price as of 3 Jun 2026" };

describe("review trust", () => {
  it("counts the star base from the catalogue", () => {
    const b = starBase();
    expect(b.rated).toBeGreaterThan(100);
    expect(b.high).toBeLessThanOrEqual(b.rated);
    expect(b.pctHigh).toBe(Math.round((b.high / b.rated) * 100));
  });

  it("splits highly rated products into checkable and uncheckable", () => {
    const s = starVsIngredients();
    expect(s.noList + s.assessable).toBe(s.highlyRated);
    expect(s.noRelevantActive).toBeLessThanOrEqual(s.assessable);
  });

  it("never accuses anyone and never calls a product's data a warning when absent", () => {
    const ban = /ปลอม|โกง|ไม่น่าเชื่อถือ|fake|fraud|scam|counterfeit seller/i;
    for (const p of allProducts().slice(0, 400)) {
      for (const r of trustRows(p, opts)) {
        // the price row may mention "counterfeit"-adjacent advice but not label the product
        expect(ban.test(r.th.replace(/ให้ตรวจเลขจดแจ้ง อย\./, "")), `${p.name} ${r.key}`).toBe(false);
        expect(ban.test(r.en.replace(/check the FDA notification number/i, "")), `${p.name} ${r.key}`).toBe(false);
      }
    }
  });

  it("says 'not found' (neutral) when Pantip has nothing, never a negative tone", () => {
    const p = allProducts().find((x) => !x.pantip || !x.pantip.mention_count)!;
    const row = trustRows(p, opts).find((r) => r.key === "independent")!;
    expect(row.tone).toBe("neutral");
  });

  it("does not compare a thin average with the field", () => {
    const p = allProducts().find((x) => x.konvy_review_count > 0 && x.konvy_review_count < MIN_REVIEWS)!;
    const row = trustRows(p, opts).find((r) => r.key === "stars")!;
    expect(row.tone).toBe("note");
    expect(row.th).not.toMatch(/%/);
  });

  it("dates every price it prints", () => {
    const p = allProducts().find((x) => x.price_thb > 0)!;
    const row = trustRows(p, opts).find((r) => r.key === "price")!;
    expect(row.th).toContain("3 มิ.ย. 2026");
    expect(row.en).toContain("3 Jun 2026");
  });
});
