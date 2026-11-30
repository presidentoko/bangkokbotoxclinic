import { describe, it, expect } from "vitest";
import { comparePairs, comparePairsFor } from "../compare-pairs";
import { generateStaticParams } from "../../app/[locale]/compare/[slugs]/page";
import { STATIC_LOCALES } from "../i18n";

describe("compare pairs", () => {
  it("the route builds exactly the pairs the product pages link to", () => {
    const pairs = comparePairs();
    expect(pairs.length).toBeGreaterThan(0);
    expect(generateStaticParams()).toHaveLength(pairs.length * STATIC_LOCALES.length);
  });

  it("every pair is linked from both of its products", () => {
    for (const [a, b] of comparePairs()) {
      expect(comparePairsFor(a)).toContainEqual([a, b]);
      expect(comparePairsFor(b)).toContainEqual([a, b]);
    }
  });
});
