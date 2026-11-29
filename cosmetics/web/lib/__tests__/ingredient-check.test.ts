import { describe, it, expect } from "vitest";
import master from "../../data/master_db.json";
import ingredientDb from "../../data/ingredient_db.json";
import {
  CONCERN_KEYS,
  aliasIndex,
  checkInci,
  ingredientScore,
  matchList,
  onePctLine,
  parseInci,
  type CheckDbEntry,
} from "../ingredient-check";

const DB: CheckDbEntry[] = Object.entries(
  ingredientDb as Record<string, Omit<CheckDbEntry, "inci"> & { en_name?: string; aliases?: string[] }>
).map(([inci, e]) => ({
  inci,
  th_name: e.th_name ?? "",
  en_name: e.en_name ?? "",
  aliases: e.aliases ?? [],
  role: e.role,
  concern_efficacy: e.concern_efficacy,
  safety_flags: e.safety_flags,
}));

type P = {
  ingredients?: string | string[];
  ingredient_score?: Record<string, number>;
  form?: string;
  makeup_category?: string | null;
};
const raw = master as unknown as { products?: Record<string, P> | P[] };
const products: P[] = Array.isArray(raw.products)
  ? raw.products
  : Object.values((raw.products ?? (master as unknown as Record<string, P>)) as Record<string, P>);

// Topical, non-makeup products with an ingredient list are scored by exactly the
// path the paste tool re-implements (build_master_db.py: ingredients.match +
// concern_fit.one_pct_line + scoring.ingredient_score).
const scored = products.filter(
  (p) => p.ingredients && p.ingredient_score && p.form !== "oral" && !p.makeup_category
);

describe("ingredient-check parity with the catalogue scorer", () => {
  it("has products to compare against", () => {
    expect(scored.length).toBeGreaterThan(500);
  });

  it("reproduces every catalogued ingredient_score", () => {
    const idx = aliasIndex(DB);
    let bad = 0;
    const examples: string[] = [];
    for (const p of scored) {
      const list = Array.isArray(p.ingredients)
        ? p.ingredients
        : String(p.ingredients).split("|").filter(Boolean);
      const matched = matchList(list, idx);
      const line = onePctLine(list);
      for (const c of CONCERN_KEYS) {
        const got = ingredientScore(matched, c, line);
        const want = p.ingredient_score![c];
        if (Math.abs(got - want) > 0.011) {
          bad++;
          if (examples.length < 5) examples.push(`${c}: got ${got} want ${want}`);
        }
      }
    }
    expect(bad, examples.join(" | ")).toBe(0);
  });
});

describe("pasting a label", () => {
  it("splits a typical label into entries", () => {
    expect(parseInci("Ingredients: Aqua (Water), Niacinamide 5%, Parfum*.")).toEqual([
      "Aqua (Water)",
      "Niacinamide 5%",
      "Parfum",
    ]);
    expect(parseInci("Aqua\nGlycerin\nNiacinamide")).toHaveLength(3);
  });

  it("keeps commas between digits inside a name or decimal", () => {
    expect(parseInci("Aqua, 1,2-Hexanediol, Niacinamide 2,5%, Glycerin")).toEqual([
      "Aqua",
      "1,2-Hexanediol",
      "Niacinamide 2,5%",
      "Glycerin",
    ]);
    expect(parseInci("Aqua,1,2-Hexanediol,Glycerin")).toHaveLength(3);
  });

  it("recognises an active written with a percentage and scores it", () => {
    const r = checkInci("Aqua, Glycerin, Niacinamide 5%, Phenoxyethanol, Parfum", DB);
    expect(r.matched.map((m) => m.inci)).toContain("Niacinamide");
    expect(r.scores.whitening).toBeGreaterThan(r.scores.sensitive - 1);
    expect(r.hasFragrance).toBe(true);
    expect(r.line).toBe(3);
  });

  it("counts an active listed after the 1% line at reduced weight", () => {
    const high = checkInci("Aqua, Glycerin, Niacinamide, Phenoxyethanol, Parfum", DB);
    const low = checkInci("Aqua, Glycerin, Phenoxyethanol, Parfum, Niacinamide", DB);
    expect(low.scores.whitening).toBeLessThan(high.scores.whitening);
  });

  it("returns the base score for a list with no known actives", () => {
    const r = checkInci("Aqua, Mineral Oil, Dimethicone", DB);
    // Fillers may be in the dictionary, but none of them carries a concern efficacy.
    const efficacious = r.matched.filter((m) => Object.values(m.concern_efficacy).some((v) => v > 0));
    expect(efficacious).toEqual([]);
    for (const c of CONCERN_KEYS) expect(r.scores[c]).toBe(10);
  });

  it("handles an empty paste", () => {
    const r = checkInci("   ", DB);
    expect(r.entries).toEqual([]);
    expect(r.matched).toEqual([]);
  });
});
