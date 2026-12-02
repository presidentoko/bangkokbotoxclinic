import { notFound } from "next/navigation";
import { loadMasterDb, filterByDistrict } from "@/lib/data";
import { ClinicCard } from "@/components/ClinicCard";
import { ClinicCardCompact } from "@/components/ClinicCardCompact";
import { DistrictCompareTable } from "@/components/DistrictCompareTable";
import { AreaInsights } from "@/components/AreaInsights";
import { PriceBands } from "@/components/PriceBands";
import { BreadcrumbJsonLd, ItemListJsonLd, CollectionPageJsonLd, FaqJsonLd } from "@/components/JsonLd";
import { AffiliateInline } from "@/components/AffiliateSlot";
import { BookingForm } from "@/components/BookingForm";
import { CATEGORY_LABELS } from "@/lib/types";
import { CategoryIcon } from "@/components/CategoryIcon";
import { applySiteFilter, getSiteConfig, FOCUS_VALID } from "@/lib/site";
import type { Metadata } from "next";
import { dentalPriceFacts, spanText, baht } from "@/lib/dentalPriceGuide";
import { getBenchmark } from "@/lib/publishedPrices";
// 가격 숫자는 가격 가이드 데이터에서 (2026-10-30, 출처 없는 하드코딩 교체).
const PF = dentalPriceFacts();
const S = (s: Parameters<typeof spanText>[0]) => spanText(s) ?? "—";
const CROWN = getBenchmark("crown");
const CROWN_MID = CROWN ? `${baht(CROWN.p25)}–${baht(CROWN.p75)}` : "—";


function districtFromSlug(slug: string, all: string[]): string | null {
  const target = slug.toLowerCase();
  return all.find((d) => d.toLowerCase().replace(/\s+/g, "-") === target) ?? null;
}

// 2026-08-24: revalidate 를 명시한다.
// 형제 허브는 전부 갖고 있는데(/ 24h, /clinic 30일, /doctor 30일) 여기만
// 없어서 기본값에 맡겨져 있었다. 라이브에서 이 경로가 항상
// `x-vercel-cache: STALE` 로 응답한다 — 매 요청이 재검증을 태운다는 뜻이고,
// 그게 ISR Reads(1.5M/1M)와 Fast Origin Transfer(20GB/10GB) 로 직결된다.
// 지역 페이지의 내용은 master_db 가 바뀔 때만 달라지고, 그때는 어차피
// 재배포가 일어나 캐시가 통째로 갈린다. 30일은 클리닉/의사 페이지와 같은 값.
export const revalidate = 2592000;

// 봇 쓰레기 param(/d/wp-login.php 등)의 온디맨드 렌더+캐시 write 차단
// (Hobby ISR Writes 한도 누수, 2026-07-11 감사). GSP가 링크 공간 전체 커버.
export const dynamicParams = false;

export async function generateStaticParams() {
  const db = await (await import("@/lib/data")).loadMasterDb();
  return Object.keys(db.district_counts).map((d) => ({
    district: d.toLowerCase().replace(/\s+/g, "-"),
  }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ district: string }> }
): Promise<Metadata> {
  const { district } = await params;
  const db = await loadMasterDb();
  const cfg = getSiteConfig();
  const districtName = districtFromSlug(district, Object.keys(db.district_counts)) ?? district;
  // db.district_counts 는 전 도메인 합산 카운트 — 이 사이트 소관만 센 카운트를
  // 써야 noindex 기준(count<5)과 타이틀 숫자가 실제 표시되는 클리닉 수와
  // 일치함 (2026-07-17 감사: 안 그러면 겸업 카운트 때문에 사실상 텅 빈
  // 페이지가 색인되거나, 타이틀 숫자와 실제 목록 길이가 안 맞음).
  const scoped = applySiteFilter(db.clinics, cfg);
  const count = filterByDistrict(scoped, districtName).length;
  // 실제 도시 lookup — Pattaya/Phuket district가 Bangkok으로 잘못 표기되는 것 방지.
  const sample = db.clinics.find((c) => c.district === districtName && c.city_label);
  const cityLabel = sample?.city_label ?? "Bangkok";
  const robots = count < 5 ? { index: false, follow: true } : undefined;
  // 브랜드 접미사가 붙으면 구글 표시 한계(~60자)를 넘겨 잘림 — absolute로 꺼서
  // 방지 (2026-07-31 감사).
  return {
    title: { absolute: `${count} Clinics in ${districtName}, ${cityLabel} — Reviews` },
    description: `${count} clinics in ${districtName}, ${cityLabel} ranked by verified Google review analysis. Trust Score, reviewer credibility, service mentions for each.`,
    // 2026-08-23: /th/d/[district] 신설과 함께 hreflang 을 상호 선언한다.
    // 한쪽만 선언하면 클러스터가 성립하지 않아 구글이 통째로 무시한다 —
    // /c 에서 정확히 그 상태였다(2026-08-20 수정).
    alternates: {
      canonical: `/d/${district}`,
      languages: {
        "en-US": `/d/${district}`,
        "th-TH": `/th/d/${district}`,
        "x-default": `/d/${district}`,
      },
    },
    ...(robots && { robots }),
    openGraph: {
      // 2026-09-02: 페이지가 openGraph 를 정의하면 루트 layout 의 siteName 이
      // 통째로 사라진다(Next 는 객체 단위 교체). 실측: og:site_name 태그 부재.
      siteName: cfg.brand,
      title: `Clinics in ${districtName}, ${cityLabel}`,
      description: `${count} verified clinics. Trust Score ranking from real reviews.`,
      url: `/d/${district}`,
    },
  };
}

export default async function DistrictPage(
  { params }: { params: Promise<{ district: string }> }
) {
  const { district } = await params;
  const db = await loadMasterDb();
  const cfg = getSiteConfig();
  const districtName = districtFromSlug(district, Object.keys(db.district_counts));
  if (!districtName) notFound();

  // 이 사이트 소관 클리닉만 — 안 그러면 겸업 클리닉이 섞여 타 버티컬
  // 클리닉이 이 도메인 지역 페이지에 랭킹으로 뜸 (2026-07-17 감사).
  const scoped = applySiteFilter(db.clinics, cfg);
  const filtered = filterByDistrict(scoped, districtName)
    .sort((a, b) => b.trust_score - a.trust_score);
  const cityLabel = filtered.find((c) => c.city_label)?.city_label ?? "Bangkok";

  // 카테고리 분포 (3개 이상 클리닉만) — focus 밖 카테고리는 /c/{cat}/{district}
  // 가 404 나므로 제외.
  const focusValidCats = FOCUS_VALID[cfg.focus];
  const categoryMap = new Map<string, number>();
  for (const c of filtered) {
    for (const cat of c.categories) {
      if (focusValidCats && !focusValidCats.has(cat)) continue;
      categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);
    }
  }
  const topCats = [...categoryMap.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);

  // 2026-08-23: 지역 페이지에 FAQ. 실측상 /c/{service} 는 질문 10개를 내보내는데
  // 지역 페이지는 0이었다 — 정작 "near me" 검색이 착지하는 곳이 여기다
  // (본문 12.7K 자 vs 시술 허브 28.5K 자). 답변은 전부 이 지역 집계에서 만든다.
  // 지어낸 문장을 넣으면 75개 지역이 서로 같은 페이지가 된다.
  // 가격은 지역별 데이터가 없어 방콕 전체 기준임을 문장 안에 명시한다.
  const topClinic = filtered[0];
  const districtReviews = filtered.reduce((s, c) => s + c.total_reviews, 0);
  const avgRating = filtered.length
    ? filtered.reduce((s, c) => s + (c.rating || 0), 0) / filtered.length
    : 0;
  const districtFaqs = [
    {
      q: `How many clinics are there in ${districtName}?`,
      a: `${filtered.length}, ranked from ${districtReviews.toLocaleString()} Google reviews${
        avgRating ? ` with an average rating of ${avgRating.toFixed(1)}` : ""
      }.`,
    },
    ...(topClinic
      ? [
          {
            q: `Which clinic in ${districtName} scores highest?`,
            a: `${topClinic.name} — ${topClinic.rating}★ from ${topClinic.total_reviews.toLocaleString()} reviews, Trust Score ${Math.round(
              topClinic.trust_score,
            )}/100. The score weighs star rating, review volume and reviewer credibility, so a handful of fake reviews moves it very little.`,
          },
        ]
      : []),
    {
      q: `What do treatments cost in ${districtName}?`,
      a: `Bangkok-wide listed prices, not specific to ${districtName}: an implant with a crown ${S(PF.implantWithCrown)} per tooth, a ceramic veneer ${S(PF.veneerCeramic)} per tooth, a crown typically ${CROWN_MID}, and an in-clinic whitening session ${S(PF.whiteningInClinic)}. Sources and dates are on our price guides (/prices). Ask the clinic directly — the final price depends on the case.`,
    },
    {
      q: `How is this ranking decided?`,
      a: `By Trust Score, not by advertising spend. It is computed from review count, rating distribution and reviewer history across all ${filtered.length} clinics listed here.`,
    },
  ];

  // 인근 지역: 같은 도시에서 클리닉 수 기준 상위 8개 (현재 district 제외)
  const citySlug = filtered[0]?.city_slug;
  const nearbyDistricts = Object.entries(db.district_counts)
    .filter(([d]) => {
      if (d === districtName) return false;
      const sample = db.clinics.find((c) => c.district === d);
      return citySlug ? sample?.city_slug === citySlug : (sample?.city_label ?? "Bangkok") === cityLabel;
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>{cityLabel}</span>
        <span className="mx-2">›</span>
        <span>{districtName}</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
        Clinics in {districtName}, {cityLabel}
      </h1>
      <p className="text-[var(--muted)] mb-6">
        {filtered.length} clinics across all categories in {districtName}, {cityLabel}.
      </p>

      {topCats.length > 0 && (
        <section className="mb-6">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)] mb-2">Filter by service</div>
          <div className="flex flex-wrap gap-2">
            {topCats.map(([cat, n]) => (
              <a
                key={cat}
                href={`/c/${cat}/${districtName.toLowerCase().replace(/\s+/g, "-")}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] text-sm bg-white hover:border-[var(--accent)] hover:text-[var(--accent)] transition"
              >
                <CategoryIcon category={cat} size={13} />
                {CATEGORY_LABELS[cat] ?? cat}
                <span className="text-[var(--muted)] tabular-nums text-xs">{n}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 2026-09-23: near-me 검색의 핵심은 "여러 곳 비교"인데 카드 나열만으로는
          그게 안 됐다. 주말/야간 진료·영어 가능 여부를 한 표에 모은다. */}
      {/* 가격은 클리닉별이 아니라 도시 단위로만 통계가 선다 — 이유는 PriceBands 주석 참고. */}
      {cfg.focus === "dental" && (
        <PriceBands bands={(db as unknown as { price_bands?: Record<string, Record<string, { n: number; p25: number; median: number; p75: number }>> }).price_bands?.[citySlug ?? ""]} cityLabel={cityLabel} />
      )}

      <DistrictCompareTable clinics={filtered} />

      <AreaInsights clinics={filtered} baseline={scoped} areaName={districtName} />

      <div className="grid gap-3">
        {filtered.slice(0, 10).map((c, i) => (
          <ClinicCard key={c.id} clinic={c} rank={i + 1} />
        ))}
      </div>
      <AffiliateInline district={districtName} />
      {filtered.length > 10 && (
        <div className="mt-8">
          <h3 className="text-sm font-bold uppercase tracking-widest text-[var(--muted)] mb-3">
            #11 – #{Math.min(filtered.length, 200)} · runner-up rankings
          </h3>
          <div className="grid gap-1.5">
            {filtered.slice(10, 200).map((c, i) => (
              <ClinicCardCompact key={c.id} clinic={c} rank={i + 11} />
            ))}
          </div>
        </div>
      )}
      {filtered.length > 200 && (
        <p className="mt-6 text-sm text-[var(--muted)]">
          Showing top 200 of {filtered.length}. Use service filters above to narrow results.
        </p>
      )}

      <div className="my-8">
        <FaqJsonLd faqs={districtFaqs} />
        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Frequently asked</h2>
          <div className="space-y-3">
            {districtFaqs.map((f) => (
              <details key={f.q} className="rounded-lg border p-4" style={{ borderColor: "var(--border)" }}>
                <summary className="font-semibold cursor-pointer">{f.q}</summary>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
        <BookingForm />
      </div>

      {nearbyDistricts.length > 0 && (
        <section className="mt-10 pt-8 border-t border-[var(--border)]">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[var(--muted)] mb-3">
            Other districts in {cityLabel}
          </h2>
          <div className="flex flex-wrap gap-2">
            {nearbyDistricts.map(([d, n]) => (
              <a
                key={d}
                href={`/d/${d.toLowerCase().replace(/\s+/g, "-")}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] text-sm bg-white hover:border-[var(--accent)] hover:text-[var(--accent)] transition"
              >
                📍 {d}
                <span className="text-[var(--muted)] tabular-nums text-xs">{n}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: districtName, url: `/d/${district}` },
      ]} />
      <CollectionPageJsonLd
        name={`Clinics in ${districtName}, Bangkok`}
        description={`${filtered.length} clinics in ${districtName} ranked by Trust Score from Google review analysis.`}
        url={`/d/${district}`}
        items={filtered}
      />
    </div>
  );
}
