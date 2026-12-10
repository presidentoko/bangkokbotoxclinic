import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { tFor } from "@/lib/i18n";
import { isLang, SITE, hreflangAlternates, cityLabel, ogLocale } from "@/lib/site";
import { listCities, loadCity } from "@/lib/data";
import { isRelevantCategory } from "@/lib/categories";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PlaceCard } from "@/components/PlaceCard";
import { districtLabel } from "@/lib/district-labels";
import { buildWatchlist, type FlagKey } from "@/lib/verdict";

// Chillanel Watchlist — 리뷰 마이닝 경보를 도시별로 모은 공유용 페이지.
// 2026-09-05: place 페이지의 Chillanel Check 신호(≥2건 리뷰에서 같은 불만)를
// 한 곳에 모았다. SNS에 뿌릴 수 있는 "우리만 만들 수 있는" 콘텐츠이자,
// 666곳의 경고 신호를 잠자게 두지 않는 내부 링크 허브다.
//
// 공정성 원칙: 실명 비난이 아니라 "읽은 리뷰 M건 중 N건이 X를 언급"이라는 숫자만.
// 같은 기준으로 신호 0인 클린 리스트를 나란히 실어 경보가 아니라 검증임을 보인다.
//
// 2026-11-17 (사장님 점검 5번): 태국 명예훼손은 형사다. 업소 이름 옆에 🚩·"scam"
// 원문 인용을 싣는 페이지는 사이트를 소송 대상으로 만든다. 그래서
//  - 리뷰 원문 인용을 없앴다 — 유형 + 건수 + 분모만.
//  - 🚩/⚠️ 표식과 "경고" 어휘를 뺐다.
//  - 마사지·스파 업소만, 비율 기준(lib/complaints.ts isFlagged), 호텔·리조트 제외.
// 여기에 인용을 다시 넣지 말 것.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = tFor(lang);
  return {
    title: `${t.place.wlTitle} — ${SITE.name}`,
    description: t.place.wlMetaDesc,
    alternates: {
      canonical: `/${lang}/watchlist`,
      languages: hreflangAlternates((l) => `/${l}/watchlist`),
    },
    openGraph: { url: `${SITE.origin}/${lang}/watchlist`, siteName: SITE.name, locale: ogLocale(lang), type: "website", images: [`${SITE.origin}/opengraph-image`] },
  };
}

export default async function WatchlistPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tFor(lang);
  const p = t.place;
  // "3 of 60 reviews" + "mention rude staff"
  const flagLabels: Record<FlagKey, string> = {
    overcharge: p.flagOvercharge, tipPressure: p.flagTipPressure,
    upsell: p.flagUpsell, hygiene: p.flagHygiene, rude: p.flagRude,
  };

  const cities = listCities().map((city) => {
    // buildWatchlist 가 마사지·스파 업소(isSpaMassagePlace)만 남긴다.
    const places = loadCity(city).places.filter((pl) => isRelevantCategory(pl.primaryType));
    const wl = buildWatchlist(places);
    return { city, flagged: wl.flagged.slice(0, 15), clean: wl.clean.slice(0, 6) };
  });

  return (
    <div className="max-w-3xl mx-auto px-4 pt-10 sm:pt-12 pb-16">
      {/* place 페이지와 같은 잉크 히어로 밴드 — 사이트의 리듬 언어 */}
      <section className="relative overflow-hidden bg-ink text-on-ink -mx-4 -mt-10 sm:-mt-12 sm:mx-[calc(50%-50vw)] mb-10">
        <div className="spa-glow bg-accent w-[320px] h-[320px] -top-24 -left-24" aria-hidden="true" />
        <div className="spa-glow bg-accent-warm w-[280px] h-[280px] -bottom-24 -right-16" aria-hidden="true" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-8 sm:pb-10">
          <Breadcrumbs
            variant="ink"
            items={[
              { name: t.nav.home, href: `/${lang}` },
              { name: p.wlTitle, href: `/${lang}/watchlist` },
            ]}
          />
          <h1 className="font-display italic font-semibold text-3xl sm:text-5xl mb-4 tracking-tight leading-[1.12]">
            {p.wlTitle}
          </h1>
          <p className="text-on-ink-muted max-w-xl leading-relaxed">{p.wlHeroSubtitle}</p>
        </div>
      </section>

      {cities.map(({ city, flagged, clean }) => (
        <section key={city} className="mb-14">
          <h2 className="font-display italic text-2xl sm:text-3xl mb-1">{cityLabel(city, lang)}</h2>

          {flagged.length > 0 && (
            <>
              <h3 className="text-sm font-bold mt-5 mb-1">
                {p.wlRedTitle}
              </h3>
              <p className="text-xs text-muted mb-4 max-w-xl">{p.wlMethodNote}</p>
              <div className="space-y-3">
                {flagged.map((e) => (
                  <div key={e.place.id} className="rounded-xl border border-border bg-bg-elev p-4">
                    <div className="flex items-baseline justify-between gap-3 flex-wrap">
                      <Link
                        href={`/${lang}/place/${e.place.id}`}
                        className="font-semibold hover:text-accent transition-colors"
                      >
                        {e.place.name}
                      </Link>
                      <span className="text-xs text-muted tabular-nums shrink-0">
                        {e.place.rating != null && <>★{e.place.rating.toFixed(1)} · </>}
                        {e.place.reviewCount} {p.reviewCountLabel}
                        {e.place.district && <> · {districtLabel(e.place.district, lang)}</>}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-sm text-muted">
                      {e.flags.map((f) => (
                        <li key={f.key}>
                          {p.flagMentions.replace("{n}", String(f.count)).replace("{total}", String(f.analysed))}{" "}
                          {flagLabels[f.key]}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}

          {clean.length > 0 && (
            <>
              <h3 className="text-sm font-bold mt-8 mb-1 text-accent">{p.wlCleanTitle}</h3>
              <p className="text-xs text-muted mb-4 max-w-xl">{p.wlCleanSubtitle}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {clean.map((pl) => (
                  <PlaceCard key={pl.id} place={pl} lang={lang} />
                ))}
              </div>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
