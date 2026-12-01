import { describe, it, expect } from "vitest";
import { faceSunscreens, parseSpf, parsePa, isFaceSunscreen } from "../sunscreen";
import { allProducts } from "../data";

describe("sunscreen selection", () => {
  it("parses SPF and PA only from what the label prints", () => {
    expect(parseSpf("Srichand Sunlution SPF50+ PA++++ 40ml")).toBe(50);
    expect(parseSpf("Moisturiser 50ml")).toBeNull();
    expect(parsePa("X SPF50+/PA++++ 40g")).toBe("PA++++");
    expect(parsePa("X SPF50")).toBeNull();
  });

  it("keeps face sunscreens and drops body, makeup and after-sun", () => {
    const list = faceSunscreens();
    expect(list.length).toBeGreaterThanOrEqual(20);
    for (const s of list) {
      expect(s.spf).toBeGreaterThanOrEqual(30);
      expect(s.p.makeup_category).toBeFalsy();
      expect(s.p.name).not.toMatch(/body|after sun|cushion|foundation/i);
      expect(s.score).toBeGreaterThan(0);
    }
    for (let i = 1; i < list.length; i++) expect(list[i - 1].score).toBeGreaterThanOrEqual(list[i].score);
  });

  it("never lists a product whose name has no SPF number", () => {
    const noSpf = allProducts().filter((p) => !/spf\s*\d/i.test(p.name));
    expect(noSpf.some(isFaceSunscreen)).toBe(false);
  });
});
