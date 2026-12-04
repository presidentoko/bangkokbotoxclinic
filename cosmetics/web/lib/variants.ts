import { allProducts } from "./data";
import type { Product } from "./types";

// The same product sold in several sizes gets one page per size, and those
// pages are near-copies. They all canonicalise to one representative size.

/** A bundle is never the representative while a single unit exists. */
const PACK = /\bx\s*\d+|\d\s*x\s*\d|แพ็ค|twin pack|free!|\+\s*refill/i;

function groupKey(p: Product): string | null {
  if (!p.variant_key || !(p.konvy_review_count > 0)) return null;
  // The pipeline's variant_key treats "mini" as a size word, but Mini Buds are
  // a differently shaped bud, not a smaller pack.
  return /mini buds/i.test(p.name) ? `${p.variant_key}|mini-buds` : p.variant_key;
}

function repFirst(a: Product, b: Product): number {
  return (
    Number(PACK.test(a.name)) - Number(PACK.test(b.name)) ||
    b.konvy_review_count - a.konvy_review_count ||
    a.product_id.localeCompare(b.product_id)
  );
}

let cache: Map<string, Product[]> | null = null;

function groupMap(): Map<string, Product[]> {
  if (cache) return cache;
  const all = new Map<string, Product[]>();
  for (const p of allProducts()) {
    const k = groupKey(p);
    if (!k) continue;
    const list = all.get(k);
    if (list) list.push(p);
    else all.set(k, [p]);
  }
  cache = new Map(
    [...all].filter(([, g]) => g.length > 1).map(([k, g]) => [k, g.sort(repFirst)])
  );
  return cache;
}

/** Every size group, representative first. */
export const sizeGroups = (): Product[][] => [...groupMap().values()];

function groupOf(p: Product): Product[] | undefined {
  const k = groupKey(p);
  return k ? groupMap().get(k) : undefined;
}

export const canonicalVariant = (p: Product): Product => groupOf(p)?.[0] ?? p;

export const otherSizes = (p: Product): Product[] =>
  (groupOf(p) ?? []).filter((q) => q.product_id !== p.product_id);
