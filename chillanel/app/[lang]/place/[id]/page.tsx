import type { Metadata } from "next";
import { reviewExcerpt } from "@/lib/reviewExcerpt";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isIndexablePlace, INDEX_MIN_REVIEWS, INDEX_MIN_ANALYSED, DISPLAY_MIN_REVIEWS } from "@/lib/indexing";
import { tFor } from "@/lib/i18n";
import { isLang, SITE, hreflangAlternates, cityLabel, localeFor, ogLocale } from "@/lib/site";
import { getAllPlaces, loadCity, findPlaceByIdFast } from "@/lib/data";
import { categoryBadgeLabel, isRelevantCategory } from "@/lib/categories";
import { TherapistMentions } from "@/components/TherapistMentions";
import { LocalBusinessJsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { RatingBars, hasRatingData } from "@/components/RatingBars";
import { TagCloud } from "@/components/TagCloud";
import { PlaceCard } from "@/components/PlaceCard";
import { ProsList } from "@/components/ProsList";
import { PlaceActions } from "@/components/PlaceActions";
import { TrustScoreDetail } from "@/components/TrustScoreDetail";
import { Faq } from "@/components/Faq";
import { CorrectionForm } from "@/components/CorrectionForm";
import { RecordView } from "@/components/RecordView";
import { ShareButton } from "@/components/ShareButton";
import { ArrowRightIcon } from "@/components/Icon";
import { themeLabel, themeEmoji } from "@/lib/theme-labels";
import { districtLabel, slugifyDistrict } from "@/lib/district-labels";
import { priceMedian, priceRange } from "@/lib/summary";
import { relatedPlaces } from "@/lib/related";
import type { Review } from "@/lib/types";
import VerificationCheck from "@/components/VerificationCheck";
import LicenseCheck from "@/components/LicenseCheck";
import InsightsCard from "@/components/InsightsCard";
import LocalReadingCard from "@/components/LocalReadingCard";
import { PlaceExplore } from "@/components/PlaceExplore";
import { insightFaq, pageSummary } from "@/lib/insights-text";

// 2026-10-22: 리뷰는 짧은 인용으로만, 작성자 이름 없이 (사용자 결정 — 페이지당
// 인용 3개). 구글 리뷰 원문을 최대 20개 통째로 싣던 것은 구글 지도와 같은 글의
// 복제였다. 고유 콘텐츠는 위쪽 분석(분위기·서비스 테마·평점 분포·검증)이다.
function ReviewItem({ review, anonymousLabel }: { review: Review; anonymousLabel: string }) {
  return (
    <div className="rounded-xl border border-border bg-bg-elev p-4">
      <div className="flex items-center gap-2.5 mb-1.5">
        <span className="font-semibold text-sm">{anonymousLabel}</span>
        {review.rating != null && <span className="text-xs text-accent font-bold">★ {review.rating}</span>}
        <span className="text-muted text-xs">{review.relativeDate}</span>
      </div>
      <p className="text-sm text-muted leading-relaxed">{reviewExcerpt(review.text)}</p>
    </div>
  );
}

// 빌드타임에 미리 만드는 건 리뷰가 충분한 곳만. 나머지는 첫 요청 때 생성해서
// 캐시한다(아래 dynamicParams=true).
//
// 왜 (2026-08-10): 장소 5,183곳 × 언어 3개 = 15,549 페이지가 되면서 Vercel 배포가
//   Running onBuildComplete from Vercel
//   Error: Maximum call stack size exceeded
// 로 죽었다. 빌드 자체(정적 생성 15,681개)는 성공하고 그 다음 Vercel 후처리 훅이
// 라우트를 재귀 처리하다 스택을 넘겼다. 방콕은 아직 수집 중이라 그대로 두면 계속 는다.
//
// 임계값 50의 근거 — 실측 분포:
//   리뷰  10+ : 4,371곳 → 13,113 페이지
//   리뷰  50+ : 2,236곳 →  6,708 페이지   ← 채택 (현재의 43%)
//   리뷰 100+ : 1,461곳 →  4,383 페이지
// 6,708 이면 터진 지점의 절반 이하라 방콕이 더 쌓여도 여유가 있다.
//
// SEO 손실은 없다: 걸러진 롱테일도 dynamicParams 로 접근 가능하고 정상 200 을 낸다.
// ⚠️ 2026-10-01: 이 문장은 **2026-10-01 까지 사실이 아니었다.** 부모
// [lang]/layout.tsx 의 dynamicParams=false 가 (lang,id) 조합을 고정해서,
// 리뷰 50 미만 4,662곳이 전부 404 였다(라이브 실측: 50 경계로 200/404 가
// 정확히 갈림). 부모의 false 를 걷어내서 이제 참이 됐다. 그 줄을 다시
// 넣으면 이 사이트의 내부 링크 77%(파타야 기준)가 또 깨진다.
// ISR 쓰기 부담도 낮다 — 이 페이지엔 revalidate 가 없어서 한 번 생성되면 다음
// 배포까지 캐시되므로, 페이지당 쓰기가 1회다 (Hobby ISR Writes 한도에 안전).
// 2026-11-13 Cloudflare 이전: 위 설명은 Vercel 시절 것. 이제 사이트에 보이는 장소
// 전부(리뷰 20+, DISPLAY_MIN_REVIEWS)를 프리렌더하고 dynamicParams=false 다.
// Worker 는 data/*.json 을 런타임에 못 읽어 요청 시 렌더가 500 이 되기 때문.
// 20 미만은 데이터 로드 단계에서 빠져 목록·지도·검색에 링크가 없다.
const PRERENDER_MIN_REVIEWS = DISPLAY_MIN_REVIEWS;

export function generateStaticParams() {
  return getAllPlaces()
    .filter(({ place }) => isRelevantCategory(place.primaryType) && (place.reviewCount ?? 0) >= PRERENDER_MIN_REVIEWS)
    .map(({ place }) => ({ id: place.id }));
}

// 프리렌더 목록에 없는 장소도 요청 시 생성한다. 없는 id 는 본문의 notFound()
// 로 404 를 낸다.
//
// ⚠️ 이 라우트는 [lang] 세그먼트에서 유일하게 dynamicParams=true 다. 그래서
// 여기만 "요청 시 렌더" 경로를 탄다. 상위에 Suspense 경계(loading.tsx)가 있으면
// 셸이 200 으로 먼저 flush 된 뒤 스트림 안에서 404 UI 만 그려져 soft 404 가
// 된다 — 로컬 프로덕션 빌드로 실측 확인했다(경계 있음 200 / 없음 404).
// 그래서 loading.tsx 를 [lang] 루트가 아니라 정적 세그먼트에만 둔다.
// 이 라우트 위에 loading.tsx / Suspense 를 추가하지 말 것.
// generateMetadata 에서 notFound() 를 던지는 것으론 해결되지 않는다(검증함) —
// 메타데이터도 같은 경계 안에서 해소되기 때문이다.
export const dynamicParams = false;

// Must agree with app/sitemap.ts's relevantPlaces filter: an off-topic
// place (pediatric clinic, cosmetics store, etc. -- present in the raw
// Google Places scrape but excluded from home/city listings) is excluded
// from the sitemap, so it must also 404 here rather than serve a page the
// sitemap doesn't advertise.
function findPlace(id: string) {
  const found = findPlaceByIdFast(id);
  return found && isRelevantCategory(found.place.primaryType) ? found : null;
}

// 2026-11-27: GSC 3개월 — 업체 페이지 820개 제목이 전부 "이름 — Reviews ★4.8 (690)", 설명은
// "Reviewers praise its friendly staff (100% of 18 mentions)…" 한 틀이라 10위 안 67개 페이지의
// 클릭률이 2% 미만이었다. 검색 결과 옆 구글 지도에 없는 것(업종·지역, 리뷰에 적힌 가격, 많이
// 언급된 시술·분위기)을 앞에 둔다. 색인 대상인 en 만 바꾼다.
function placeTitleEn(place: { name: string; rating?: number | null; reviewCount?: number | null; primaryType: string; district?: string | null }, city: string): string {
  const star = place.rating != null ? ` ★${place.rating.toFixed(1)} (${(place.reviewCount ?? 0).toLocaleString("en")})` : "";
  const where = place.district ? districtLabel(place.district, "en") : cityLabel(city, "en");
  const kind = categoryBadgeLabel(place.primaryType, "en") ?? "Massage";
  const long = `${place.name} — ${kind}, ${where}${star}`;
  if (long.length <= 70) return long;
  const mid = `${place.name} — ${where}${star}`;
  if (mid.length <= 70) return mid;
  return `${place.name} —${star || " Reviews"}`;
}

function placeDescriptionEn(
  place: { name: string; primaryType: string; district?: string | null; priceMentions?: number[]; serviceThemes?: { label: string; count: number }[]; moodKeywords?: { label: string; count: number }[] },
  city: string,
  summary: string | null,
): string {
  const where = [place.district ? districtLabel(place.district, "en") : null, cityLabel(city, "en")].filter(Boolean).join(", ");
  const kind = (categoryBadgeLabel(place.primaryType, "en") ?? "Massage place").toLowerCase();
  const parts: string[] = [`${kind.charAt(0).toUpperCase()}${kind.slice(1)} in ${where}.`];
  const range = priceRange((place.priceMentions ?? []).filter((n) => n >= 100 && n <= 20000));
  if (range) parts.push(range.min === range.max ? `Reviewers mention ฿${range.min.toLocaleString("en")}.` : `Reviewers mention ฿${range.min.toLocaleString("en")}–${range.max.toLocaleString("en")}.`);
  const theme = place.serviceThemes?.[0]?.label;
  const mood = place.moodKeywords?.[0]?.label;
  if (theme || mood) parts.push(`Known for ${[theme, mood].filter(Boolean).map((x) => x!.toLowerCase()).join(", ")}.`);
  if (summary) parts.push(summary);
  let out = "";
  for (const p of parts.join(" ").match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? []) {
    const next = (out ? out + " " : "") + p.trim();
    if (next.length > 158) break;
    out = next;
  }
  return out || reviewExcerpt(parts.join(" "), 155);
}

// 2026-12-09 GSC 28일: 노출은 있는데 클릭 0 인 업체 3곳. 검색어에 붙는 위치 표현(주소에 있는 것만)을 앞에 둔다.
const PLACE_META_EN: Record<string, { head: string; where: string }> = {
  "0x30da31b588677ba1_0x43c6780ac72d69ea": { head: "Dasy Massage & Spa at Stay with Nimman, Chiang Mai", where: "2nd floor, Stay with Nimman Hotel, Siri Mangkalajarn Rd, Chiang Mai" },
  "0x3051c13db8afb745_0x3d7defcd87717b53": { head: "Baanthai Luxury Massage Reviews, Ao Nang Krabi", where: "Ao Nang, Mueang Krabi District, Krabi" },
  "0x3051c00a32e8da43_0x92e2b38871f8aa9e": { head: "Ally Massage 3 Reviews, Ao Nang Krabi", where: "Ao Nang, Mueang Krabi District, Krabi" },
  "0x30fdabd01a735543_0xef66803a4d389f65": { head: "Kinn Retreat & Massage Reviews, Hua Hin", where: "64 Phet Kasem Rd, Hua Hin, Prachuap Khiri Khan" },
  // 2026-12-10 GSC 7일: "suthathip massage reviews" 노출23·클릭0·6.0위.
  "0x30e29f4a5c8f53bf_0xf9b6ba1e408a4c88": { head: "Suthathip Massage Reviews, Ratchadamri Bangkok", where: "13 Ratchadamri Rd, Lumphini, Pathum Wan, Bangkok" },
  // 2026-12-11 GSC 28일: "miyabi massage reviews" 노출52·클릭0, "amala massage krabi" 노출52·클릭0.
  "0x30da31eee938a021_0xed8b1b080f23537c": { head: "MIYABI Massage Reviews, Chang Khlan Chiang Mai", where: "Changklan Rd, Chang Khlan, Mueang Chiang Mai District, Chiang Mai" },
  "0x3051bf00603d0a09_0x6ce86051aede06c8": { head: "AMALA Massage Reviews, Ao Nang Krabi", where: "Ao Nang, Mueang Krabi District, Krabi" },
  // 2026-12-14 GSC 28일: "รีวิวของ terra nail spa" 노출103·4.9위·클릭0, "terra nail spa" 27/9.8. 주소는 페이지 JSON-LD 의 값.
  "0x30da3bd44331548f_0xfaab3f4b55f6ed1d": { head: "Terra Nail Spa Reviews รีวิว, Old City Chiang Mai", where: "98, 8 Rachadamnoen Rd, Old City, Si Phum, Mueang Chiang Mai District, Chiang Mai" },
  // 2026-12-16 GSC 28일: 페이지 노출162·7.1위·클릭0, "alina massage chiang mai" 37/0, "alina massage" 8/0. 주소는 페이지 JSON-LD 의 값.
  "0x30da3b00072e248b_0xb936b87e88e21945": { head: "Alina Massage & Nail Spa Reviews, Nimman Chiang Mai", where: "64 Siri Mangkalajarn Rd, Nimmanhaemin, Chiang Mai 50200" },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  const found = findPlace(id);
  if (!found) return {};
  // 2026-10-23: 우리 리뷰 집계 문장을 앞에 — 검색 스니펫이 별점·주소 대신
  // 이 사이트에만 있는 숫자를 보여주게 한다.
  const summary = pageSummary(found.place, lang);
  // 2026-08-23: 장소 상세는 en 한 벌만 색인시킨다.
  //
  // GSC 실측: 클릭 0 / 노출 17 (3개월) 인데 "크롤 후 미색인" 17,681 이 사이트맵
  // 17,115 와 사실상 같다 — 구글이 전부 크롤한 뒤 전부 색인을 거부했다.
  // 이유를 같은 장소의 세 언어를 받아 비교해 확인했다:
  //   /th 페이지의 태국어 글자 13%, /ko 의 한글 6%,
  //   세 언어 title 완전 동일, 본문 유사도 en↔th 86% / en↔ko 85%.
  // 장소 본문의 대부분은 리뷰 인용·주소·수치라 번역되지 않는다. 즉 권위 0 인
  // 새 도메인이 거의 같은 페이지 1만 7천 개를 내밀고 있었던 셈이고, 이건
  // 자동 생성 스팸과 구분되지 않는다.
  //
  // 그래서 th/ko 장소 페이지는 noindex + canonical→en 으로 내린다. 사이트맵도
  // en 만 싣는다(app/sitemap.ts). 17,115 → 5,658 로 줄어 "중복 묶음"이 아니라
  // "고유 페이지 5,658 개"로 보이게 하는 것이 목적이다.
  // 사용자에게는 그대로 보인다 — 링크를 끊지 않고 색인만 뺀다.
  //
  // ⚠️ 되돌릴 시점: en 장소가 실제로 색인되기 시작하면, th 를 **진짜 번역**으로
  // 채운 뒤 다시 색인시킨다. 태국 현지 스파 검색은 태국어라 th 는 결국 필요하다.
  // 지금 상태(13%)로 되살리면 같은 문제가 재발한다.
  // 2026-10-01: 리뷰가 적은 장소는 렌더는 하되 색인은 요청하지 않는다.
  //
  // [lang]/layout.tsx 의 dynamicParams=false 를 걷어내면서 4,662곳이 404 에서
  // 200 으로 돌아온다. 그대로 두면 권위 0 인 도메인이 얇은 페이지 4,662개를
  // 새로 내미는 셈이고, 이 사이트는 이미 "크롤 후 미색인 17,681" 을 맞고
  // 사이트맵을 17,115 → 5,658 로 줄여서 빠져나온 전력이 있다. 같은 실수를
  // 반복하지 않는다 — 링크는 살리고 색인만 뺀다.
  //
  // 2026-10-26: 판정은 lib/indexing.ts 하나로 모았다 — 리뷰 수 50(프리렌더와 같은
  // 선), 화면에 리뷰 1건 이상, 마사지·스파 주제 업종. 사이트맵·내부 링크도 같은
  // 함수를 쓴다. 셋이 갈리면 "사이트맵엔 있는데 noindex" 모순이 생긴다.
  const own = lang === "en" ? PLACE_META_EN[id] : undefined;
  const { rating, reviewCount } = found.place;
  const count = (reviewCount ?? 0).toLocaleString("en");
  const thin = !isIndexablePlace(found.place);
  const indexable = lang === "en" && !thin;
  return {
    // 2026-09-02: 평점·리뷰수를 title 에. 넷 중 이 사이트만 브랜드명만 달고
    // 있었는데 데이터에는 rating·reviewCount 가 이미 있었다. 검증 검색에서
    // 클릭을 만드는 건 사이트 이름이 아니라 "★4.8 (312)" 다.
    title: own && rating != null
      ? { absolute: `${own.head} ★${rating.toFixed(1)} (${count})` }
      : lang === "en"
      ? { absolute: placeTitleEn(found.place, found.city) }
      : found.place.rating != null
      ? `${found.place.name} — Reviews ★${found.place.rating.toFixed(1)} (${(found.place.reviewCount ?? 0).toLocaleString()})`
      : `${found.place.name} — ${SITE.name}`,
    // 2026-10-25: 155자 안으로 — 실측 225자라 검색 결과에서 잘려 끝이 "…" 였다.
    // 2026-11-22 감사: 인사이트 문장이 없는 곳은 summary 가 "Rated 4.8 from 57 reviews." 한 줄
    // 뿐이라 설명 195건이 70자 미만, 23종이 여러 페이지에서 똑같았다. 짧으면 업소명·주소를 붙인다.
    // 주소는 reviewExcerpt 의 문장 경계 절단에 맡기면 "No." 같은 약어에서 잘리므로 쉼표 경계로 직접 자른다.
    description: own && rating != null
      ? `${own.where}. Google rating ${rating.toFixed(1)} from ${count} reviews, with what reviewers mention.`
      : lang === "en" ? placeDescriptionEn(found.place, found.city, summary) : summary && summary.length < 80
      ? (() => {
          const full = `${found.place.name}: ${summary} ${found.place.address ?? ""}`.replace(/\s+/g, " ").trim();
          if (full.length <= 155) return full;
          const head = full.slice(0, 155);
          const cut = head.lastIndexOf(", ");
          return (cut > 80 ? head.slice(0, cut) : head.slice(0, head.lastIndexOf(" "))) + " …";
        })()
      : reviewExcerpt(
      summary
        ? summary
        : found.place.rating != null
            ? `${found.place.name}: ★${found.place.rating.toFixed(1)} (${found.place.reviewCount} reviews). ${found.place.address}`
            : found.place.address,
      155,
    ),
    alternates: {
      canonical: `/en/place/${id}`,
      ...(indexable ? { languages: hreflangAlternates((l) => `/${l}/place/${id}`) } : {}),
    },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: { url: `${SITE.origin}/${lang}/place/${id}`, siteName: SITE.name, locale: ogLocale(lang), type: "website", images: [`${SITE.origin}/opengraph-image`] },
  };
}

export default async function PlacePage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const found = findPlace(id);
  if (!found) notFound();
  const { city, place } = found;
  const t = tFor(lang);
  const label = cityLabel(city, lang);
  const badge = categoryBadgeLabel(place.primaryType, lang);
  const priceMedianValue = priceMedian(place.priceMentions);
  const priceRangeValue = priceRange(place.priceMentions);
  const summary = pageSummary(place, lang);
  const reviewFaq = insightFaq(place, lang);
  const cityData = loadCity(city);
  const related = relatedPlaces(place, cityData.places);
  // 3★ 이하 중 가장 낮은 평점의 실패 텍스트 있는 리뷰 하나 (정직 신호용)
  const criticalReview = [...place.reviews]
    .filter((r) => r.rating != null && r.rating <= 3 && r.text.trim().length > 0)
    .sort((a, b) => (a.rating ?? 9) - (b.rating ?? 9) || b.text.length - a.text.length)[0];
  // 에디토리얼 풀쿼트용 베스트 한 줄: 짧고 강한 고평점 리뷰
  const pullQuote = place.reviews
    .filter((r) => r.rating != null && r.rating >= 4 && r.text.trim().length >= 60 && r.text.trim().length <= 220)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.text.length - b.text.length)[0];
  // 인용은 합쳐서 3개: 풀쿼트 + 가장 비판적인 리뷰 + 나머지로 채움.
  const quoteBudget = 3 - (pullQuote ? 1 : 0) - (criticalReview ? 1 : 0);
  const visibleReviews = place.reviews
    .filter((r) => r !== pullQuote && r !== criticalReview && r.text.trim().length > 0)
    .slice(0, Math.max(0, quoteBudget));

  const faqItems = [
    reviewFaq,
    place.rating != null
      ? {
          q: t.place.ratingFaqQuestion.replace("{name}", place.name),
          a: t.place.ratingFaqAnswer
            .replace("{name}", place.name)
            .replace("{rating}", place.rating.toFixed(1))
            .replace("{reviewCount}", String(place.reviewCount)),
        }
      : null,
    place.address.trim()
      ? {
          q: t.place.locationFaqQuestion.replace("{name}", place.name),
          a: t.place.locationFaqAnswer.replace("{name}", place.name).replace("{address}", place.address),
        }
      : null,
    priceMedianValue != null
      ? {
          q: t.place.priceFaqQuestion.replace("{name}", place.name),
          a: t.place.priceFaqAnswer
            .replace("{name}", place.name)
            .replace("{price}", priceMedianValue.toLocaleString(localeFor(lang))),
        }
      : null,
    // 2026-12-12 GSC "…massage reviews" 계열 검색어(노출 있고 클릭 0)로 제목을 맞춘 장소만:
    // 본문에도 검색어 그대로의 질문과 수집한 리뷰 숫자만으로 만든 답을 둔다(추정·가격·효과 없음).
    lang === "en" && PLACE_META_EN[id] && place.rating != null && place.reviews.length >= 5
      ? (() => {
          const rated = place.reviews.filter((r) => r.rating != null);
          const high = rated.filter((r) => (r.rating ?? 0) >= 4).length;
          const low = rated.filter((r) => (r.rating ?? 9) <= 3).length;
          return {
            q: `What do reviews say about ${place.name}?`,
            a: `${place.name} is at ${PLACE_META_EN[id].where} and has a Google rating of ${place.rating.toFixed(1)} from ${place.reviewCount} reviews. Of the ${rated.length} reviews we collected with a star rating, ${high} give 4 or 5 stars and ${low} give 3 stars or fewer.${criticalReview ? " The lower-rated reviews are quoted on this page too, so you can read both sides before you book." : ""}`,
          };
        })()
      : null,
  ].filter((item) => item != null);

  return (
    <div className="max-w-3xl mx-auto px-4 pt-10 sm:pt-12 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-12">
      <LocalBusinessJsonLd place={place} lang={lang} description={summary} />
      <RecordView placeId={place.id} />
      {/* FAQPage schema is emitted once, by <Faq> further down -- this used
          to also call FaqJsonLd here with the same faqItems, emitting the
          identical FAQPage block twice on the page. */}
      {/* 2026-09-04: 상단을 홈과 같은 잎크 히어로 밴드로. 주 수요층(인스타·틱톡
          보고 온 모바일 유저)은 페이지 첫 인상으로 머무를지 결정한다 —
          균일한 회색 카드 나열 대신 홈의 디자인 언어(잎크+글로우+금밖 포인트)를 이식. */}
      <section className="relative overflow-hidden bg-ink text-on-ink -mx-4 -mt-10 sm:-mt-12 sm:mx-[calc(50%-50vw)] mb-8">
        <div className="spa-glow bg-accent w-[320px] h-[320px] -top-24 -left-24" aria-hidden="true" />
        <div className="spa-glow bg-accent-warm w-[280px] h-[280px] -bottom-24 -right-16" aria-hidden="true" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-8 sm:pb-10">
          <Breadcrumbs
            variant="ink"
            items={[
              { name: t.nav.home, href: `/${lang}` },
              { name: label, href: `/${lang}/city/${city}` },
              ...(place.district
                ? [{ name: districtLabel(place.district, lang), href: `/${lang}/district/${slugifyDistrict(place.district)}` }]
                : []),
              { name: place.name, href: `/${lang}/place/${place.id}` },
            ]}
          />
          {place.district && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 backdrop-blur px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-on-ink-muted mb-4">
              <span className="text-accent-warm" aria-hidden="true">✦</span>
              {districtLabel(place.district, lang)} · {label}
            </div>
          )}
          <h1 className="font-display italic font-semibold text-3xl sm:text-5xl mb-4 tracking-tight leading-[1.12] text-balance">{place.name}</h1>
          <div className="flex items-center flex-wrap gap-2 text-sm">
            {place.rating != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-warm text-ink font-bold px-3.5 py-1 shadow-lg shadow-accent-warm/20">
                <span aria-hidden="true">★</span> {place.rating.toFixed(1)}
              </span>
            )}
            <span className="text-on-ink-muted">
              {place.reviewCount} {t.place.reviewCountLabel}
            </span>
            {badge && (
              <span className="rounded-full border border-white/15 bg-white/5 backdrop-blur px-3 py-1 text-on-ink-muted font-medium">{badge}</span>
            )}
        {/* 2026-09-04: 가격을 첫 화면에. 리뷰에서 추출한 실측 가격(priceMentions)이
            1,437곳에 있는데 페이지 중반 가격 문단에만 있었다 — 검증 방문자의 3대
            질문은 "진짜 좋아? 얼마야? 어디야?"다. 상세 범위는 아래 문단이 계속 담당. */}
            {priceMedianValue != null && (
              <span className="rounded-full border border-accent-warm/40 bg-white/5 text-accent-warm font-semibold px-3 py-1">
                ฿{priceMedianValue.toLocaleString(localeFor(lang))}
                {priceRangeValue && priceRangeValue.min !== priceRangeValue.max ? "~" : ""}
              </span>
            )}
          </div>
        </div>
      </section>

      <TrustScoreDetail place={place} lang={lang} />

      {/* 2026-09-04: Chillanel Check — 구글과의 차별점. 별점 재배열이 아니라
          리뷰 원문 마이닝(바가지·팁강요·강매·위생·불친절) + 최근 추세 +
          지역 내 순위 + 지역 시세 비교 — 전부 빌드타임 계산. */}
      <LicenseCheck placeId={place.id} lang={lang} />
      <VerificationCheck place={place} cityPlaces={cityData.places} lang={lang} />
      <InsightsCard place={place} lang={lang} />
      <LocalReadingCard place={place} cityPlaces={cityData.places} lang={lang} />

      <PlaceActions placeId={place.id} t={t.place} />

      {summary && <p className="text-muted leading-relaxed mb-6 max-w-2xl">{summary}</p>}

      {/* 2026-10-28: 분위기 키워드("친절한 직원, 조용함")는 구글 AI 리뷰 요약과 같은 종류라
          분석 리뷰가 충분한 곳에서는 숫자 카드(InsightsCard)가 대신한다. */}
      {place.moodKeywords.length > 0 && (place.insights?.analysed ?? 0) < INDEX_MIN_ANALYSED && (
        <>
          <h2 className="text-xs uppercase tracking-wide text-muted font-semibold mb-2">{t.place.prosTitle}</h2>
          <ProsList items={place.moodKeywords} lang={lang} />
        </>
      )}

      {/* 데이터 블록 사이의 호흡 조절용 풀쿼트 — 홈의 세리프 리듬을 본문에도. */}
      {pullQuote && (
        <figure className="relative my-10 sm:my-12">
          <span className="absolute -top-8 -left-1 text-7xl font-display italic text-accent/15 select-none leading-none" aria-hidden="true">“</span>
          <blockquote className="relative font-display italic text-xl sm:text-2xl leading-relaxed pl-6 sm:pl-8 text-balance">
            {pullQuote.text.trim()}
          </blockquote>
          <figcaption className="pl-6 sm:pl-8 mt-3 text-xs text-muted">
            — {t.place.anonymousReviewer} · ★{pullQuote.rating} · {pullQuote.relativeDate}
          </figcaption>
        </figure>
      )}

      <div className="rounded-2xl border border-border bg-bg-elev p-5 mb-8">
        {place.address.trim() && (
          <>
            <div className="text-xs uppercase tracking-wide text-muted mb-1">{t.place.addressLabel}</div>
            <div className="mb-4">{place.address}</div>
          </>
        )}
        <div className="flex flex-wrap gap-2.5">
          {place.mapsUrl && (
            <a
              href={place.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-accent-warm text-ink font-semibold px-5 py-2.5 min-h-11 shadow-md shadow-accent-warm/20 hover:shadow-lg hover:shadow-accent-warm/30 hover:-translate-y-0.5 transition"
            >
              {t.place.viewOnMaps} <ArrowRightIcon className="w-4 h-4" />
            </a>
          )}
          {place.phone && (
            <a
              href={`tel:${place.phone.replace(/[^+\d]/g, "")}`}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-bg font-semibold px-5 py-2.5 min-h-11 hover:border-accent transition"
            >
              {t.place.callNow}
            </a>
          )}
          {place.website && /^https?:\/\//.test(place.website) && (
            <a
              href={place.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-bg font-semibold px-5 py-2.5 min-h-11 hover:border-accent transition"
            >
              {t.place.visitWebsite}
            </a>
          )}
          <ShareButton lang={lang} url={`${SITE.origin}/${lang}/place/${place.id}`} title={place.name} />
        </div>
        {priceMedianValue != null && (
          <p className="text-sm text-muted mt-4 pt-4 border-t border-border">
            {priceRangeValue && priceRangeValue.min !== priceRangeValue.max
              ? t.place.priceRangeLabelRange
                  .replace("{min}", priceRangeValue.min.toLocaleString(localeFor(lang)))
                  .replace("{max}", priceRangeValue.max.toLocaleString(localeFor(lang)))
              : t.place.priceRangeLabel.replace("{price}", priceMedianValue.toLocaleString(localeFor(lang)))}
          </p>
        )}
        {/* generatedAt was already computed at build time (scripts/build-data.mjs)
            and used for the sitemap's lastModified, but never shown to a
            human -- a visitor deciding whether to trust this listing has no
            way to tell if it's from last week or six months ago. */}
        <p className="text-xs text-muted mt-3 pt-3 border-t border-border">
          {t.place.dataUpdatedLabel.replace(
            "{date}",
            new Date(cityData.generatedAt).toLocaleDateString(localeFor(lang), { year: "numeric", month: "long", day: "numeric" })
          )}
        </p>
      </div>

      {/* Rating breakdown / service tags / mood tags are supplementary --
          collapsed by default (same zero-JS <details> pattern as Faq.tsx)
          to cut the page's default scroll length. Reviews and therapist
          mentions stay always-visible since they're this site's core
          content, not something to bury behind a click. */}
      {hasRatingData(place.ratingDistribution) && (
        <details className="group rounded-xl border border-border bg-bg-elev p-4 mb-10">
          <summary className="cursor-pointer list-none font-bold text-lg flex items-center justify-between gap-4">
            {t.place.ratingBreakdownTitle}
            <span className="shrink-0 text-muted transition-transform group-open:rotate-45 text-lg leading-none">
              +
            </span>
          </summary>
          <div className="mt-4">
            <RatingBars distribution={place.ratingDistribution} />
          </div>
        </details>
      )}

      <section className="mb-10">
        <h2 className="font-display italic text-2xl sm:text-3xl mb-4">🙋 {t.place.therapistMentionsTitle}</h2>
        <TherapistMentions mentions={place.therapistMentions} lang={lang} />
      </section>

      {place.serviceThemes.length > 0 && (
        <details className="group rounded-xl border border-border bg-bg-elev p-4 mb-10">
          <summary className="cursor-pointer list-none font-bold text-lg flex items-center justify-between gap-4">
            {t.place.serviceThemesTitle}
            <span className="shrink-0 text-muted transition-transform group-open:rotate-45 text-lg leading-none">
              +
            </span>
          </summary>
          <div className="flex flex-wrap gap-2 mt-4">
            {place.serviceThemes.map((theme) => (
              <span
                key={theme.label}
                className="rounded-full border border-accent-warm/30 bg-accent-warm/10 px-3 py-1.5 text-sm text-accent-warm font-medium"
              >
                {themeEmoji(theme.label) && <span aria-hidden="true">{themeEmoji(theme.label)} </span>}
                {themeLabel(theme.label, lang)} <span className="font-semibold">{theme.count}</span>
              </span>
            ))}
          </div>
        </details>
      )}

      {place.moodKeywords.length > 0 && (
        <details className="group rounded-xl border border-border bg-bg-elev p-4 mb-10">
          <summary className="cursor-pointer list-none font-bold text-lg flex items-center justify-between gap-4">
            {t.place.moodKeywordsTitle}
            <span className="shrink-0 text-muted transition-transform group-open:rotate-45 text-lg leading-none">
              +
            </span>
          </summary>
          <div className="mt-4">
            <TagCloud items={place.moodKeywords} lang={lang} />
          </div>
        </details>
      )}

      <section id="reviews" className="scroll-mt-4">
        <h2 className="font-display italic text-2xl sm:text-3xl mb-4">💬 {t.place.reviewsTitle}</h2>
        {/* 2026-09-04: 가장 비판적인 리뷰를 숨기지 않고 먼저 보여준다.
            칭찬 일색 페이지는 광고처럼 읽힌다 — 검증 사이트의 신뢰는 "나쁜 것도
            보여주는가"에서 나온다. 낮은 평점 리뷰가 아예 없으면 그 사실 자체를
            한 줄로 명시한다(그것도 정보다). */}
        {criticalReview ? (
          <div className="rounded-xl border-l-4 border-l-amber-500 rounded-l-none bg-bg-elev mb-4">
            <div className="px-4 pt-3 text-xs uppercase tracking-wide text-muted font-semibold">
              ⚖️ {t.place.mostCriticalTitle}
            </div>
            <ReviewItem review={criticalReview} anonymousLabel={t.place.anonymousReviewer} />
          </div>
        ) : (
          place.reviews.length >= 5 && (
            <p className="text-xs text-muted mb-4">
              {t.place.noCriticalReviews.replace("{n}", String(place.reviews.length))}
            </p>
          )
        )}
        <div className="space-y-4">
          {visibleReviews.map((r) => (
            <ReviewItem key={r.id} review={r} anonymousLabel={t.place.anonymousReviewer} />
          ))}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display italic text-2xl sm:text-3xl mb-4">{t.place.similarPlacesTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {related.map((r) => (
              <PlaceCard key={r.id} place={r} lang={lang} />
            ))}
          </div>
        </section>
      )}

      <PlaceExplore
        place={place}
        cityPlaces={cityData.places}
        exclude={related.map((r) => r.id)}
        lang={lang}
      />

      <Faq title={t.place.faqTitle} items={faqItems} />

      <CorrectionForm placeId={place.id} placeName={place.name} lang={lang} />

      {/* 2026-09-04: 광고 문의 진입로. /advertise 폼(텔레그램 연동)은 있었는데
          푸터 링크 하나뿐이라 업주가 자기 가게 페이지를 보고도 찾을 수 없었다.
          업주가 실제로 보는 곳은 자기 place 페이지다 — 전체 페이지에 깔린다. */}
      <div className="mt-8 rounded-xl border border-dashed border-accent-warm/40 bg-accent-warm/5 p-4 text-sm">
        <span className="font-semibold">{t.place.ownerCtaTitle}</span>{" "}
        <Link href={`/${lang}/advertise`} className="text-accent font-semibold hover:underline">
          {t.place.ownerCtaLink} →
        </Link>
      </div>

      {place.district && (
        <Link
          href={`/${lang}/district/${slugifyDistrict(place.district)}`}
          className="inline-block mt-8 text-sm text-accent font-semibold hover:underline"
        >
          {t.place.viewDistrict.replace("{district}", districtLabel(place.district, lang))}
        </Link>
      )}

      {/* 2026-09-04: 고정 CTA 를 구글맵 → 페이지 내 리뷰로 바꾸었다.
          이 버튼은 화면을 항상 덮는 최우선 행동인데, 그게 "구글로 나가기"였다 —
          검증하러 온 방문자를 우리가 먼저 내보내고 있던 것. 체류시간이 0에
          수렴하는 직접 원인. 지도 링크는 위 정보 카드에 그대로 있다. */}
      {place.reviews.length > 0 && (
        <a
          href="#reviews"
          className="sm:hidden fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-4 z-20 flex items-center justify-center gap-2 rounded-full bg-accent-warm text-ink font-semibold px-5 py-3.5 shadow-xl shadow-accent-warm/30 active:scale-[0.98] transition-transform"
        >
          💬 {t.place.stickyReviewsCta.replace("{n}", String(place.reviews.length))}
        </a>
      )}
    </div>
  );
}
