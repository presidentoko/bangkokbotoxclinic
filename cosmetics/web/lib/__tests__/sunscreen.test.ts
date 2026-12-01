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

import { onePerProduct, parseSpfLabel } from "../sunscreen";
describe("sunscreen display", () => {
  it("keeps the plus in SPF50+", () => {
    expect(parseSpfLabel("X SPF50+ PA++++")).toBe("SPF50+");
    expect(parseSpfLabel("X SPF 30 PA+++")).toBe("SPF30");
  });
  it("lists each product once across sizes", () => {
    const u = onePerProduct(faceSunscreens());
    const srichandAcne = u.filter((s) => /Srichand Sunlution Acne Care/i.test(s.p.name));
    expect(srichandAcne.length).toBe(1);
    expect(new Set(u.map((s) => s.key)).size).toBe(u.length);
  });
  it("flags moisturisers that merely carry an SPF", () => {
    const cerave = faceSunscreens().find((s) => /CeraVe Facial Moisturising Lotion/i.test(s.p.name));
    expect(cerave?.skincareWithSpf).toBe(true);
    const sri = faceSunscreens().find((s) => /Srichand Sunlution/i.test(s.p.name));
    expect(sri?.skincareWithSpf).toBe(false);
  });
});
