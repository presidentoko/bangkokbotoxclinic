import type { Metadata } from "next";
import Link from "next/link";
import { tFor } from "@/lib/i18n";
import { isLang, SITE, hreflangAlternates, cityLabel, localeFor, ogLocale } from "@/lib/site";
import { listCities, getAllPlaces, loadCity } from "@/lib/data";
import { aggregateThemeCounts } from "@/lib/theme-stats";
import { PlaceCard } from "@/components/PlaceCard";
import { Faq } from "@/components/Faq";
import { ReviewQuotes, type QuoteItem } from "@/components/ReviewQuotes";
import { TagCloud } from "@/components/TagCloud";
import { ArrowRightIcon } from "@/components/Icon";
import { RecommendedForYou } from "@/components/RecommendedForYou";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { SurpriseMeButton } from "@/components/SurpriseMeButton";
import { isRelevantCategory } from "@/lib/categories";
import { isSpaMassagePlace } from "@/lib/content-policy";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = tFor(lang);
  return {
    title: lang === "en"
      ? { absolute: "Thailand massage & spa guide — what real reviews say | chillanel" }
      : `${SITE.name} — ${t.home.heroTitle}`,
    description: t.home.heroSub,
    alternates: { canonical: `/${lang}`, languages: hreflangAlternates((l) => `/${l}`) },
    openGraph: { url: `${SITE.origin}/${lang}`, siteName: SITE.name, locale: ogLocale(lang), type: "website", images: [`${SITE.origin}/opengraph-image`] },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tFor(lang);
  const cities = listCities();
  const latestMs = Math.max(0, ...cities.map((c) => new Date(loadCity(c).generatedAt).getTime()));
  const latestData = latestMs > 0 ? new Date(latestMs) : null;
  // Aggregated across every city with data, not just the first one
  // alphabetically — chillanel now ingests spa_output/{city}/ for multiple
  // cities, and a Bangkok-only homepage would never surface another city's
  // top places once it has data.
  // isRelevantCategory here too, not just city/[city]/page.tsx -- without
  // it, "Featured places" (sorted purely by rating+reviewCount) surfaced a
  // Pediatric clinic and a LUSH cosmetics store above real massage/spa
  // places, since nothing here ever excluded non-massage categories that
  // grid search picks up as noise.
  const allPlaces = getAllPlaces()
    .map(({ place }) => place)
    .filter((p) => isRelevantCategory(p.primaryType));
  // 2026-11-17: "Top rated" 첫 칸에 피부과(APEX)·물리치료(ReHappy)가 올라왔다.
  // 추천은 마사지·스파 업소만 (목록 노출 isRelevantCategory 보다 좁다).
  const featured = allPlaces
    .filter((p) => isSpaMassagePlace(p) && p.rating != null && p.reviewCount >= 10)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount)
    .slice(0, 9);
  const totalPlaces = allPlaces.length;
  const totalReviews = allPlaces.reduce((sum, p) => sum + p.reviews.length, 0);
  const totalMentions = allPlaces.reduce((sum, p) => sum + p.therapistMentions.length, 0);
  const themeAggregate = aggregateThemeCounts(allPlaces);

  // 인용은 리뷰어가 쓴 문장이다 — 테라피스트 이름은 "언급"으로만 붙인다(ReviewQuotes).
  const quotes: QuoteItem[] = allPlaces
    .filter((p) => isSpaMassagePlace(p) && p.therapistMentions.length > 0)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 8)
    .map((p) => ({
      quote: p.therapistMentions[0].quotes[0],
      mentionLabel: t.home.quoteMentions.replace("{name}", p.therapistMentions[0].name),
      placeName: p.name,
      placeId: p.id,
    }))
    .filter((q) => Boolean(q.quote));
  const browseHref = cities.length === 1 ? `/${lang}/city/${cities[0]}` : `/${lang}/city`;
  // Count from the already-filtered allPlaces, not loadCity(city).places.length
  // (raw, unfiltered) -- otherwise this card said "2,609 places" while
  // clicking into that city's own page said "2,157 places", the exact
  // discrepancy a visitor would notice and lose trust over.
  const cityCards = cities
    .map((city) => ({ city, count: allPlaces.filter((p) => p.city === city).length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div>
      {/* Full-bleed premium hero — extra bottom padding leaves room for the
          floating stat card below to overlap it, instead of every section
          stacking as an even, uniform band. */}
      <section className="relative overflow-hidden bg-ink text-on-ink sm:mx-[calc(50%-50vw)] px-6 sm:px-0 pb-24 sm:pb-32">
        <div className="spa-glow bg-accent w-[420px] h-[420px] -top-40 -left-32" aria-hidden="true" />
        <div className="spa-glow bg-accent-warm w-[360px] h-[360px] top-10 right-0" aria-hidden="true" />
        <div className="relative max-w-5xl mx-auto px-0 sm:px-6 pt-20 sm:pt-32">
          {totalPlaces > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 backdrop-blur px-3.5 py-1.5 text-xs font-semibold text-on-ink-muted mb-7">
              <span className="text-accent-warm" aria-hidden="true">✦</span>
              {t.home.trustBadge.replace("{count}", String(Math.floor(totalPlaces / 10) * 10))}
            </div>
          )}
          <h1 className="font-display italic font-semibold text-4xl sm:text-6xl md:text-7xl tracking-tight leading-[1.08] max-w-3xl">
            {t.home.heroTitle}
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-on-ink-muted max-w-xl leading-relaxed">
            {t.home.heroSub}
          </p>
          {/* 2026-12-25: 갱신일 표시 (GPT 인용 점검). 도시 데이터 중 가장 최근 빌드 시각. */}
          {latestData && (
            <p className="mt-3 text-xs text-on-ink-muted/80">
              {t.place.dataUpdatedLabel.replace(
                "{date}",
                latestData.toLocaleDateString(localeFor(lang), { year: "numeric", month: "long", day: "numeric" })
              )}
            </p>
          )}
          {cities.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 mt-10">
              <Link
                href={browseHref}
                className="group inline-flex items-center gap-2 rounded-full bg-accent-warm text-ink font-semibold px-7 py-3.5 shadow-lg shadow-accent-warm/20 hover:shadow-xl hover:shadow-accent-warm/30 hover:-translate-y-0.5 transition"
              >
                {t.home.ctaBrowse}
                <ArrowRightIcon className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <SurpriseMeButton lang={lang} />
              {/* 2026-09-07: Watchlist 를 푸터에서 히어로 끌어올렸다.
                  사이트에서 제일 공유되기 좋은 페이지인데 하단 링크 하나라
                  방문자도 크롤러도 사실상 닿지 않았다. */}
              <Link
                href={`/${lang}/watchlist`}
                className="text-sm font-semibold text-on-ink-muted hover:text-on-ink transition-colors underline decoration-white/20 underline-offset-4"
              >
                {t.place.wlTitle}
              </Link>
              <Link
                href={`/${lang}/guide`}
                className="text-sm font-semibold text-on-ink-muted hover:text-on-ink transition-colors underline decoration-white/20 underline-offset-4"
              >
                {t.nav.guides}
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Floating stat card — deliberately breaks the hero/content boundary
          instead of the stats living inside the dark band as another
          stacked strip. */}
      {totalPlaces > 0 && (
        <div className="max-w-5xl mx-auto px-4">
          <div className="relative -mt-14 sm:-mt-20 rounded-3xl bg-bg-elev border border-border shadow-2xl shadow-ink/20 grid grid-cols-3 divide-x divide-border">
            {[
              { value: totalPlaces, label: t.home.stats.places },
              { value: totalReviews, label: t.home.stats.reviews },
              { value: totalMentions, label: t.home.stats.therapists },
            ].map((s) => (
              <div key={s.label} className="px-3 py-6 sm:py-8 text-center">
                <div className="font-display text-2xl sm:text-4xl font-semibold tabular-nums text-accent">
                  {s.value.toLocaleString(localeFor(lang))}+
                </div>
                <div className="text-[11px] sm:text-xs text-muted mt-1.5 leading-snug">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editorial split, no card container — deliberately different rhythm
          from the bordered cards everywhere else on the page. */}
      <section className="bg-bg-elev border-y border-border sm:mx-[calc(50%-50vw)] px-6 sm:px-0 mt-16 sm:mt-24">
        <div className="max-w-5xl mx-auto px-0 sm:px-6 py-14 sm:py-20 grid md:grid-cols-[1.1fr_1fr] gap-8 md:gap-14 items-center">
          <h2 className="font-display italic text-3xl sm:text-4xl leading-snug">{t.home.philosophyTitle}</h2>
          <div>
            <p className="text-muted leading-relaxed text-base sm:text-lg">{t.home.philosophyBody}</p>
            <p className="mt-5 text-xs text-muted/80 leading-relaxed border-l-2 border-accent-warm/40 pl-3">
              {t.home.manifesto}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 py-14 sm:py-16">
        {featured.length > 0 && (
          <section className="mb-16">
            <h2 className="font-display italic text-2xl sm:text-3xl mb-6">{t.home.featuredTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 sm:auto-rows-[1fr] gap-5">
              {featured.map((place, i) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  lang={lang}
                  editorsPick={i === 0}
                  size={i === 0 ? "large" : "default"}
                />
              ))}
            </div>
          </section>
        )}

        <RecentlyViewed lang={lang} />

        <RecommendedForYou lang={lang} />

        {cityCards.length > 1 && (
          <section className="mb-16">
            <h2 className="font-display italic text-2xl sm:text-3xl mb-6">{t.cities.title}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {cityCards.map(({ city, count }) => (
                <Link
                  key={city}
                  href={`/${lang}/city/${city}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-bg-elev p-5 hover:border-accent hover:shadow-sm transition"
                >
                  <span className="font-display italic text-xl font-semibold">{cityLabel(city, lang)}</span>
                  <span className="text-sm text-muted tabular-nums">
                    {count.toLocaleString(localeFor(lang))} {t.city.placeCount}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <ReviewQuotes title={t.home.quotesTitle} items={quotes} lang={lang} />

        {themeAggregate.length > 0 && (
          <section className="mb-14">
            <h2 className="font-display italic text-2xl sm:text-3xl mb-6">{t.home.trendingTitle}</h2>
            <TagCloud items={themeAggregate} lang={lang} linkToService max={15} />
          </section>
        )}

        <Faq title={t.home.faqTitle} items={t.home.faq} />
      </div>
    </div>
  );
}
