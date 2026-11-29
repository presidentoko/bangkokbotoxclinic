/**
 * Score a pasted INCI list the same way the catalogue is scored.
 *
 * This is a port of cosmetics/ingredients.py (match), cosmetics/concern_fit.py
 * (1% line, position weight, sensitive irritants) and scoring.ingredient_score.
 * lib/__tests__/ingredient-check.test.ts re-scores every catalogued product with
 * an ingredient list and requires the same numbers, so the two cannot drift
 * apart silently. Change the Python and this file together.
 *
 * Only the ingredient axis is computed: a pasted list carries no star rating
 * and no price, so there is no review or value score and no overall rank.
 */

export const CONCERN_KEYS = ["acne", "whitening", "antiaging", "pores", "oilcontrol", "sensitive"] as const;
export type ConcernKey = (typeof CONCERN_KEYS)[number];

/** The slice of ingredient_db.json the scorer needs (the page passes this to the client). */
export interface CheckDbEntry {
  inci: string;
  th_name: string;
  en_name: string;
  aliases: string[];
  role: string;
  concern_efficacy: Record<string, number>;
  safety_flags: string[];
}

export interface Matched {
  inci: string;
  th_name: string;
  en_name: string;
  role: string;
  concern_efficacy: Record<string, number>;
  safety_flags: string[];
  position: number;
}

const EFFICACY_CAP = 4.5;
export const FLAG_PENALTY = 6;
const BASE = 10;
const STACK_WEIGHTS = [1.0, 0.5, 0.25];
const BELOW_LINE_WEIGHT = 0.5;

const LOW_DOSE_ACTIVES = new Set([
  "Retinol", "Retinaldehyde", "Adapalene", "Adenosine", "Salicylic Acid",
  "Hyaluronic Acid", "Ceramide NP", "Bakuchiol", "Madecassoside",
  "Asiaticoside", "Palmitoyl Tripeptide-1", "Palmitoyl Tetrapeptide-7",
  "Acetyl Hexapeptide-8", "Copper Tripeptide-1",
]);

const ONE_PCT_MARKERS =
  /^(phenoxyethanol|chlorphenesin|methylparaben|propylparaben|ethylparaben|butylparaben|sodium benzoate|potassium sorbate|benzyl alcohol|ethylhexylglycerin|disodium edta|tetrasodium edta|trisodium edta|edta|xanthan gum|carbomer|parfum|fragrance|perfume|aroma|dmdm hydantoin|caprylhydroxamic acid|sodium dehydroacetate|dehydroacetic acid)\b/i;

const SENSITIVE_AVOID =
  /^(parfum|fragrance|aroma|perfume|alcohol denat|sd alcohol|benzoyl peroxide|adapalene|salicylic acid|glycolic acid|retinol|retinal|menthol|melaleuca alternifolia)/i;

const FRAGRANCE = /^(parfum|fragrance|aroma|perfume)\b|\bfragrance\b/i;

export const norm = (s: string): string => (s ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean).join(" ");

export function onePctLine(raw: string[]): number {
  for (let i = 0; i < raw.length; i++) if (ONE_PCT_MARKERS.test(norm(raw[i]))) return i;
  return Math.max(6, Math.floor(raw.length / 2));
}

export function positionWeight(inci: string, position: number | null | undefined, line: number): number {
  if (position == null || position < line || LOW_DOSE_ACTIVES.has(inci)) return 1.0;
  return BELOW_LINE_WEIGHT;
}

export function aliasIndex(db: CheckDbEntry[]): Map<string, CheckDbEntry> {
  const idx = new Map<string, CheckDbEntry>();
  for (const e of db) {
    for (const k of [e.inci, e.en_name, ...(e.aliases ?? [])]) {
      const n = norm(k);
      if (n) idx.set(n, e);
    }
  }
  return idx;
}

/** Port of ingredients.match: order-preserving, deduped, position = index in the list. */
export function matchList(raw: string[], idx: Map<string, CheckDbEntry>): Matched[] {
  const out: Matched[] = [];
  const seen = new Set<string>();
  raw.forEach((r, pos) => {
    const e = idx.get(norm(r));
    if (e && !seen.has(e.inci)) {
      seen.add(e.inci);
      out.push({
        inci: e.inci, th_name: e.th_name, en_name: e.en_name, role: e.role,
        concern_efficacy: e.concern_efficacy, safety_flags: e.safety_flags, position: pos,
      });
    }
  });
  return out;
}

export function ingredientScore(analysis: Matched[], concern: string, line: number | null): number {
  const effs: number[] = [];
  for (const a of analysis) {
    let e = a.concern_efficacy[concern] ?? 0;
    if (e <= 0) continue;
    if (line !== null) e *= positionWeight(a.inci, a.position, line);
    effs.push(e);
  }
  effs.sort((x, y) => y - x);
  const stacked = effs.slice(0, STACK_WEIGHTS.length).reduce((s, e, i) => s + STACK_WEIGHTS[i] * e, 0);
  const reward = (Math.min(stacked, EFFICACY_CAP) / EFFICACY_CAP) * (100 - BASE);
  const flags = new Set<string>();
  for (const a of analysis) for (const f of a.safety_flags ?? []) flags.add(f);
  const penalty = FLAG_PENALTY * flags.size;
  return Math.max(0, Math.min(100, BASE + reward - penalty));
}

/**
 * Turn what a person pastes from a bottle into one ingredient per entry.
 * Labels come as "Ingredients: Aqua (Water), Niacinamide 5%, Parfum*." or
 * one-per-line, sometimes joined by bullets or pipes.
 */
export function parseInci(text: string): string[] {
  const body = (text ?? "")
    .replace(/^\s*(ingredients?|inci|ส่วนผสม|ส่วนประกอบ)\s*[:：]/i, "")
    .replace(/\r/g, "");
  // A comma between two digits is part of a name ("1,2-Hexanediol") or a decimal
  // ("Niacinamide 2,5%"), not a separator. Splitting there shifted every later position.
  return body
    .replace(/(\d)\s*,\s*(?=\d)/g, "$1\u0000")
    .split(/[,;\n|•·、，]+/)
    .map((s) => s.replace(/\u0000/g, ","))
    .map((s) => s.replace(/[*†‡]+/g, "").replace(/\.\s*$/, "").trim())
    .filter(Boolean);
}

/** Names to try for one pasted entry: as written, then without a % tail, then each side of "(...)" and "/". */
function candidates(entry: string): string[] {
  const out = [entry];
  const noPct = entry.replace(/\s*\(?\d+(?:[.,]\d+)?\s*%\)?\s*/g, " ").trim();
  if (noPct && noPct !== entry) out.push(noPct);
  const paren = noPct.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (paren) out.push(paren[1].trim(), paren[2].trim());
  if (noPct.includes("/")) out.push(...noPct.split("/").map((s) => s.trim()));
  return out.filter(Boolean);
}

export interface CheckResult {
  entries: string[];
  matched: Matched[];
  /** Entries the curated dictionary did not recognise. */
  unmatched: string[];
  scores: Record<ConcernKey, number>;
  line: number;
  /** Matched actives sitting after the 1% line that do not work at low dose. */
  belowLine: string[];
  hasFragrance: boolean;
  irritantForSensitive: boolean;
  flags: string[];
}

export function checkInci(text: string, db: CheckDbEntry[]): CheckResult {
  const entries = parseInci(text);
  const idx = aliasIndex(db);
  // Resolve each pasted entry to the first spelling the dictionary knows, so the
  // 1% line and positions are computed over the list as it was written.
  const resolved = entries.map((e) => candidates(e).find((c) => idx.has(norm(c))) ?? e);
  const matched = matchList(resolved, idx);
  const hit = new Set(matched.map((m) => m.position));
  const unmatched = entries.filter((_, i) => !hit.has(i) && !idx.has(norm(resolved[i])));
  const line = onePctLine(resolved);
  const scores = Object.fromEntries(
    CONCERN_KEYS.map((c) => [c, ingredientScore(matched, c, resolved.length ? line : null)])
  ) as Record<ConcernKey, number>;
  const flags = [...new Set(matched.flatMap((m) => m.safety_flags ?? []))];
  const belowLine = matched
    .filter((m) => m.role === "active" && m.position >= line && !LOW_DOSE_ACTIVES.has(m.inci))
    .map((m) => m.inci);
  return {
    entries, matched, unmatched, scores, line, belowLine, flags,
    hasFragrance: resolved.some((x) => FRAGRANCE.test(norm(x))),
    irritantForSensitive: resolved.some((x) => SENSITIVE_AVOID.test(norm(x))),
  };
}
