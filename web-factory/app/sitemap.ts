import type { MetadataRoute } from "next";
import { isRealEstateSlug } from "@/lib/estates";
import { OEM_VERTICALS } from "@/lib/oemVerticals";
import { loadMasterDb } from "@/lib/data";
import { districtsForBuild, suppliersInDistrict } from "@/lib/districts";
import { BEST_FOR } from "@/lib/bestFor";
import { CATEGORY_LABELS } from "@/lib/types";
import { GUIDES } from "@/lib/guides";
import { GUIDES_KO } from "@/lib/guides_ko";
import { GUIDES_TH } from "@/lib/guides_th";
import { POSTS } from "@/lib/posts";
import { POSTS_KO } from "@/lib/posts_ko";
import { POSTS_TH } from "@/lib/posts_th";
import { citySlugFromDisplay } from "@/lib/cityNorm";
import { TH_CATEGORY_VALID, TH_CITY_VALID } from "@/lib/thBuildSets";
import { liveSmeOem } from "@/lib/smeOemTh";
import { inSitemap } from "@/lib/supplierTier";
import { MIN_CITY_CATEGORY_SUPPLIERS_TH, cityCategoryPairs } from "@/lib/cityCategory";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://thaisupplyhub.com";
const CATEGORIES = Object.keys(CATEGORY_LABELS);

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await loadMasterDb();
  const seenCities = new Set<string>();
  const cities = Object.keys(db.city_counts)
    .map((k) => citySlugFromDisplay(k))
    .filter((slug) => {
      if (!slug || seenCities.has(slug)) return false;
      seenCities.add(slug);
      return true;
    });
  const updated = new Date(db.generated_at);

  const items: MetadataRoute.Sitemap = [
    { url: SITE, lastModified: updated, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE}/ko`, lastModified: updated, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/th`, lastModified: updated, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/about`, lastModified: updated, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/trust-score`, lastModified: updated, changeFrequency: "monthly", priority: 0.55 },
    { url: `${SITE}/data`, lastModified: updated, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE}/ko/about`, lastModified: updated, changeFrequency: "monthly", priority: 0.55 },
    { url: `${SITE}/th/about`, lastModified: updated, changeFrequency: "monthly", priority: 0.55 },
    { url: `${SITE}/contact`, lastModified: updated, changeFrequency: "monthly", priority: 0.5 },
    // 광고주·광고 네트워크가 계약 전에 확인하는 페이지다. 색인되어 있어야
    // "이 사이트는 정책이 있는 곳" 으로 읽힌다.
    { url: `${SITE}/privacy`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/terms`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/for-suppliers`, lastModified: updated, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/ko/for-suppliers`, lastModified: updated, changeFrequency: "monthly", priority: 0.65 },
    { url: `${SITE}/th/for-suppliers`, lastModified: updated, changeFrequency: "monthly", priority: 0.65 },
    { url: `${SITE}/for-buyers`, lastModified: updated, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/ko/for-buyers`, lastModified: updated, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE}/th/for-buyers`, lastModified: updated, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/guide`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 },
    { url: `${SITE}/ko/guide`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/th/guide`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/blog`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 },
    { url: `${SITE}/ko/blog`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/th/blog`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/community`, lastModified: updated, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE}/community/pantip`, lastModified: updated, changeFrequency: "weekly", priority: 0.55 },
    { url: `${SITE}/community/naver`, lastModified: updated, changeFrequency: "weekly", priority: 0.55 },
    { url: `${SITE}/community/youtube`, lastModified: updated, changeFrequency: "weekly", priority: 0.55 },
    { url: `${SITE}/community/cafe`, lastModified: updated, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE}/community/reddit`, lastModified: updated, changeFrequency: "weekly", priority: 0.5 },
  ];

  for (const p of POSTS) {
    items.push({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(p.updated ?? p.published), changeFrequency: "monthly", priority: 0.8 });
  }
  for (const p of POSTS_KO) {
    items.push({ url: `${SITE}/ko/blog/${p.slug}`, lastModified: new Date(p.updated ?? p.published), changeFrequency: "monthly", priority: 0.78 });
  }
  for (const p of POSTS_TH) {
    items.push({ url: `${SITE}/th/blog/${p.slug}`, lastModified: new Date(p.updated ?? p.published), changeFrequency: "monthly", priority: 0.78 });
  }

  for (const g of GUIDES) {
    items.push({ url: `${SITE}/guide/${g.slug}`, lastModified: new Date(g.updated), changeFrequency: "monthly", priority: 0.9 });
  }
  for (const g of GUIDES_KO) {
    items.push({ url: `${SITE}/ko/guide/${g.slug}`, lastModified: new Date(g.updated), changeFrequency: "monthly", priority: 0.85 });
  }
  for (const g of GUIDES_TH) {
    items.push({ url: `${SITE}/th/guide/${g.slug}`, lastModified: new Date(g.updated), changeFrequency: "monthly", priority: 0.85 });
  }

  // Was a second hand-written copy of the Thai city list, which drifted from
  // lib/thBuildSets.ts. One source now: whatever /th/city/[name] actually builds.
  for (const c of cities) {
    items.push({ url: `${SITE}/city/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.85 });
    items.push({ url: `${SITE}/ko/city/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.8 });
    if (TH_CITY_VALID.has(c)) {
      items.push({ url: `${SITE}/th/city/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.8 });
    }
  }

  // 도(province) x 업종 — 지역 검색어("warehouse chonburi", "คลังสินค้า ขอนแก่น")가
  // 실제로 향하는 단위. 공급사 10곳 이상인 조합만 만든다 (lib/cityCategory.ts).
  for (const p of cityCategoryPairs(db)) {
    items.push({
      url: `${SITE}/city/${p.citySlug}/${p.category}`,
      lastModified: updated, changeFrequency: "weekly", priority: 0.8,
    });
  }
  // 태국어는 기준이 낮다 (lib/cityCategory.ts 주석 참고) — 목록도 그 기준으로.
  for (const p of cityCategoryPairs(db, MIN_CITY_CATEGORY_SUPPLIERS_TH)) {
    if (!TH_CITY_VALID.has(p.citySlug) || !TH_CATEGORY_VALID.has(p.category)) continue;
    items.push({
      url: `${SITE}/th/city/${p.citySlug}/${p.category}`,
      lastModified: updated, changeFrequency: "weekly", priority: 0.75,
    });
  }

  for (const c of CATEGORIES) {
    items.push({ url: `${SITE}/c/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.9 });
    items.push({ url: `${SITE}/ko/c/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.85 });
  }
  // 태국 소상공인 รับผลิต 페이지 — /th/oem/[slug] 가 빌드하는 목록과 같은 함수.
  items.push({ url: `${SITE}/th/oem`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 });
  for (const { v } of liveSmeOem(db.suppliers)) {
    items.push({ url: `${SITE}/th/oem/${v.slug}`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 });
  }
  // 태국어 카테고리 — /th/c/[cuisine] 가 실제로 빌드하는 목록과 동일 소스.
  for (const c of TH_CATEGORY_VALID) {
    items.push({ url: `${SITE}/th/c/${c}`, lastModified: updated, changeFrequency: "daily", priority: 0.85 });
  }

  items.push({ url: `${SITE}/best`, lastModified: updated, changeFrequency: "weekly", priority: 0.9 });
  for (const c of BEST_FOR) {
    items.push({ url: `${SITE}/best/${c.slug}`, lastModified: updated, changeFrequency: "daily", priority: 0.85 });
  }

  // Industrial estate index + 페이지별 — DBD-verified 차별화 surface
  items.push({ url: `${SITE}/estate`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 });

  // OEM/ODM 버티컬 허브 — 제품 검색어(cosmetics OEM, plastic injection molding …)
  // 대응. 기존 업종 카테고리와 겹치지 않는 세그먼트만 포함(lib/oemVerticals.ts 참고).
  items.push({ url: `${SITE}/oem`, lastModified: updated, changeFrequency: "weekly", priority: 0.9 });
  for (const v of OEM_VERTICALS) {
    items.push({ url: `${SITE}/oem/${v.slug}`, lastModified: updated, changeFrequency: "weekly", priority: 0.85 });
  }
  const estateSlugs = new Set<string>();
  for (const s of db.suppliers) if (isRealEstateSlug(s.estate_slug)) estateSlugs.add(s.estate_slug!);
  for (const slug of estateSlugs) {
    items.push({ url: `${SITE}/estate/${slug}`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 });
  }

  // 디스트릭트 — canonical (Mueang/Muang 등 병합, supplier 5+ 만). page.tsx 와 동일 소스.
  for (const g of districtsForBuild(db)) {
    items.push({ url: `${SITE}/d/${g.slug}`, lastModified: updated, changeFrequency: "weekly", priority: 0.7 });
    // (canonical district × category) 중 supplier 7+ 만 — page.tsx generateStaticParams 와 일치.
    const catCounts = new Map<string, number>();
    for (const s of suppliersInDistrict(db, g.slug)) {
      for (const cat of s.categories) {
        if (!CATEGORY_LABELS[cat]) continue; // route only prerenders known categories
        catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
      }
    }
    for (const [cat, n] of catCounts) {
      if (n < 7) continue;
      items.push({ url: `${SITE}/c/${cat}/${g.slug}`, lastModified: updated, changeFrequency: "weekly", priority: 0.75 });
    }
  }

  // Supplier pages — quality-gated by lib/supplierTier.ts (A–C only).
  //
  // Every supplier is still built as a static page; the gate only decides what we
  // ask Google to crawl. Two earlier gates both collapsed into no-ops — first
  // "phone OR website OR verified OR score>=8" (a later dead-lead pass on
  // master_db meant every survivor cleared it), then "dbd OR verified OR website
  // OR scraped_review_count>0", which still let 6,233 of 9,056 through because
  // `website` alone qualifies 3,873 of them.
  //
  // Search Console on 2026-08-13: ~1,600 indexed, 6,989 discovered-but-not-
  // indexed and climbing. Submitting 4x what Google will crawl doesn't get more
  // pages indexed, it just puts the category and city pages behind a queue of
  // Maps mirrors. supplierTier() draws the line at "has something Maps doesn't".
  for (const r of db.suppliers) {
    if (!inSitemap(r)) continue;
    const score = r.b2b_score ?? r.trust_score ?? 0;
    items.push({
      url: `${SITE}/supplier/${r.id}`,
      lastModified: updated,
      changeFrequency: "weekly",
      priority: r.verified ? 0.85 : (score >= 8 ? 0.65 : 0.55),
    });
  }

  return items;
}
