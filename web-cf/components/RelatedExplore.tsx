// Auto internal backlinks — 카테고리, 지역, 카테고리×지역 콤보 long-tail.
// SEO: 페이지 간 link equity 흐름 + Google의 사이트 구조 이해 향상.
// AEO: LLM이 사이트 전체 topical authority 파악 용이.
import type { Clinic } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { findGuide } from "@/lib/guides";
import { getSiteConfig, FOCUS_VALID } from "@/lib/site";
import { localePath } from "@/lib/localePath";
import { TH_LABELS, thDistrict, thCity, thYan } from "@/lib/th-labels";
import { GUIDES as PRICE_GUIDES } from "@/lib/dentalPriceGuide";
import { guideTh } from "@/lib/dentalPriceGuideTh";

// 클리닉 카테고리(clinic.categories 실제 값) → 관련 가이드 슬러그 목록. 가이드 당 최대 2개 노출.
const CAT_TO_GUIDES: Record<string, string[]> = {
  botox:  ["bangkok-botox-guide", "botox-price-bangkok-2026"],
  filler: ["bangkok-filler-guide"],
  hifu:   ["hifu-ultherapy-bangkok-cost"],
  dental: ["dental-implants-bangkok-cost", "veneers-bangkok-price", "teeth-whitening-bangkok"],
  // clinic.categories 의 실제 값은 "hair_transplant" — "hair" 였으면 절대 안
  // 매치돼 헤어이식 클리닉엔 관련 가이드가 영원히 안 뜸 (2026-07-17 감사).
  hair_transplant: ["fue-hair-transplant-bangkok-cost", "dhi-vs-fue-bangkok"],
};

export function RelatedExplore({ clinic, lang = "en" }: {
  clinic: Clinic;
  lang?: "en" | "th";
}) {
  const isTH = lang === "th";
  // 2026-11-17: 예전엔 prefix 를 /city 에도 붙여 /th/city/… (없는 라우트, 404) 로 갔다.
  // 로케일 변형이 있는 경로만 /th 를 붙이는 localePath 로.
  const lp = (p: string) => localePath(isTH ? "th" : "en", p);
  const catTh = (cat: string) => TH_LABELS[cat] ?? CATEGORY_LABELS[cat] ?? cat;
  const dTh = clinic.district ? thDistrict(clinic.district) : "";

  const districtSlug = clinic.district
    ? clinic.district.toLowerCase().replace(/\s+/g, "-")
    : null;
  const citySlug = clinic.city_slug || (clinic.city_label || "bangkok").toLowerCase().replace(/\s+/g, "-");

  // 클리닉이 겸업(예: 보톡스+덴탈)이면 categories 중 이 사이트 focus 밖인
  // 것도 섞여있음 — /c/{cat} 는 focus 밖 카테고리면 404 나므로 필터 필수
  // (2026-07-17 감사).
  const cfg = getSiteConfig();
  const focusValidCats = FOCUS_VALID[cfg.focus];
  const focusCategories = focusValidCats
    ? clinic.categories.filter((cat) => focusValidCats.has(cat))
    : clinic.categories;

  // 카테고리 × 지역 콤보 long-tail links — 가장 SEO 가치 높음
  const comboLinks = focusCategories.slice(0, 4).flatMap((cat) => {
    const links = [{
      href: lp(`/c/${cat}`),
      label: isTH
        ? `คลินิก${catTh(cat)}ในกรุงเทพฯ`
        : `${CATEGORY_LABELS[cat] ?? cat} clinics in Bangkok`,
    }];
    if (districtSlug) {
      links.push({
        href: lp(`/c/${cat}/${districtSlug}`),
        label: isTH
          ? `${catTh(cat)} ${thYan(dTh)}`
          : `${CATEGORY_LABELS[cat] ?? cat} in ${clinic.district}`,
      });
    }
    return links;
  });

  // 지역 페이지
  const districtLink = districtSlug ? {
    href: lp(`/d/${districtSlug}`),
    label: isTH ? `คลินิกทั้งหมดใน${thYan(dTh)}` : `All clinics in ${clinic.district}`,
  } : null;

  // 도시 페이지
  const cityLabel = clinic.city_label || "Bangkok";
  const cityLink = {
    href: lp(`/city/${citySlug}`),
    label: isTH ? `คลินิกใน${thCity(cityLabel)}` : `Clinics in ${cityLabel}`,
  };

  // 관련 가이드 — 클리닉 카테고리 기반, 중복 제거, 최대 3개.
  // focusCategories 만 사용 — guide/[slug] 가 이제 focus 밖 가이드는 prerender
  // 안 해서(2026-07-17 감사), 겸업 클리닉의 타 버티컬 카테고리로 가이드를
  // 추천하면 404 남.
  const guideLinks: { href: string; title: string }[] = [];
  const seenSlugs = new Set<string>();
  // /guide/* 는 영어 전용 — 태국어 페이지에선 치과 카테고리면 태국어 가격 가이드로.
  if (isTH && focusCategories.includes("dental") && cfg.focus === "dental") {
    for (const g of PRICE_GUIDES.slice(0, 3)) {
      seenSlugs.add(g.slug);
      guideLinks.push({ href: `/th/prices/${g.slug}`, title: guideTh(g).title });
    }
  }
  for (const cat of isTH ? [] : focusCategories) {
    for (const slug of CAT_TO_GUIDES[cat] ?? []) {
      if (seenSlugs.has(slug)) continue;
      const g = findGuide(slug);
      if (!g) continue;
      seenSlugs.add(slug);
      guideLinks.push({ href: `/guide/${slug}`, title: g.title });
      if (guideLinks.length >= 3) break;
    }
    if (guideLinks.length >= 3) break;
  }

  return (
    <section
      className="bg-white border border-[var(--border)] rounded-xl p-5"
      aria-label={isTH ? "ดูเพิ่มเติม" : "Explore more"}
    >
      <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
        <span aria-hidden>🔍</span>
        {isTH ? "ดูเพิ่มเติม" : "Explore more"}
      </h2>

      <div className="grid sm:grid-cols-2 gap-2">
        {comboLinks.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className="text-sm text-[var(--accent)] hover:underline py-1.5 flex items-center gap-1.5"
          >
            <span aria-hidden className="text-[var(--muted)] text-xs">→</span>
            {l.label}
          </a>
        ))}
        {districtLink && (
          <a
            href={districtLink.href}
            className="text-sm text-[var(--accent)] hover:underline py-1.5 flex items-center gap-1.5"
          >
            <span aria-hidden className="text-[var(--muted)] text-xs">→</span>
            {districtLink.label}
          </a>
        )}
        <a
          href={cityLink.href}
          className="text-sm text-[var(--accent)] hover:underline py-1.5 flex items-center gap-1.5"
        >
          <span aria-hidden className="text-[var(--muted)] text-xs">→</span>
          {cityLink.label}
        </a>
      </div>

      {guideLinks.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-2">
            {isTH ? "คู่มือที่เกี่ยวข้อง" : "Related guides"}
          </div>
          <div className="space-y-1.5">
            {guideLinks.map((g) => (
              <a
                key={g.href}
                href={g.href}
                className="text-sm text-[var(--accent)] hover:underline flex items-center gap-1.5"
              >
                <span aria-hidden className="text-[var(--muted)] text-xs">📖</span>
                {g.title}
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
