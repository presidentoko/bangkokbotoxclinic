import { notFound } from "next/navigation";
import { citySlugFromDisplay } from "@/lib/cityNorm";
import { isRealEstateSlug } from "@/lib/estates";
import { Photo } from "@/components/Photo";
import { loadMasterDb, getSupplierById } from "@/lib/data";
import { CATEGORY_LABELS, CATEGORY_ICONS, type Supplier } from "@/lib/types";
import { BreadcrumbJsonLd, SupplierJsonLd, ProfilePageJsonLd } from "@/components/JsonLd";
import { MapEmbed } from "@/components/MapEmbed";
import { sponsoredTier } from "@/lib/sponsored";
import { PartnerBadge, SponsoredBadge } from "@/components/Badges";
import { AdSlot } from "@/components/AffiliateSlot";
import { RfqForm } from "@/components/RfqForm";
import { photoUrl } from "@/lib/photoUrl";
import { HeroCertificate } from "@/components/HeroCertificate";
import { TrustGauges } from "@/components/TrustGauges";
import { IndustryRadar } from "@/components/IndustryRadar";
import { MedalWall } from "@/components/MedalWall";
import { CompanyTimeline } from "@/components/CompanyTimeline";
import { OverallScore } from "@/components/OverallScore";
import { computeTrustScore } from "@/lib/trustScore";
import { isIndexable, supplierTier } from "@/lib/supplierTier";
import { isSourcingPartner } from "@/lib/partners";
import { CATEGORY_LABELS_TH, hasThaiScript, provinceTh, provinceThFull } from "@/lib/thaiNames";
import { CapitalHistogram } from "@/components/CapitalHistogram";
import { PeerCompare } from "@/components/PeerCompare";
import { industryStatsByTsic, relScore } from "@/lib/industryStats";
import { relatedSuppliers } from "@/lib/related";
import { SupplierCard } from "@/components/SupplierCard";
import { ShortlistButton } from "@/components/ShortlistButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { BuyerSignals } from "@/components/BuyerSignals";
import { ShareButton } from "@/components/ShareButton";
import { ViewTracker } from "@/components/ViewTracker";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { CopySupplierInfo } from "@/components/CopySupplierInfo";
import { EmbedBadgeCTA } from "@/components/EmbedBadgeCTA";
import { SupplierActionBar } from "@/components/SupplierActionBar";
import { NoContactNotice } from "@/components/NoContactNotice";
import { ClaimBanner } from "@/components/ClaimBanner";
import { FinancialBenchmark } from "@/components/FinancialBenchmark";
import { financeBenchmark } from "@/lib/industryFinance";
import type { Metadata } from "next";
import { geoFacts } from "@/lib/geoFacts";

// Static export 호환: dynamicParams=false 필수. 모든 supplier 를 prebuild —
// 그래야 즐겨찾기/비교/검색에서 어떤 supplier 로 가도 404 가 안 난다.
export const dynamicParams = false;

export async function generateStaticParams() {
  const db = await loadMasterDb();
  // Every card that links to /supplier/{id} (SupplierCard, estate tenant grid,
  // favorites, compare, related) draws from the full unfiltered db.suppliers.
  // Excluding any of them here means that link 404s -> 301s to homepage.
  // The deploy script strips __next.*.txt and *.txt from out/ before upload,
  // so the real per-page cost against the CF Pages 20k file limit is 1 file
  // (index.html) — building all suppliers stays well under budget.
  return db.suppliers.map((r) => ({ id: r.id }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id } = await params;
  const db = await loadMasterDb();
  const r = getSupplierById(db.suppliers, id);
  if (!r) return { title: "Supplier not found" };

  const loc = [r.district, r.city_label].filter(Boolean).join(", ") || "Thailand";
  const cats = r.categories.map((c) => CATEGORY_LABELS[c] ?? c).join(", ");
  const verified = r.verified ? "DBD-verified · " : "";
  const founded = r.dbd?.registered_date ? `Est. ${r.dbd.registered_date.slice(0, 4)}` : "";
  const capital = r.dbd?.capital_thb
    ? (r.dbd.capital_thb >= 1_000_000 ? `฿${(r.dbd.capital_thb / 1_000_000).toFixed(0)}M capital` : "")
    : "";
  // Same fallback chain the page body uses — a real buyer quote makes a far
  // better snippet than the DBD registry's boilerplate business purpose, and
  // sample_reviews_* is the only place most suppliers' review text lives.
  const reviewSnippet =
    r.external_reviews?.[0]?.text?.slice(0, 100) ||
    r.sample_reviews_en?.[0]?.text?.slice(0, 100) ||
    r.sample_reviews_th?.[0]?.text?.slice(0, 100) ||
    r.dbd?.purpose?.slice(0, 100) ||
    "";
  // 태국어 상호(전체의 절반 이상)는 태국어로 검색된다 — "บจก. ... อำเภอเมืองปทุมธานี".
  // 영어 지명만 있는 스니펫은 검색어와 겹치는 글자가 상호뿐이라, 순위가 나와도
  // 클릭이 안 났다 (Search Console: 8.7위 41회 노출 0클릭). 태국어 지명·업종을 앞에 둔다.
  const thaiNamed = hasThaiScript(r.name);
  const provTh = provinceTh(r.city);
  const provThFull = provinceThFull(r.city);
  const catTh = r.categories.map((c) => CATEGORY_LABELS_TH[c]).filter(Boolean).slice(0, 2).join(" · ");
  const thaiLead = thaiNamed && provThFull
    ? `${catTh || "ซัพพลายเออร์"} ${r.district ? r.district + " " : ""}${provThFull} — เบอร์โทร ที่ตั้ง รีวิว และช่องทางติดต่อโดยตรง.`
    : "";

  const descParts = [
    thaiLead,
    `${verified}${cats || "Supplier"} in ${loc}.`,
    founded ? founded : "",
    capital ? capital + "." : "",
    reviewSnippet,
  ].filter(Boolean).join(" ");
  const desc = descParts.slice(0, thaiLead ? 240 : 200);

  const catKeywords = r.categories.map((c) => CATEGORY_LABELS[c] ?? c);
  const place = thaiNamed && provTh ? `${provTh} · ${loc}` : loc;

  return {
    title: r.verified
      ? `${r.name} — DBD-Verified ${cats || "Thai Supplier"} in ${place}`
      : `${r.name} — Thai ${cats || "Supplier"} in ${place}`,
    description: desc || `${r.name} — ${cats || "Thai B2B supplier"} in ${loc}. Contact directly for quotes.`,
    keywords: [r.name, ...catKeywords, loc, provTh ?? "", "Thailand supplier", "B2B"].filter(Boolean),
    alternates: { canonical: `/supplier/${id}` },
    // No `images` here — this route also has app/supplier/[id]/opengraph-image.tsx
    // (Next.js file-convention OG image), which always takes precedence over an
    // `openGraph.images` set here. Setting both is dead code / a false signal
    // that this page's real photo drives the share-card image; it doesn't.
    openGraph: {
      title: `${r.name} — ${cats || "Thai Supplier"} · ${loc}`,
      description: desc || `${r.name}: ${cats || "Thai B2B supplier"} in ${loc}.`,
      type: "profile",
    },
    twitter: { card: "summary_large_image" },
    robots: { index: isIndexable(r), follow: true },
  };
}


function formatCap(thb: number | null | undefined): string {
  if (!thb) return "—";
  if (thb >= 1_000_000_000) return `฿${(thb / 1_000_000_000).toFixed(2)}B`;
  if (thb >= 1_000_000) return `฿${(thb / 1_000_000).toFixed(1)}M`;
  if (thb >= 1_000) return `฿${(thb / 1_000).toFixed(0)}K`;
  return `฿${thb.toFixed(0)}`;
}

function dbdConfidence(score: number | null | undefined): "verified" | "likely" | null {
  if (typeof score !== "number") return null;
  if (score >= 90) return "verified";
  if (score >= 80) return "likely";
  return null;
}


export default async function SupplierPage(
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = await loadMasterDb();
  const r = getSupplierById(db.suppliers, id);
  if (!r) notFound();

  const tier = sponsoredTier(r.id);
  // 광고는 정보가 있는 페이지에만 (2026-11-27 사용자 결정). A 등기 · B 리뷰 본문 ·
  // C 웹사이트+사진. 이름·전화뿐인 페이지에 광고를 붙이면 애드센스가 "가치 낮은
  // 콘텐츠" 로 거절한다. 등기상 종료 경고가 뜨는 페이지도 뺀다.
  const showAds = ["A", "B", "C"].includes(supplierTier(r)) && !r.registry_closed;
  // /city/[name] 은 citySlugFromDisplay(city_label) 로 슬러그를 만든다. 예전에는
  // 여기서 원시 필드 r.city 를 그대로 링크에 써서, 두 값이 다른 공급사 22곳의
  // 빵부스러기가 404 였다 (city="thailand" 20곳, "city" 1곳, "pathumthanee" 1곳).
  // 빵부스러기 404 는 구글이 구조화 내비게이션 오류로 읽는다.
  const cityHref = `/city/${citySlugFromDisplay(r.city_label || "") || r.city}`;
  const photos = (r.photos && r.photos.length > 0)
    ? r.photos
    : (r.hero_image ? [r.hero_image] : []);
  // external_reviews (CSV enrichment) is richer when present, but only 520 of
  // 8,379 suppliers have it — another 458 carry scraped Google review text in
  // sample_reviews_*. Those were reaching JSON-LD (components/JsonLd.tsx already
  // falls back) but never the visible page, so the one piece of content this
  // site has that Google Maps doesn't was invisible on 458 supplier pages.
  const sampleReviews = [
    ...(r.sample_reviews_en ?? []),
    ...(r.sample_reviews_th ?? []),
    ...(r.sample_reviews_ko ?? []),
  ];
  const reviews: { reviewer: string; rating: number; date: string; text: string }[] =
    r.external_reviews && r.external_reviews.length > 0
      ? r.external_reviews
      : sampleReviews.map((s) => ({
          reviewer: s.author || "Google reviewer",
          rating: s.rating,
          date: "",
          text: s.text,
        }));
  const founded = r.dbd?.registered_date ? r.dbd.registered_date.slice(0, 4) : null;
  const foundedYear = founded ? parseInt(founded) : null;
  const years = r.years_in_business || (foundedYear ? new Date().getFullYear() - foundedYear : null);
  const tsic = r.dbd?.tsic_code || null;
  const finBench = financeBenchmark(db, r);
  const confidence = dbdConfidence(r.dbd?.match_score);

  // Related suppliers (same industry / nearby region) — server-rendered, no client JS.
  const related = relatedSuppliers(db, r);

  // ── Industry comparison (radar) ──────────────────────────────
  const stats = industryStatsByTsic(db);
  const peer = tsic ? stats.get(tsic) : undefined;
  const radarAxes = peer ? [
    { label: "Capital",  supplier: relScore(r.dbd?.capital_thb || 0, peer.avgCapital),  industry: 50 },
    { label: "Years",    supplier: relScore(years || 0, peer.avgYears),                  industry: 50 },
    { label: "Rating",   supplier: relScore(r.rating || 0, peer.avgRating),              industry: 50 },
    { label: "Reviews",  supplier: relScore(r.total_reviews || 0, peer.avgReviews),      industry: 50 },
    { label: "Photos",   supplier: relScore(r.photos?.length || 0, peer.avgPhotos),      industry: 50 },
  ] : null;

  // ── 5 trust sub-scores (single source of truth — same as cards + sorting) ──
  const trust = computeTrustScore(r);
  const topicCount = (key: string) =>
    r.mentioned_topics.find((t) => t.topic === key)?.count ?? 0;
  const subBy = (k: string) => trust.subs.find((s) => s.key === k)!.score;
  const capScore = subBy("capital");
  const longevityScore = subBy("longevity");
  const reviewScore = subBy("reviews");
  const photoScore = subBy("photos");
  const verifyScore = subBy("verifications");
  const verifyCount = Math.round(verifyScore / 25); // 0..4, for the "{n}/4" display

  const gauges = [
    {
      label: "Capital",
      sub: r.dbd?.capital_thb ? "Registered THB" : "No registry data",
      score: capScore,
      display: formatCap(r.dbd?.capital_thb),
      animateValue: r.dbd?.capital_thb || undefined,
      format: "capital_thb" as const,
      color: "gold" as const,
    },
    {
      label: "Years",
      sub: foundedYear ? `since ${foundedYear}` : years ? "" : "No registry data",
      score: longevityScore,
      display: years ? `${years}y` : "—",
      animateValue: years || undefined,
      format: "years" as const,
      color: "gold" as const,
    },
    {
      label: "Reviews",
      sub: r.rating > 0 ? `★ ${r.rating.toFixed(1)}` : "no reviews",
      score: reviewScore,
      display: `${(r.total_reviews || 0).toLocaleString()}`,
      animateValue: r.total_reviews || 0,
      format: "comma" as const,
      color: "emerald" as const,
    },
    {
      label: "Verifications",
      sub: verifyCount ? `${verifyCount} active` : "None on record",
      score: verifyScore,
      display: verifyCount ? `${verifyCount}/4` : "—",
      color: "red" as const,
    },
    {
      label: "Photos",
      sub: "site evidence",
      score: photoScore,
      display: `${r.photos?.length || 0}`,
      animateValue: r.photos?.length || 0,
      format: "int" as const,
      color: "stone" as const,
    },
  ];

  // ── Medals ───────────────────────────────────────────────────
  const medals = [
    {
      key: "dbd",
      label: confidence === "verified" ? "DBD Verified" : "DBD-listed",
      sub: r.dbd?.reg_no ? `Reg. ${r.dbd.reg_no}` : "",
      icon: "✓",
      active: !!r.dbd,
      hint: confidence === "verified"
        ? "Cross-checked with Thailand's Department of Business Development at ≥90 confidence."
        : "Matched at 80–89% confidence — verify identity before contracting.",
    },
    {
      key: "tsic",
      label: "Industry Code",
      sub: tsic || "",
      icon: "🏷",
      active: !!tsic,
      hint: "Thai Standard Industrial Classification — official industry registration.",
    },
    {
      key: "estate",
      label: "Industrial Estate",
      sub: r.estate_name || "",
      icon: "🏘",
      active: !!r.estate_name,
      hint: "Operates inside an IEAT-registered industrial estate.",
    },
    {
      key: "halal",
      label: "Halal Certified",
      sub: r.halal_certified ? "Active" : "",
      icon: "☪",
      active: !!r.halal_certified,
      hint: "Halal certification matched in our brand registry.",
    },
    {
      key: "iso",
      label: "ISO 9001",
      sub: r.iso_scope
        ? `${r.iso_scope}${r.cert_source === "supplier" ? " · supplier-declared" : ""}`
        : (topicCount("iso_certified") >= 2 ? "Mentioned in buyer reviews" : ""),
      icon: "ⓘ",
      active: !!r.iso_scope || topicCount("iso_certified") >= 2,
      hint: "ISO 9001 quality management system certification.",
    },
    {
      key: "iatf",
      label: "IATF 16949",
      sub: r.iatf_certified ? (r.cert_source === "supplier" ? "Supplier-declared" : "Automotive quality standard") : "",
      icon: "🚗",
      active: r.iatf_certified === true,
      hint: "Automotive Tier-1 standard — required by Toyota, Honda, Ford supply chains.",
    },
    {
      key: "haccp",
      label: "HACCP",
      sub: r.haccp_certified === true || topicCount("food_safety") >= 2 ? "Food safety certified" : "",
      icon: "🥫",
      active: r.haccp_certified === true || topicCount("food_safety") >= 2,
      hint: "Hazard Analysis Critical Control Points — food safety standard.",
    },
    {
      key: "boi",
      label: "BOI Promoted",
      sub: r.boi_activity ?? (r.boi_promoted ? "BOI-promoted company" : r.boi_candidate ? "Industry eligible for BOI promotion" : ""),
      icon: "🇹🇭",
      active: r.boi_promoted === true,
      hint: r.boi_candidate && !r.boi_promoted
        ? "Board of Investment — this industry is commonly BOI-promoted. Awaiting official verification."
        : "Board of Investment promoted — tax incentives and import duty exemptions.",
    },
  ];

  // ── Timeline events ──────────────────────────────────────────
  const timelineEvents: { year: number; label: string; highlight?: boolean }[] = [];
  if (years && years >= 10) {
    const mid = (foundedYear || 0) + Math.floor((years || 0) / 2);
    if (mid > 0) timelineEvents.push({ year: mid, label: "Decade mark" });
  }

  const geo = geoFacts(db, r, (c) => CATEGORY_LABELS[c] ?? c);
  const site = r.site_info;

  // ── Similar suppliers ────────────────────────────────────────
  const similar = (() => {
    if (r.estate_slug) {
      const inEstate = db.suppliers.filter((s) => s.id !== r.id && s.estate_slug === r.estate_slug).slice(0, 6);
      if (inEstate.length >= 3) return inEstate;
    }
    if (tsic) {
      const sameTsic = db.suppliers.filter((s) => s.id !== r.id && s.dbd?.tsic_code === tsic).slice(0, 6);
      if (sameTsic.length >= 3) return sameTsic;
    }
    return db.suppliers
      .filter((s) =>
        s.id !== r.id &&
        s.verified &&
        s.categories.some((c) => r.categories.includes(c)) &&
        (s.city === r.city || s.district === r.district)
      )
      .sort((a, b) => (b.b2b_score ?? b.trust_score) - (a.b2b_score ?? a.trust_score))
      .slice(0, 6);
  })();

  return (
    <article className="bg-stone-50">
      {/* Sticky top action bar — appears after scrolling past hero */}
      <SupplierActionBar
        id={r.id}
        name={r.name}
        cityLabel={r.city_label}
        phone={r.phone}
        mapsUrl={r.maps_url}
        website={r.website}
      />
      {/* Track this page view for "Recently viewed" feature */}
      <ViewTracker
        id={r.id}
        name={r.name}
        cityLabel={r.city_label}
        trustScore={trust.overall}
        categories={r.categories}
      />
      {/* Breadcrumb */}
      <div className="max-w-6xl mx-auto px-4 pt-6">
        <div className="flex items-center justify-between gap-3">
          <nav className="text-sm text-stone-500 font-mono-data min-w-0" aria-label="Breadcrumb">
            <a href="/" className="hover:text-stone-900">Home</a>
            <span className="mx-2">›</span>
            {r.city_label && (
              <>
                <a href={cityHref} className="hover:text-stone-900">{r.city_label}</a>
                <span className="mx-2">›</span>
              </>
            )}
            <span className="text-stone-900 font-bold uppercase truncate">{r.name}</span>
          </nav>
          <div className="shrink-0">
            <ShareButton
              url={`/supplier/${r.id}`}
              title={`${r.name}${r.city_label ? ` — ${r.city_label}` : ""} · Thai Supplier`}
              variant="compact"
            />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 mt-4">
        {r.registry_closed && (
          <div role="alert" className="mb-4 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
            <p className="font-bold">Registry warning: a company with this name is closed</p>
            <p className="text-sm leading-relaxed mt-1">
              Thailand&apos;s Department of Business Development (DBD) lists a company registered under this name
              {r.registry_closed.legal_name && <span lang="th"> ({r.registry_closed.legal_name})</span>} as{" "}
              <strong>{r.registry_closed.status}</strong>
              <span lang="th"> ({r.registry_closed.status_th})</span>
              {r.registry_closed.reg_no && <>, registration no. <span className="font-mono">{r.registry_closed.reg_no}</span></>}.
              We matched by name only, and the Google Maps listing is still online, so a newer company may be
              trading under the same name. Ask for the 13-digit registration number and check it before you
              send an order or a deposit. If this is your company and the match is wrong,{" "}
              <a className="underline" href="/contact">tell us</a>.
            </p>
          </div>
        )}
        {(tier || isSourcingPartner(r.id)) && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {tier && <SponsoredBadge id={r.id} />}
            <PartnerBadge id={r.id} />
          </div>
        )}

        {/* HERO — gold certificate */}
        <HeroCertificate
          name={r.name}
          legalNameTh={r.dbd?.legal_name}
          primaryType={r.primary_type}
          city={r.city_label}
          district={r.district}
          province={r.province_en}
          regNo={r.dbd?.reg_no}
          founded={r.dbd?.registered_date}
          capital={r.dbd?.capital_thb}
          tsicCode={tsic}
          yearsInBusiness={years}
          confidence={confidence}
          heroPhoto={photos[0]}
          photos={photos}
          rating={r.rating}
          totalReviews={r.total_reviews}
          phone={r.phone}
          mapsUrl={r.maps_url}
          website={r.website}
        />

        {hasThaiScript(r.name) && provinceThFull(r.city) && (
          <p lang="th" className="mb-8 text-sm text-stone-600 leading-relaxed">
            <strong className="text-stone-800">{r.name}</strong>{" "}
            — {r.categories.map((c) => CATEGORY_LABELS_TH[c]).filter(Boolean).slice(0, 2).join(" / ") || r.primary_type || "ซัพพลายเออร์"}{" "}
            ตั้งอยู่ที่{r.district ? ` ${r.district}` : ""} {provinceThFull(r.city)}.
            {r.phone ? ` โทร ${r.phone}.` : ""}
            {r.rating > 0 && r.total_reviews > 0 ? ` คะแนนรีวิว Google ${r.rating} จาก ${r.total_reviews.toLocaleString()} รีวิว.` : ""}
            {r.dbd?.reg_no
              ? ` จดทะเบียนกับกรมพัฒนาธุรกิจการค้า (DBD) เลขทะเบียน ${r.dbd.reg_no}${r.dbd.legal_name ? ` ในชื่อ ${r.dbd.legal_name}` : ""}.`
              : " ข้อมูลรวบรวมจาก Google Business Profile สาธารณะ."}
          </p>
        )}

        {/* 전화·웹사이트가 모두 없는 공급사 — 바이어가 할 수 있는 게 없는 페이지다.
            지우거나 noindex 하는 대신 RFQ 로 연결한다 (components/NoContactNotice.tsx
            주석 참고). 해당 1,664곳 중 758곳은 DBD 검증된 A 등급이다. */}
        {!r.phone && !r.website && <NoContactNotice r={r} />}

        <ClaimBanner id={r.id} name={r.name} locale={hasThaiScript(r.name) ? "th" : "en"} />

        {/* Overall composite score — big circular scoreboard */}
        <section className="mb-8">
          <SectionHeading kicker="Composite score" title="Trust Index" />
          <OverallScore
            overall={trust.overall}
            caption="TRUST INDEX"
            // 데이터가 없는 신호는 점수에 들어가지 않는다 — 0 으로 그리면 "검증 0점" 으로 읽힌다.
            subs={[
              { key: "capital",       label: "Capital",       score: capScore,      color: "#b45309" },
              { key: "longevity",     label: "Longevity",     score: longevityScore,color: "#0f766e" },
              { key: "reviews",       label: "Reviews",       score: reviewScore,   color: "#b91c1c" },
              { key: "verifications", label: "Verifications", score: verifyScore,   color: "#7c3aed" },
              { key: "photos",        label: "Photos",        score: photoScore,    color: "#475569" },
            ].filter((x) => trust.subs.find((t) => t.key === x.key)?.applicable)}
          />
          {trust.basis === "google" && (
            <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed">
              <strong>Based on Google reviews only.</strong> We have no registry data for this company yet — no
              registered capital, founding date or DBD company match — so those signals are not counted.
              Ask the supplier for its 13-digit DBD registration number before you order.{" "}
              <a href="/trust-score" className="underline">How the score works</a>
            </p>
          )}
        </section>

        {/* 5 trust gauges */}
        <section className="mb-8">
          <SectionHeading kicker="At a glance" title="Trust signals" />
          <TrustGauges gauges={gauges} />
        </section>

        {/* Buyer signals — mentioned_topics NLP badges */}
        {r.mentioned_topics.length > 0 && (
          <section className="mb-8">
            <BuyerSignals topics={r.mentioned_topics} totalReviews={r.total_reviews} />
          </section>
        )}

        {/* Categories chips */}
        {r.categories.length > 0 && (
          <section className="mb-8">
            <div className="flex flex-wrap gap-2">
              {r.categories.map((c) => (
                <a key={c} href={`/c/${c}`}
                   className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1.5 rounded-full text-sm font-bold hover:bg-amber-100">
                  <span aria-hidden>{CATEGORY_ICONS[c] ?? "🏭"}</span>
                  {CATEGORY_LABELS[c] ?? c}
                </a>
              ))}
              {r.halal_certified && (
                <span className="inline-flex items-center gap-1.5 bg-green-50 text-green-900 border border-green-200 px-3 py-1.5 rounded-full text-sm font-bold">
                  ☪ Halal certified
                </span>
              )}
            </div>
          </section>
        )}

        {/* Medal wall — only render if any medal active */}
        {medals.some((m) => m.active) && (
          <section className="mb-8">
            <MedalWall medals={medals} />
          </section>
        )}

        {/* 업종 중앙값 대비 재무 — DBD 완전일치 회사만 (lib/industryFinance.ts) */}
        {finBench && (
          <section className="mb-8">
            <FinancialBenchmark b={finBench} />
          </section>
        )}

        {/* Industry radar + capital histogram side-by-side */}
        {radarAxes && peer && peer.count >= 2 && tsic && (
          <section className="mb-8 grid lg:grid-cols-2 gap-4">
            <IndustryRadar
              axes={radarAxes}
              title="Industry position"
              tsicLabel={`TSIC ${tsic} · ${peer.count} verified peer companies`}
            />
            {r.dbd?.capital_thb && (
              <CapitalHistogram
                myCapital={r.dbd.capital_thb}
                peerCapitals={
                  db.suppliers
                    .filter((s) => s.dbd?.tsic_code === tsic && s.dbd?.capital_thb)
                    .map((s) => s.dbd!.capital_thb!)
                }
                tsicLabel={`TSIC ${tsic} · ${peer.count} verified peers`}
              />
            )}
          </section>
        )}

        {/* Peer comparison table */}
        {tsic && peer && peer.count >= 3 && (
          <section className="mb-8">
            <PeerCompare
              me={r}
              peers={
                db.suppliers
                  .filter((s) => s.id !== r.id && s.dbd?.tsic_code === tsic)
                  .sort((a, b) => (b.b2b_score ?? 0) - (a.b2b_score ?? 0))
                  .slice(0, 3)
              }
              tsicLabel={`TSIC ${tsic}`}
            />
          </section>
        )}

        {/* Company timeline */}
        {foundedYear && (
          <section className="mb-8">
            <CompanyTimeline founded={foundedYear} events={timelineEvents} />
          </section>
        )}

        {/* Photo gallery — if more than 1 */}
        {photos.length > 1 && (
          <section className="mb-8">
            <SectionHeading kicker="Site evidence" title={`Photos (${photos.length})`} />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {photos.slice(0, 8).map((url, i) => (
                <a key={i} href={photoUrl(url)} target="_blank" rel="noopener noreferrer"
                   className="relative block rounded-xl overflow-hidden bg-stone-100 group" style={{ aspectRatio: "4/3" }}>
                  <Photo src={photoUrl(url)} alt={`${r.name} — photo ${i + 1}`}
                         sizes="(max-width: 768px) 50vw, 256px"
                         className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Main 2-col below */}
        <div className="grid lg:grid-cols-3 gap-8 mb-12">
          <div className="lg:col-span-2 space-y-8">
            {/* DBD details */}
            {r.dbd && (
              <section className={`border rounded-2xl p-6 ${confidence === "verified" ? "cert-frame" : "bg-stone-50 border-stone-300"}`}>
                <div className="flex items-center gap-2 mb-4">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full text-white font-bold text-base bg-amber-700">
                    {confidence === "verified" ? "✓" : "≈"}
                  </span>
                  <h2 className="text-xl font-bold text-stone-900 font-display">
                    {confidence === "verified" ? "Verified business profile" : "DBD-listed business profile"}
                  </h2>
                </div>
                <p className="text-sm text-stone-700 mb-4 leading-relaxed">
                  {confidence === "verified" ? (
                    <>Cross-checked with Thailand&apos;s Department of Business Development (DBD) — the official Ministry of Commerce business registry.</>
                  ) : (
                    <>This Google Maps listing was matched to a DBD registry entry at <span className="font-bold">{r.dbd.match_score?.toFixed(0)}%</span> name confidence.
                       Capital and legal name shown below are from the matched DBD record — please verify the legal identity directly with the supplier before contracting.</>
                  )}
                </p>
                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {r.dbd.legal_name && (
                    <Detail label="Legal name (Thai)">{r.dbd.legal_name}</Detail>
                  )}
                  {r.dbd.reg_no && (
                    <Detail label="Registration No." mono>{r.dbd.reg_no}</Detail>
                  )}
                  {r.dbd.registered_date && (
                    <Detail label="Established">
                      {r.dbd.registered_date}
                      {years ? <span className="text-stone-500"> · {years} years</span> : null}
                    </Detail>
                  )}
                  {r.dbd.capital_thb && (
                    <Detail label="Registered capital">{formatCap(r.dbd.capital_thb)} <span className="text-stone-500">THB</span></Detail>
                  )}
                  {tsic && (
                    <Detail label="TSIC industry code" mono>{tsic}</Detail>
                  )}
                  {r.estate_name && (
                    <Detail label="Industrial estate">
                      {isRealEstateSlug(r.estate_slug)
                        ? <a href={`/estate/${r.estate_slug}`} className="text-amber-800 font-bold hover:underline">{r.estate_name}</a>
                        : r.estate_name}
                    </Detail>
                  )}
                </dl>
                {r.dbd.purpose && (
                  <div className="mt-5 pt-5 border-t border-amber-200">
                    <div className="text-xs uppercase tracking-widest font-bold text-stone-600 mb-1.5">Business purpose</div>
                    <p className="text-sm leading-relaxed text-stone-800">{r.dbd.purpose}</p>
                  </div>
                )}
                {r.dbd.address && r.dbd.address !== r.address && (
                  <div className="mt-4">
                    <div className="text-xs uppercase tracking-widest font-bold text-stone-600 mb-1.5">Registered address</div>
                    <p className="text-sm leading-relaxed text-stone-800">{r.dbd.address}</p>
                  </div>
                )}
              </section>
            )}

            {r.supplier_about && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold mb-1 text-stone-900 font-display">What they make</h2>
                <div className="text-xs text-stone-500 mb-3">As submitted by the company</div>
                <p className="text-sm leading-relaxed text-stone-700">{r.supplier_about}</p>
              </section>
            )}

            {site && (site.description || site.products?.length || site.certs?.length || site.export_markets?.length) && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold mb-1 text-stone-900 font-display">From the company website</h2>
                <div className="text-xs text-stone-500 mb-4">
                  As published on{" "}
                  <a href={site.url} rel="nofollow noopener" target="_blank" className="underline">
                    {site.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                  </a>{" "}
                  (read {site.checked}). Stated by the company, not checked by us.
                </div>
                {site.description && (
                  <blockquote className="text-sm leading-relaxed text-stone-700 border-l-4 border-stone-300 pl-4 mb-4">
                    {site.description}
                  </blockquote>
                )}
                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {site.products && site.products.length >= 2 && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs uppercase tracking-wider text-stone-500 font-semibold mb-1.5">Products and services listed</dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {site.products.map((p) => (
                          <span key={p} className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-xs">{p}</span>
                        ))}
                      </dd>
                    </div>
                  )}
                  {site.certs && site.certs.length > 0 && (
                    <Detail label="Certifications mentioned">{site.certs.join(" · ")}</Detail>
                  )}
                  {site.export_markets && site.export_markets.length > 0 && (
                    <Detail label="Export markets mentioned">{site.export_markets.join(" · ")}</Detail>
                  )}
                  {site.established && !r.dbd?.registered_date && (
                    <Detail label="In business since (per website)">{site.established}</Detail>
                  )}
                </dl>
              </section>
            )}

            {geo && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold mb-1 text-stone-900 font-display">Location and logistics</h2>
                <div className="text-xs text-stone-500 mb-4">Straight-line distances from the map pin. Road distance is longer.</div>
                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm mb-4">
                  {geo.hubs.map((h) => (
                    <Detail key={h.name} label={h.name}>{h.km < 1 ? "under 1" : Math.round(h.km).toLocaleString()} km</Detail>
                  ))}
                </dl>
                <p className="text-sm leading-relaxed text-stone-700">
                  {geo.nearbyTotal.toLocaleString()} other suppliers in this directory are within {geo.radiusKm} km
                  {geo.categoryLabel && <>, {geo.nearbySameCategory.toLocaleString()} of them in {geo.categoryLabel.toLowerCase()}</>}.
                </p>
                {geo.nearest.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {geo.nearest.map(({ s, km }) => (
                      <li key={s.id}>
                        <a href={`/supplier/${s.id}`} className="underline text-stone-800">{s.name}</a>
                        <span className="text-stone-500"> · {km < 1 ? "under 1" : km.toFixed(1)} km</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {!r.dbd?.purpose && r.yp?.description && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold mb-3 text-stone-900 font-display">About</h2>
                <p className="text-sm leading-relaxed text-stone-700">{r.yp.description}</p>
              </section>
            )}

            {/* Export & headcount — shown regardless of DBD match */}
            {(r.export_markets && r.export_markets.length > 0 || r.employee_range) && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold mb-4 text-stone-900 font-display">Company details</h2>
                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {r.export_markets && r.export_markets.length > 0 && (
                    <Detail label="Export markets">{r.export_markets.join(" · ")}</Detail>
                  )}
                  {r.employee_range && (
                    <Detail label="Employees">{r.employee_range}</Detail>
                  )}
                </dl>
              </section>
            )}

            {/* Reviews */}
            {reviews.length > 0 && (
              <section>
                <SectionHeading kicker="Buyer feedback" title={`Reviews (${reviews.length})`} />
                <p className="text-sm text-stone-600 mb-4">
                  Scraped from Google reviews — not edited or commissioned.
                </p>
                <div className="space-y-3">
                  {reviews.slice(0, 5).map((rev, i) => (
                    <blockquote key={i} className="border-l-4 border-amber-600 bg-white border border-stone-200 px-5 py-4 rounded-r-xl">
                      <p className="text-[15px] leading-relaxed text-stone-800">{rev.text}</p>
                      <footer className="mt-3 text-xs text-stone-500 flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-stone-700">{rev.reviewer || "Google reviewer"}</span>
                        {rev.rating > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-amber-700 font-bold">★ {rev.rating}</span>
                          </>
                        )}
                        {rev.date && (
                          <>
                            <span>·</span>
                            <span>{rev.date}</span>
                          </>
                        )}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </section>
            )}

            {showAds && <AdSlot slot="supplier-detail-mid" />}

            {/* RFQ — gold heavy CTA */}
            <section id="rfq" className="scroll-mt-20">
              <div className="cert-frame rounded-2xl p-6 mb-2">
                <h2 className="text-2xl font-bold text-amber-900 font-display">Request a quote from {r.name}</h2>
                <p className="text-sm text-amber-900/85 mt-1">
                  Tell us what you need — we&apos;ll forward to the supplier and copy you on the response. Free for you — if we broker an order, the factory pays the fee.
                </p>
                <div className="mt-3 flex items-center gap-3 flex-wrap">
                  <ShortlistButton id={r.id} name={r.name} cityLabel={r.city_label} variant="full" />
                  <FavoriteButton id={r.id} name={r.name} cityLabel={r.city_label || ""} variant="full" />
                  <span className="text-xs text-amber-900/70">Comparing several? Add them and request one quote from your shortlist.</span>
                </div>
                <div className="mt-4 pt-4 border-t border-amber-200">
                  <ShareButton
                    url={`/supplier/${r.id}`}
                    title={`${r.name}${r.city_label ? ` — ${r.city_label}` : ""} · Thai Supplier`}
                  />
                </div>
              </div>
              <RfqForm
                locale="en"
                supplierName={r.name}
                supplierUrl={`https://thaisupplyhub.com/supplier/${r.id}`}
              />
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
              <div>
                <div className="text-[10px] uppercase tracking-widest font-bold text-stone-500 mb-1">Address</div>
                <div className="text-sm text-stone-800 leading-relaxed">{r.address || "—"}</div>
              </div>
              {r.lat && r.lng && (
                <MapEmbed lat={r.lat} lng={r.lng} name={r.name} height={200} />
              )}
              {(r.phone || r.website || r.maps_url) && (
                <div className="pt-3 border-t border-stone-200 space-y-2">
                  {r.phone && (
                    <div>
                      <div className="text-[10px] uppercase tracking-widest font-bold text-stone-500 mb-0.5">Phone</div>
                      <a href={`tel:${(r.phone || "").replace(/[^+\d]/g, "")}`} className="text-base text-stone-900 font-bold hover:text-amber-800 font-mono-data">{r.phone}</a>
                    </div>
                  )}
                  {r.website && (
                    <div>
                      <div className="text-[10px] uppercase tracking-widest font-bold text-stone-500 mb-0.5">Website</div>
                      <a href={r.website} target="_blank" rel="noopener nofollow" className="text-sm text-amber-800 hover:underline truncate block">
                        {r.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <CopySupplierInfo
              name={r.name}
              cityLabel={r.city_label}
              district={r.district}
              phone={r.phone}
              website={r.website}
              trustScore={trust.overall}
              supplierId={r.id}
              verified={!!r.dbd}
            />

            {r.website && (
              <EmbedBadgeCTA supplierId={r.id} verified={!!r.dbd} />
            )}

            {showAds && <AdSlot slot="supplier-sidebar" />}

            <RecentlyViewed excludeId={r.id} layout="col" maxItems={5} />

            {similar.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-2xl p-5">
                <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-3">
                  {r.estate_name ? `More in ${r.estate_name}` :
                   tsic ? "Same industry (TSIC)" :
                   "Similar suppliers"}
                </h3>
                <div className="divide-y divide-stone-100">
                  {similar.map((s) => (
                    <a key={s.id} href={`/supplier/${s.id}`} className="block py-2.5 group">
                      <div className="font-bold text-sm text-stone-900 group-hover:text-amber-800 leading-tight">{s.name}</div>
                      <div className="text-xs text-stone-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        {s.verified && <span className="text-amber-800 font-bold">✓ Verified</span>}
                        {s.years_in_business ? <span>{s.years_in_business}y</span> : null}
                        {s.dbd?.capital_thb ? <span>{formatCap(s.dbd.capital_thb)} cap.</span> : null}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Browse related */}
        <section className="mb-12 bg-stone-100 border border-stone-200 rounded-2xl p-6">
          <h2 className="text-lg font-bold mb-4 text-stone-900 font-display">Browse related</h2>
          <div className="flex flex-wrap gap-2">
            {r.categories.slice(0, 3).map((c) => (
              <a key={c} href={`/c/${c}`}
                 className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 rounded-full text-sm hover:border-stone-900 font-bold">
                {CATEGORY_ICONS[c] ?? "🏭"} All {CATEGORY_LABELS[c] ?? c} in Thailand
              </a>
            ))}
            {r.estate_name && isRealEstateSlug(r.estate_slug) && (
              <a href={`/estate/${r.estate_slug}`}
                 className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-400 rounded-full text-sm hover:border-amber-700 font-bold text-amber-900">
                🏘 All suppliers in {r.estate_name}
              </a>
            )}
            {r.city_label && (
              <a href={cityHref}
                 className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 rounded-full text-sm hover:border-stone-900 font-bold">
                📍 Suppliers in {r.city_label}
              </a>
            )}
            {(() => {
              const CAT_TO_BEST: Record<string, string> = {
                food_mfg: "food-manufacturers",
                electronics: "electronics-manufacturers",
                auto_parts: "auto-parts",
                warehouse: "warehouses",
                manufacturer: "manufacturers",
                industrial_estate: "industrial-estates",
              };
              const bestSlug = r.categories.map((c) => CAT_TO_BEST[c]).find(Boolean);
              if (bestSlug) {
                return (
                  <a href={`/best/${bestSlug}`}
                     className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-full text-sm hover:border-amber-600 font-bold text-amber-900">
                    🏆 Ranked list
                  </a>
                );
              }
              return null;
            })()}
            {r.boi_candidate && (
              <a href="/best/boi-eligible"
                 className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 rounded-full text-sm hover:border-stone-900 font-bold">
                ⭐ BOI-eligible factories
              </a>
            )}
            <a href="/best/highly-recommended"
               className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 rounded-full text-sm hover:border-stone-900 font-bold">
              ✓ Top verified suppliers
            </a>
            {(() => {
              const CAT_TO_GUIDE: Record<string, string> = {
                auto_parts: "thai-auto-parts-tier1-tier2",
                food_mfg: "thai-food-manufacturer-haccp-export",
                electronics: "thai-electronics-manufacturer-hdd-ems",
                warehouse: "laem-chabang-warehouse-logistics",
                industrial_estate: "eastern-seaboard-industrial-estates-compared",
                logistics: "thai-logistics-3pl-customs-guide",
                chemical: "thai-chemical-manufacturer-guide",
                rubber: "thai-rubber-products-sourcing-guide",
                textile: "thai-textile-apparel-oem-guide",
                packaging: "thai-packaging-manufacturer-guide",
                steel: "thai-steel-metal-fabrication-guide",
                machining: "thai-precision-machining-guide",
              };
              const guideSlug = r.categories.map((c) => CAT_TO_GUIDE[c]).find(Boolean);
              if (!guideSlug) return null;
              return (
                <a href={`/guide/${guideSlug}`}
                   className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-300 rounded-full text-sm hover:border-emerald-600 font-bold text-emerald-900">
                  📖 Sourcing guide
                </a>
              );
            })()}
          </div>
        </section>

        {related.length > 0 && (
          <section className="mb-12">
            <SectionHeading kicker="Similar companies" title="Related suppliers" />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {related.map((s) => (
                <SupplierCard key={s.id} r={s} />
              ))}
            </div>
          </section>
        )}
      </div>

      <SupplierJsonLd r={r} />
      <ProfilePageJsonLd r={r} />
      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        ...(r.city_label ? [{ name: r.city_label, url: cityHref }] : []),
        { name: r.name, url: `/supplier/${r.id}` },
      ]} />
    </article>
  );
}


function SectionHeading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-4">
      <div className="text-[10px] uppercase tracking-widest font-bold text-amber-700 mb-1">{kicker}</div>
      <h2 className="text-xl md:text-2xl font-bold text-stone-900 font-display">{title}</h2>
    </div>
  );
}

function Detail({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-widest font-bold text-stone-500">{label}</dt>
      <dd className={`mt-0.5 text-stone-900 ${mono ? "font-mono-data text-[13px]" : "text-sm"}`}>{children}</dd>
    </div>
  );
}
