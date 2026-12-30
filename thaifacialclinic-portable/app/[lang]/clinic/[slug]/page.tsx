import type { Metadata } from "next";
import { reviewExcerpt } from "@/lib/reviewExcerpt";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { loadClinics, getClinicBySlug } from "@/lib/data";
import { SITE, SUPPORTED_LANGS, t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import AeoSchema from "@/components/AeoSchema";
import TrustScoreRing from "@/components/TrustScoreRing";
import SourceBadges from "@/components/SourceBadges";
import Header from "@/components/Header";
import MiniDonut from "@/components/MiniDonut";
import ClinicBookingForm from "@/components/ClinicBookingForm";
import AfterSubmitFlow from "@/components/AfterSubmitFlow";
import PhotoLightbox from "@/components/PhotoLightbox";
import { showAffiliateLink, isPaidPartner } from "@/lib/partnerCheck";
import WishlistButton from "@/components/WishlistButton";
import PaymentPlansBadge from "@/components/PaymentPlansBadge";
import FreshScoreBadge from "@/components/FreshScoreBadge";
import TrustScoreExplainer from "@/components/TrustScoreExplainer";
import FullCostBreakdown from "@/components/FullCostBreakdown";
import TestimonialSubmitForm from "@/components/TestimonialSubmitForm";
import VisaInfoBar from "@/components/VisaInfoBar";
import ShareToFriend from "@/components/ShareToFriend";
import PriceLockGuarantee from "@/components/PriceLockGuarantee";
import MultiCityCompare from "@/components/MultiCityCompare";
import WaitingRoomTour from "@/components/WaitingRoomTour";
import AlternativeProcedures from "@/components/AlternativeProcedures";
import AgeGroupResults from "@/components/AgeGroupResults";
import SeasonalBestTime from "@/components/SeasonalBestTime";
import InstantQuoteButton from "@/components/InstantQuoteButton";
import EmergencyContactsBar from "@/components/EmergencyContactsBar";
import ClinicPhoneWidget from "@/components/ClinicPhoneWidget";
import StickyMobileCTA from "@/components/StickyMobileCTA";
import CollapsibleSection from "@/components/CollapsibleSection";
import WikiSummaryCard from "@/components/WikiSummaryCard";
import { loadWikiSummary } from "@/lib/wiki";
import { guidesForProcedures } from "@/lib/guides";
import { procedureSlug } from "@/lib/procedures";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const { clinics } = loadClinics();
  return SUPPORTED_LANGS.flatMap((lang) => clinics.map((c) => ({ lang, slug: c.slug })));
}

// 2026-12-31 GSC(12/1~28): 노출 상위 클리닉 중 60자가 넘어 잘리던 제목. 별점·리뷰수는 데이터에서 붙인다.
const TITLE_OVERRIDES: Record<string, { title: string; descName?: string }> = {
  "max-hair-clinic-by-dr-mac-89-9414e3": { title: "MAX HAIR CLINIC Ladprao 89 — Reviews", descName: "MAX HAIR CLINIC by Dr.Mac, Ladprao 89, Bangkok" },
  "3m-hairtransplant-by-masterpiece-hospital-ccdfc6": { title: "Masterpiece Hospital Bangkok 3M HairTransplant", descName: "3M HairTransplant at Masterpiece Hospital, Bangkok" },
};

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang; slug: string }> }): Promise<Metadata> {
  const { lang, slug } = await params;
  const c = getClinicBySlug(slug);
  if (!c) return {};
  const url = `${SITE.origin}/${lang}/clinic/${c.slug}/`;
  // 2026-08-06 감사:
  // (1) title 이 absolute 가 아니라서 app/layout.tsx 의 template 이 브랜드명을
  //     한 번 더 붙였다 — "…— Trust Score 59/100 — Thailand Hair Transplant Guide"
  //     로 135자가 되어 구글 표시 한도를 한참 넘겼다.
  // (2) description 이 스크랩한 구글 리뷰 원문(c.top_review_text)을 156자에서
  //     그대로 잘라 쓰고 있었다. 1인칭이고 단어 중간에서 끊기며 개행까지
  //     들어간 문장이 725개 클리닉 페이지 전부의 meta description 이었다.
  //     ("I had my hair transplant done here with Dr. Top. It's been 2 years…")
  //     리뷰 원문은 검색결과 설명으로 쓰기에 부적절하고, 남의 저작물이기도 하다.
  // 2026-08-14 감사: "Trust Score N/100"(자체 용어, 검색어 아님, ~22자) 대신
  // 실제 검색 신호(★평점·리뷰수)로. web/ 의 2026-07-31 동일 결론을 따른다.
  // 이 사이트 title 68%가 60자 초과였던 주범.
  // 2026-12-02 (GSC 28일): "병원명 + reviews" 검색어에서 4.8~10위인데 클릭 0
  // (beq hair center reviews 60노출 4.8위 등). 제목에 'Reviews' 가 없었다 —
  // 같은 계열인 botox·dental 사이트 병원 제목엔 이미 "Reviews & Prices" 가 있다.
  // 시술 라벨은 데이터로만: FUE/DHI/FUT 가 있거나 이름이 이식 병원이면 Hair Transplant.
  const nameSaysTransplant = /transplant|ปลูกผม/i.test(c.name);
  const doesTransplant = nameSaysTransplant || (c.procedures ?? []).some((p) => /^(FUE|DHI|FUT)$/.test(p));
  const kind = nameSaysTransplant ? "" : doesTransplant ? "Hair Transplant " : "Hair Clinic ";
  // 평점·리뷰수가 둘 다 있을 때만 숫자를 낸다 — "★0 from 0" 금지(짝꿍 셰퍼드 의견).
  const hasStars = !!c.rating && (c.review_count ?? 0) > 0;
  const stars = hasStars ? ` · ★${c.rating} (${c.review_count})` : "";
  // 긴 이름: 'Reviews' 가 60자 안에 보이도록 일반어("คลินิกปลูกผม", "by Dr.X")부터 뺀다.
  // 지점명(ลาดพร้าว89 등)은 검색어에 들어 있어 남긴다.
  const shortName = c.name
    .replace(/คลินิกปลูกผม(และ\S*)?/g, " ")
    .replace(/\s*by\s+Dr\.?\s*[^\s(]+/i, " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // 구글 업체명에 키워드를 이어 붙인 곳: " | " · " - " 앞 부분(상호+지점)만.
    .split(/\s[|\-–]\s/)[0]
    .trim() || c.name;
  const clippedName = shortName.length <= 52
    ? shortName
    : `${shortName.slice(0, 52).replace(/\s+\S*$/, "")}…`;
  const fullTitle = `${c.name} Reviews — ${kind}${c.city}${stars}`;
  // 2026-12-31: GSC 노출 상위인데 제목이 60자를 넘어 잘리던 곳만 손으로 고친 제목(몰티즈 통과 12/30).
  const override = TITLE_OVERRIDES[c.slug];
  const title =
    override ? `${override.title}${stars}`
    : fullTitle.length <= 70 ? fullTitle
    : `${c.name} Reviews${stars}`.length <= 70 ? `${c.name} Reviews${stars}`
    : `${clippedName} Reviews${stars}`;
  const procList = (c.procedures ?? []).slice(0, 3).join(", ");
  // 2026-12-31: "not an endorsement" 를 붙이고(몰티즈 통과), 155자를 넘으면 시술 문장부터 뺀다
  // (예전엔 .slice(0,155) 로 문장 중간이 잘렸다).
  const descName = override?.descName ?? c.name;
  const descParts = [
    hasStars
      ? `${descName} reviews: ★${c.rating} from ${(c.review_count ?? 0).toLocaleString("en")} Google reviews.`
      : `${descName} reviews.`,
    procList ? `${procList} in ${c.city}, Thailand.` : `${kind.trim() || "Hair transplant"} in ${c.city}, Thailand.`,
    `Trust Score ${c.trust_score}/100 — independent ranking, not an endorsement.`,
  ];
  const fullDesc = descParts.join(" ");
  const description = (fullDesc.length <= 155 ? fullDesc : [descParts[0], descParts[2]].join(" ")).slice(0, 155);
  const og = c.top_photo_url || `${SITE.origin}/opengraph-image`;
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      // 2026-12-22 감사: 번역이 없는 템플릿이라 영어판만 선언한다(비영어판은 noindex).
      languages: {
        en: `${SITE.origin}/en/clinic/${c.slug}/`,
        "x-default": `${SITE.origin}/en/clinic/${c.slug}/`,
      },
    },
    openGraph: { title, description, url, type: "article", siteName: SITE.name, images: [{ url: og, width: 1200, height: 630, alt: c.name }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
    other: { "thaifacial:trust_score": String(c.trust_score), "thaifacial:city": c.city },
    // en 외 4개 로케일은 아직 영어 본문을 그대로 복제해 보여준다
    // (app/sitemap.ts 주석 참조). 145곳 × 5언어 = 725 페이지가 빌드되는데
    // 그중 580개가 영어와 title·description·H1·본문이 사실상 동일한 중복이라,
    // 실번역이 들어오기 전까지는 색인 대상에서 빼고 링크만 따라가게 한다.
    // GSC "색인 안 됨 1.51K" 의 상당 부분이 이 중복이다 (2026-08-06 감사).
    robots: lang === "en" ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function ClinicPage({ params }: { params: Promise<{ lang: Lang; slug: string }> }) {
  const { lang, slug } = await params;
  const c = getClinicBySlug(slug);
  if (!c) notFound();
  const bundle = loadClinics();
  const wiki = loadWikiSummary(c.id, c.name);

  // Nearby clinics — same city, top trust_score, excluding self
  const nearbyClinics = bundle.clinics
    .filter((other) => other.slug !== c.slug && other.city === c.city)
    .sort((a, b) => b.trust_score - a.trust_score)
    .slice(0, 6);

  const relatedGuides = guidesForProcedures(c.procedures);
  const sourcePie = [
    { value: c.source_badges.google_reviews, color: "#3b82f6", label: "Google" },
    { value: c.source_badges.photos, color: "#8b5cf6", label: "Photos" },
    { value: c.source_badges.videos, color: "#ef4444", label: "YouTube" },
    { value: c.source_badges.bookimed * 30, color: "#0ea5e9", label: "Bookimed" },
    { value: c.source_badges.website * 5, color: "#94a3b8", label: "Website" },
  ].filter((s) => s.value > 0);

  const noFouc = `(function(){try{var s=localStorage.getItem('theme');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

  const partner = isPaidPartner(c);

  const citySlug = c.city.toLowerCase().replace(/\s+/g, "-");
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.origin}/${lang}/` },
      { "@type": "ListItem", position: 2, name: c.city, item: `${SITE.origin}/${lang}/city/${citySlug}/` },
      { "@type": "ListItem", position: 3, name: c.name, item: `${SITE.origin}/${lang}/clinic/${c.slug}/` },
    ],
  };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: noFouc }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <div className="mx-auto max-w-5xl px-4 pb-20">
        <Header lang={lang} />

        <nav className="mb-3 text-xs muted">
          <Link href={`/${lang}/`} className="hover:text-[rgb(var(--fg))]">Home</Link>
          <span className="mx-2">›</span>
          <Link href={`/${lang}/city/${citySlug}/`} className="hover:text-[rgb(var(--fg))]">{c.city}</Link>
          <span className="mx-2">›</span>
          <span>{c.name}</span>
        </nav>

        {/* Sticky booking CTA — desktop only; mobile uses the richer StickyMobileCTA below
            (both showing at once on mobile stacked/overlapped awkwardly). */}
        <a href="#booking" className="hidden sm:inline-block fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
          <span className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-5 py-3 text-sm font-bold text-white shadow-premium-lg ring-2 ring-gold-400/30 transition hover:bg-navy-800">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8 2 5 5 5 9c0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>
            Book consultation
          </span>
        </a>

        <main className="pt-2">
          {/* Premium hero card */}
          <div className="overflow-hidden rounded-[2rem] shadow-premium-lg ring-1" style={{ background: "rgb(var(--bg-elev))", borderColor: "rgb(var(--border))" }}>
            {/* Big photo with overlay */}
            <div className="relative aspect-[21/9] w-full bg-navy-900">
              {c.top_photo_url ? (
                <Image
                  src={c.top_photo_url}
                  alt={c.name}
                  fill
                  className="object-cover"
                  loading="eager"
                  priority
                  referrerPolicy="no-referrer"
                  sizes="100vw"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-navy-800 to-navy-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* Badges */}
              <div className="absolute left-4 top-4 flex flex-wrap gap-2 sm:left-6 sm:top-6">
                {partner && (
                  <span className="gold-ribbon inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wider shadow-lg">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1l3.09 6.26L22 8.27l-5 4.87 1.18 6.88L12 16.77l-6.18 3.25L7 13.14 2 8.27l6.91-1.01L12 1z"/></svg>
                    Verified Partner
                  </span>
                )}
                {c.is_suspected_viral && (
                  <span title="Rated 4.9 or higher on fewer than 8 Google reviews, so the rating says little yet" className="rounded-full bg-gray-700/95 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg">
                    Few reviews yet
                  </span>
                )}
              </div>

              {/* Trust score ring floating */}
              <div className="absolute right-4 top-4 grid place-items-center rounded-2xl bg-white/95 p-3 shadow-premium backdrop-blur sm:right-6 sm:top-6">
                <TrustScoreRing score={c.trust_score} size={64} stroke={5} />
              </div>

              {/* Name + location overlaid */}
              <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">
                  {c.category || "Hair Transplant Clinic"}
                </p>
                <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tighter-display sm:text-4xl lg:text-5xl">
                  {c.name}
                </h1>
                <p className="mt-2 text-sm text-white/85 sm:text-base">{c.address || c.city}</p>
              </div>
            </div>

            {/* Below-photo info bar with PRICE highlighted */}
            <div className="border-t" style={{ borderColor: "rgb(var(--border))" }}>
              <div className="grid grid-cols-2 sm:grid-cols-5">
                <div className="bg-gold-50 dark:bg-gold-950/30 p-4 text-center sm:p-5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gold-700 dark:text-gold-300">Starting price</div>
                  <div className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl text-gold-800 dark:text-gold-200">
                    {c.bookimed_price_from && !["", "nan"].includes(String(c.bookimed_price_from)) ? (
                      <>from {c.bookimed_price_from}</>
                    ) : (
                      <span className="text-base font-semibold">Get quote</span>
                    )}
                  </div>
                </div>
                {[
                  { label: "Trust Score", value: `${c.trust_score}/100` },
                  { label: "Google Rating", value: c.rating ? `${c.rating.toFixed(1)}★` : "—" },
                  { label: "Reviews", value: String(c.review_count ?? 0) },
                  { label: "Photos", value: String(c.photos_count) },
                ].map((s) => (
                  <div key={s.label} className="border-l p-4 text-center sm:p-5" style={{ borderColor: "rgb(var(--border))" }}>
                    <div className="text-[10px] font-bold uppercase tracking-wider muted">{s.label}</div>
                    <div className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">{s.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA row */}
            <div className="flex flex-wrap items-center gap-2 border-t p-5 sm:p-6" style={{ borderColor: "rgb(var(--border))" }}>
              <a href="#booking" className="btn-primary flex-1 min-w-0 sm:flex-none">
                Request consultation
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
              </a>
              {/* 2026-08-20: website_line_id 는 public/data/clinics.json 145곳 전부
                  빈 값이다(실측 0%) — 즉 이 LINE 버튼은 어느 페이지에도 뜬 적이
                  없고, 최상단 CTA 줄에 실제로 연결되는 연락 수단이 하나도 없었다.
                  phone 은 141곳(97%)이 갖고 있으므로 LINE 이 없을 때 통화 버튼으로
                  대체한다. LINE ID 가 채워지면 자동으로 LINE 이 우선한다. */}
              {c.website_line_id ? (
                <a href={`https://line.me/R/ti/p/@${c.website_line_id}`} target="_blank" rel="nofollow noopener"
                  className="inline-flex items-center gap-2 rounded-xl bg-mint-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-mint-700">
                  Contact via LINE
                </a>
              ) : c.phone ? (
                <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-black">
                  Call {c.phone}
                </a>
              ) : null}
              {c.bookimed_url && showAffiliateLink(c) && (
                <a href={c.bookimed_url} target="_blank" rel="nofollow sponsored noopener" className="btn-ghost">
                  Bookimed Quote ↗
                </a>
              )}
              {c.website && (
                <a href={c.website} target="_blank" rel="nofollow noopener" className="btn-ghost">
                  Official Site ↗
                </a>
              )}
              <div className="ml-auto"><SourceBadges c={c} compact /></div>
            </div>
          </div>

          {/* Analytics row — "Review trend" sparkline removed: it was a fabricated
              12-month random walk, not real data, which is a trust risk on a YMYL site. */}
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="card p-5">
              <div className="eyebrow">Source mix</div>
              <div className="mt-3 flex items-center justify-center">
                <MiniDonut segments={sourcePie} size={100} stroke={14} centerLabel={String(c.reviews_scraped_count || c.review_count || 0)} centerSub="signals" />
              </div>
            </div>
            <div className="card p-5">
              <div className="eyebrow">Languages</div>
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {(["en","ko","zh","ar"] as const).map((l) => (
                  <div key={l} className={`rounded-lg py-2.5 text-center text-[10px] font-bold uppercase tracking-wider ${c.languages[l] ? "bg-mint-100 text-mint-800 ring-1 ring-mint-200 dark:bg-mint-900/40 dark:text-mint-200" : "bg-[rgb(var(--bg))] muted"}`}>
                    <div className="text-sm">{l.toUpperCase()}</div>
                    <div className="text-[8px] mt-0.5 opacity-70">{c.languages[l] ? "Yes" : "—"}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Photo gallery — larger, masonry-style */}
          {c.photos_sample.length > 0 && (
            <section className="mt-12">
              <div className="mb-4 flex items-baseline justify-between">
                <div>
                  <div className="eyebrow">Photos</div>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tighter-display">Inside the clinic</h2>
                </div>
                <span className="text-xs muted tabular-nums">{c.photos_count} total</span>
              </div>
              <PhotoLightbox photos={c.photos_sample} clinicName={c.name} />
            </section>
          )}

          {/* Procedures */}
          {c.procedures.length > 0 && (
            <section className="mt-12">
              <div className="eyebrow">Treatments</div>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tighter-display">Techniques mentioned</h2>
              <p className="mt-1 text-xs muted">Named in the clinic&apos;s name, its published prices or its patients&apos; Google reviews. Ask the clinic for its full list.</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {c.procedures.map((p) => {
                  const slug = procedureSlug(p);
                  const cls = "block rounded-xl border bg-[rgb(var(--bg-elev))] px-4 py-2.5 text-sm font-bold transition hover:border-navy-700 hover:bg-navy-700 hover:text-white dark:hover:bg-gold-400 dark:hover:text-navy-950";
                  return (
                    <li key={p}>
                      {slug ? (
                        <Link href={`/${lang}/c/${slug}/`} className={cls} style={{ borderColor: "rgb(var(--border))" }}>{p}</Link>
                      ) : (
                        <span className={cls} style={{ borderColor: "rgb(var(--border))" }}>{p}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Reviews */}
          {c.reviews_sample.length > 0 && (
            <section className="mt-12">
              <div className="mb-4 flex items-baseline justify-between">
                <div>
                  <div className="eyebrow">Patient voices</div>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tighter-display">What Google reviewers say</h2>
                </div>
                <span className="text-xs muted">Sample of {(c.review_count ?? c.reviews_sample.length).toLocaleString()} Google reviews</span>
              </div>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 2026-11-17: 환자 본인 리뷰 먼저 — "안 가봤다"·"친구 따라갔다" 리뷰는 뒤로(지우진 않는다). */}
                {[...c.reviews_sample].sort((a, b) => Number(!!a.not_firsthand) - Number(!!b.not_firsthand)).slice(0, 3).map((r, i) => (
                  <li key={i} className="card p-5">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-[rgb(var(--bg))] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">{r.source}</span>
                      {r.rating !== null && (
                        <span className="text-xs font-bold tabular-nums text-gold-600">{"★".repeat(Math.round(r.rating))}</span>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed">"{reviewExcerpt(r.text)}"</p>
                    <div className="mt-3 flex items-center justify-between border-t pt-3 text-[11px] muted" style={{ borderColor: "rgb(var(--border))" }}>
                      <span className="font-semibold">Google review</span>
                      {r.date && <span>{r.date}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Video */}
          {c.top_video_id && (
            <section className="mt-12">
              <div className="eyebrow">Video</div>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tighter-display">{c.top_video_title || "On YouTube"}</h2>
              <div className="mt-4 aspect-video overflow-hidden rounded-2xl bg-black shadow-premium">
                <iframe
                  src={`https://www.youtube.com/embed/${c.top_video_id}`}
                  title={c.top_video_title || c.name}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            </section>
          )}

          {/* Wiki summary — bilingual LLM-generated. Hidden if not yet generated */}
          {wiki && (
            <div className="mt-6">
              <WikiSummaryCard summary={wiki} lang={lang} />
            </div>
          )}

          {/* Trust badges row */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <FreshScoreBadge generatedAt={bundle.generated_at} />
            <PaymentPlansBadge totalTHB={Number((c.bookimed_price_from || "").replace(/[^\d]/g, "")) || undefined} />
            <TrustScoreExplainer clinic={c} />
            <WishlistButton clinicId={c.id} variant="full" />
          </div>

          {/* Clinic phone + 24/7 contact */}
          <div className="mt-10">
            <ClinicPhoneWidget clinic={c} />
          </div>

          {/* Collapsible sections — mobile-friendly. Default-open: pricing + timeline */}
          <div className="mt-10 space-y-3">
            <CollapsibleSection title="Your procedure, day by day" emoji="⏰" defaultOpen>
              <div className="space-y-3 text-sm">
                <div className="rounded-xl border p-4" style={{ borderColor: "rgb(var(--border))" }}>
                  <p className="font-semibold mb-2">What to expect at {c.name}</p>
                  <ul className="space-y-1.5 muted">
                    <li>• <strong>Day 1:</strong> Consultation, scalp assessment, hairline design</li>
                    <li>• <strong>Day 2–3:</strong> Procedure day — typically 6–9 hours for FUE/DHI</li>
                    <li>• <strong>Days 3–10:</strong> Initial healing, avoid touching grafts</li>
                    <li>• <strong>Months 3–4:</strong> Shock loss phase — grafts shed, then regrow</li>
                    <li>• <strong>Month 12+:</strong> Full density visible</li>
                  </ul>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link href={`/${lang}/guide/fue-reviews/`} className="rounded-lg border px-3 py-1.5 font-semibold hover:bg-[rgb(var(--bg-elev))]" style={{ borderColor: "rgb(var(--border))" }}>
                    FUE patient reviews →
                  </Link>
                  <Link href={`/${lang}/guide/dhi-reviews/`} className="rounded-lg border px-3 py-1.5 font-semibold hover:bg-[rgb(var(--bg-elev))]" style={{ borderColor: "rgb(var(--border))" }}>
                    DHI patient reviews →
                  </Link>
                  <Link href={`/${lang}/guide/bangkok-hair-clinic-guide/`} className="rounded-lg border px-3 py-1.5 font-semibold hover:bg-[rgb(var(--bg-elev))]" style={{ borderColor: "rgb(var(--border))" }}>
                    Bangkok clinic guide →
                  </Link>
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Pricing & cost transparency" emoji="💰" defaultOpen>
              {/* 2026-11-17: 가격이 없는 병원에 ฿150,000 을 가정해 총비용을 보여주던 것 제거 — 그 병원 가격이 아니다. */}
              {Number((c.bookimed_price_from || "").replace(/[^\d]/g, "")) > 0 && (
                <FullCostBreakdown procedureTHB={Number((c.bookimed_price_from || "").replace(/[^\d]/g, ""))} />
              )}
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <Link href={`/${lang}/guide/thailand-vs-turkey/`} className="rounded-lg border px-3 py-1.5 font-semibold hover:bg-[rgb(var(--bg-elev))]" style={{ borderColor: "rgb(var(--border))" }}>
                  Thailand vs Turkey cost →
                </Link>
                <Link href={`/${lang}/guide/thailand-vs-korea/`} className="rounded-lg border px-3 py-1.5 font-semibold hover:bg-[rgb(var(--bg-elev))]" style={{ borderColor: "rgb(var(--border))" }}>
                  Thailand vs Korea cost →
                </Link>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Trust, safety & certifications" emoji="🛡️">
              {/* AwardsShowcase 제거 (2026-09-26): 실존 기관(Newsweek Best Hospitals,
                  TripAdvisor Travelers' Choice, MTQUA)이 준 적 없는 상을 연도까지
                  박아 145개 병원 페이지 전부에 띄우고 있었다. 수상 데이터가 실제로
                  생기면 그때 클리닉별 출처와 함께 붙인다.

                  CertificationsBar 도 같은 이유로 뺐다 — JCI·ISO 9001·태국의사협회를
                  하드코딩해놓고 "Accreditations across our partner clinics" 라고
                  띄우는데, 개별 병원 페이지의 "Trust, safety & certifications" 안에
                  있으면 그 병원 인증으로 읽힌다. JCI 는 검증 가능한 인증이라
                  없는 곳에 붙이면 그냥 거짓이다. (/about 에는 아직 남아 있다.) */}
              {/* 2026-11-17: GuaranteeBadge(">85% 생착 보증")·IntlPatientServices(공항 픽업·통역·호텔 할인)·
                  QnaCommunity(가짜 질문자 "Tom · 2 days ago")·GroupDiscount("친구와 10% 할인", 랜덤 코드)·
                  VirtualConsultBadge("무료 화상 상담") 제거 — 전부 존재하지 않는 서비스·사람이었다. */}
              <EmergencyContactsBar />
              <VisaInfoBar />
            </CollapsibleSection>

            <CollapsibleSection title="Personalized planning" emoji="🎯">
              <AgeGroupResults focus="hair" />
              <SeasonalBestTime focus="hair" />
              {/* AvailabilityHeatmap 제거 (2026-09-26): 예약 혼잡도를 클리닉 ID
                  해시로 만들어 "Book early"라고 띄우고 있었다. 의료관광 일정을
                  이 표 보고 잡는다. 실제 예약 데이터가 없으면 띄우지 않는다. */}
            </CollapsibleSection>

            <CollapsibleSection title="Community & social proof" emoji="💬">
              <TestimonialSubmitForm clinicName={c.name} />
              <AlternativeProcedures focus="hair" lang={lang} />
            </CollapsibleSection>

            <CollapsibleSection title="Quick actions & sharing" emoji="⚡" defaultOpen>
              <div className="flex justify-center">
                <InstantQuoteButton clinicId={c.id} clinicName={c.name} />
              </div>
              <ShareToFriend clinicName={c.name} url={`${SITE.origin}/${lang}/clinic/${c.slug}/`} />
            </CollapsibleSection>
          </div>

          {/* Owner lead funnel → bangkoktopclinic.com */}
          <aside className="mt-12 rounded-xl border-2 border-navy-200 bg-gradient-to-r from-navy-50 to-white p-5 dark:from-navy-950/40 dark:to-transparent dark:border-navy-800">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <div className="text-[10px] font-black uppercase tracking-widest text-navy-500 dark:text-navy-400 mb-1">Clinic owner?</div>
                <p className="font-bold text-base leading-snug">Is <span className="underline underline-offset-2 decoration-gold-400">{c.name}</span> your clinic?</p>
                <p className="text-sm muted mt-1">Get a free Trust Score dashboard, review alerts &amp; qualified patient leads via LINE.</p>
              </div>
              <a
                href={`https://bangkoktopclinic.com/?ref=hair&id=${encodeURIComponent(c.id)}`}
                target="_blank"
                rel="noopener"
                className="shrink-0 btn-primary whitespace-nowrap"
              >
                Claim free dashboard →
              </a>
            </div>
          </aside>

          {/* Related guides — internal SEO linking */}
          {relatedGuides.length > 0 && (
            <section className="mt-12">
              <h2 className="font-display text-2xl font-bold tracking-tighter-display mb-4">Related guides</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedGuides.map((g) => (
                  <Link key={g.slug} href={`/${lang}/guide/${g.slug}/`} className="card card-hover p-4">
                    <div className="font-display text-base font-bold leading-tight">📖 {g.title}</div>
                    <div className="mt-1 text-xs muted line-clamp-2">{g.intro}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Nearby clinics — internal linking for crawl coverage */}
          {nearbyClinics.length > 0 && (
            <section className="mt-12">
              <h2 className="font-display text-2xl font-bold tracking-tighter-display mb-4">
                More hair transplant clinics in {c.city}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {nearbyClinics.map((n) => (
                  <Link
                    key={n.slug}
                    href={`/${lang}/clinic/${n.slug}/`}
                    className="card card-hover flex items-center gap-4 p-4"
                  >
                    {n.top_photo_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={n.top_photo_url} alt={n.name} className="h-14 w-14 rounded-xl object-cover shrink-0" referrerPolicy="no-referrer" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-sm leading-tight truncate">{n.name}</div>
                      <div className="text-xs muted mt-0.5">{n.city}{n.city !== c.city ? "" : ""}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold" style={{ color: n.trust_score >= 70 ? "#16a34a" : n.trust_score >= 50 ? "#d97706" : "#6b7280" }}>
                          Trust {n.trust_score}
                        </span>
                        {n.rating && <span className="text-xs muted">★ {n.rating.toFixed(1)}</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              <Link href={`/${lang}/city/${c.city.toLowerCase().replace(/\s+/g, "-")}/`} className="mt-4 inline-flex text-sm font-semibold" style={{ color: "rgb(var(--accent))" }}>
                See all {c.city} clinics →
              </Link>
            </section>
          )}

          {/* Booking form — primary conversion point */}
          <section id="booking" className="mt-16 scroll-mt-20">
            <div className="mb-5 text-center">
              {partner ? (
                <span className="gold-ribbon inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider shadow">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1l3.09 6.26L22 8.27l-5 4.87 1.18 6.88L12 16.77l-6.18 3.25L7 13.14 2 8.27l6.91-1.01L12 1z"/></svg>
                  Direct booking with Verified Partner
                </span>
              ) : (
                <div className="eyebrow justify-center">Get started</div>
              )}
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tighter-display sm:text-4xl">
                Book a consultation with {c.name.split(" ").slice(0, 3).join(" ")}
              </h2>
              <p className="mt-2 text-sm muted">Free. No commitment.</p>
            </div>
            <ClinicBookingForm
              lang={lang}
              clinicId={c.id}
              clinicName={c.name}
              procedures={c.procedures}
            />
            <div className="mt-8">
              <AfterSubmitFlow lang={lang} />
            </div>
          </section>

          {/* AEO Schema + FAQ HTML block */}
          <AeoSchema c={c} lang={lang} />
        </main>
      </div>

      {/* Mobile-only sticky CTA */}
      <StickyMobileCTA
        clinicName={c.name}
        priceFrom={Number((c.bookimed_price_from || "").replace(/[^\d]/g, "")) || undefined}
        rating={c.rating ?? undefined}
      />
    </>
  );
}
