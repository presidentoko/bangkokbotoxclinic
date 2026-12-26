// "When was the data on this page last collected?" — one place for the
// visible "Updated YYYY-MM-DD", JSON-LD dateModified and sitemap lastmod.
//
// Sources, newest wins:
//   - master_db.generated_at  (Google reviews / ratings / Trust Score ingest)
//   - providers/*.json generated_at, only for courses that have a scraped offer
// Never the build time: a build date would claim every page changed every deploy.

import { offersForCourse } from "./providers";

/** YYYY-MM-DD of an ISO timestamp, or "" when unparseable. */
export function ymd(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** Latest data timestamp (ISO) behind one course. */
export function courseDataIso(dbGeneratedAt: string, courseId: string): string {
  let best = dbGeneratedAt;
  for (const o of offersForCourse(courseId)) {
    if (o.scrapedAt && o.scrapedAt > best) best = o.scrapedAt;
  }
  return best;
}

/** Latest data timestamp (ISO) behind a set of courses (list / city / compare pages). */
export function setDataIso(dbGeneratedAt: string, courseIds: Iterable<string>): string {
  let best = dbGeneratedAt;
  for (const id of courseIds) {
    const t = courseDataIso(dbGeneratedAt, id);
    if (t > best) best = t;
  }
  return best;
}

/**
 * Title that fits in `max` chars once the layout template "%s | Brand" is applied.
 * Tries each candidate (longest first) with the brand, then without it (absolute).
 * Candidates are whole phrases, so nothing is cut mid-word.
 */
export function fitTitle(
  candidates: string[],
  brand = process.env.NEXT_PUBLIC_BRAND || "Thailand Golf Guide",
  max = 60,
): string | { absolute: string } {
  for (const c of candidates) {
    if (`${c} | ${brand}`.length <= max) return c;
  }
  for (const c of candidates) {
    if (c.length <= max) return { absolute: c };
  }
  return { absolute: candidates[candidates.length - 1] };
}

/** Trim a description to <= max chars at a word boundary, adding "…". */
export function fitDescription(s: string, max = 160): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:·—-]+$/, "")}…`;
}

/**
 * Title with automatic shorter fallbacks: the full phrase first, then the part
 * before " — " / ": " / " (", so the page title stays <= 60 chars with the brand.
 * Whole phrases only; nothing is cut mid-word.
 */
export function autoTitle(t: string): string | { absolute: string } {
  const c = [t];
  for (const sep of [" — ", ": ", " ("]) {
    const i = t.indexOf(sep);
    if (i > 15) c.push(t.slice(0, i).trim());
  }
  const uniq = c.filter((x, i) => c.indexOf(x) === i);
  const fit = fitTitle(uniq);
  // fitTitle falls back to the shortest candidate even if still long; keep the
  // full title instead of a stub when nothing fits.
  const shortest = uniq.reduce((a, b) => (b.length < a.length ? b : a), uniq[0]);
  if (typeof fit === "object" && fit.absolute.length > 60 && shortest.length > 60) return { absolute: t };
  return fit;
}
