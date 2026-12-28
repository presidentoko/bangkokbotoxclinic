import { topicsWithEnoughEntries } from "@/lib/rankings";
import type { MetadataRoute } from "next";
import { isIndexablePlace } from "@/lib/indexing";
import { SITE, SUPPORTED_LANGS, hreflangAlternates } from "@/lib/site";
import { listCities, loadCity, getAllPlaces } from "@/lib/data";
import { allThemeAndMoodLabels, isMoodLabel } from "@/lib/theme-stats";
import { listGuides } from "@/lib/guides";
import { slugifyTheme } from "@/lib/theme-labels";
import { allDistricts, slugifyDistrict } from "@/lib/district-labels";
import { isRelevantCategory } from "@/lib/categories";

// 장소 페이지 템플릿이 실제로 바뀐 날. 데이터 재빌드 시각이 아니다 —
// 아래 place 루프 주석 참고. 템플릿이 실질적으로 개편될 때만 손으로 올릴 것.
const PLACE_TEMPLATE_REVISED = new Date("2026-09-05T00:00:00.000Z");

// One entry per (route, lang) pair, each declaring its own hreflang
// alternates -- previously each URL entry stood alone with no
// cross-language link, even though every page itself renders full
// hreflang tags (see hreflangAlternates() callers across app/[lang]).
// Google explicitly recommends declaring alternates in the sitemap too,
// not just per-page <link> tags, and with 18k+ URLs three-way duplicated
// across en/th/ko, reinforcing the cluster here helps consolidate signals
// onto the canonical set instead of leaving Google to infer the grouping.
function entriesFor(
  pathForLang: (lang: (typeof SUPPORTED_LANGS)[number]) => string,
  opts: { changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number; lastModified?: Date }
): MetadataRoute.Sitemap {
  const languages = hreflangAlternates(pathForLang);
  return SUPPORTED_LANGS.map((lang) => ({
    url: `${SITE.origin}${pathForLang(lang)}`,
    alternates: { languages },
    ...opts,
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  // Home/city pages already filter to isRelevantCategory (pediatric clinics,
  // cosmetics stores, etc. that show up in the raw Google Places scrape
  // alongside real massage/spa listings get excluded there) -- the place
  // loop below must apply the same filter, or the sitemap advertises
  // (and place/[id]/page.tsx serves) thousands of off-topic URLs that dilute
  // this directory's topical relevance for the niche it's actually about.
  const relevantPlaces = getAllPlaces().filter(({ place }) => isRelevantCategory(place.primaryType));

  // 2026-10-01: 장소 URL 은 **프리렌더되는 것만** 제출한다.
  //
  // 사이트맵과 프리렌더가 서로 다른 기준을 쓰고 있었다:
  //   사이트맵   isRelevantCategory 만            → 8,157
  //   프리렌더   + reviewCount >= 50              → 3,495
  // 차이 4,662 개는 구글이 제출받아 크롤하러 갔다가 place/[id]/page.tsx 의
  // notFound() 를 만난다. GSC 404 가 26,039 건인 이유가 이것이다(과거에 더
  // 많이 제출한 누적분 포함 — 미색인이 122,941 → 34,375 로 줄어든 흔적).
  //
  // 기준을 프리렌더 쪽에 맞춘다. 제출하지 않는 장소도 페이지는 요청 시
  // 생성되므로 사용자 링크는 안 끊긴다 — 구글에 없는 URL 을 권하지 않을 뿐이다.
  // ⚠️ place/[id]/page.tsx 의 PRERENDER_MIN_REVIEWS 와 같은 값을 써야 한다.
  //    한쪽만 바꾸면 이 404 가 그대로 되살아난다.
  const submittablePlaces = relevantPlaces.filter(({ place }) => isIndexablePlace(place));

  // Google mostly ignores changeFrequency/priority but does use lastModified
  // for crawl scheduling — CityData.generatedAt (set at build-data.mjs time)
  // was already available and simply wasn't being passed through.
  const cityDates = new Map(listCities().map((city) => [city, new Date(loadCity(city).generatedAt)]));

  entries.push(...entriesFor((l) => `/${l}`, { changeFrequency: "weekly", priority: 1 }));
  entries.push(...entriesFor((l) => `/${l}/about`, { changeFrequency: "monthly", priority: 0.3 }));
  entries.push(...entriesFor((l) => `/${l}/contact`, { changeFrequency: "yearly", priority: 0.2 }));
  entries.push(...entriesFor((l) => `/${l}/guide`, { changeFrequency: "monthly", priority: 0.5 }));
  entries.push(...entriesFor((l) => `/${l}/city`, { changeFrequency: "weekly", priority: 0.6 }));
  entries.push(...entriesFor((l) => `/${l}/prices`, { changeFrequency: "weekly", priority: 0.6 }));
  entries.push(...entriesFor((l) => `/${l}/licensed`, { changeFrequency: "monthly", priority: 0.6 }));
  // Low priority but they do belong here: ad networks (and anyone auditing
  // the site) expect the privacy policy and terms to be publicly crawlable.
  entries.push(...entriesFor((l) => `/${l}/privacy`, { changeFrequency: "yearly", priority: 0.2 }));
  entries.push(...entriesFor((l) => `/${l}/terms`, { changeFrequency: "yearly", priority: 0.2 }));
  // /advertise 는 2026-08-20 에 noindex 를 뗐다 — 이 사이트에서 돈이 들어오는
  // 유일한 페이지이고, 광고 네트워크 심사도 광고주 안내를 크롤해서 본다.
  // 중복 보일러플레이트 우려는 우선순위를 낮게 유지하는 것으로 갈음한다.
  entries.push(...entriesFor((l) => `/${l}/advertise`, { changeFrequency: "monthly", priority: 0.4 }));
  entries.push(...entriesFor((l) => `/${l}/watchlist`, { changeFrequency: "weekly", priority: 0.7 }));

  for (const city of listCities()) {
    entries.push(
      ...entriesFor((l) => `/${l}/city/${city}`, {
        lastModified: cityDates.get(city),
        changeFrequency: "weekly",
        priority: 0.8,
      })
    );
  }
  for (const city of listCities()) {
    for (const topic of topicsWithEnoughEntries(city)) {
      entries.push(
        ...entriesFor((l) => `/${l}/city/${city}/best/${topic}`, {
          lastModified: cityDates.get(city),
          changeFrequency: "weekly",
          priority: 0.7,
        })
      );
    }
  }
  for (const guide of listGuides()) {
    entries.push(...entriesFor((l) => `/${l}/guide/${guide.slug}`, { changeFrequency: "monthly", priority: 0.4 }));
  }
  // Per-place `lastModified` is the template revision date, NOT the data
  // pipeline's rebuild timestamp. The distinction is the whole point: a
  // rebuild stamp advances on every deploy whether or not that place
  // changed, and Google explicitly warns that a lastmod which doesn't
  // track a real per-URL change teaches crawlers to ignore the field.
  //
  // PLACE_TEMPLATE_REVISED is different -- it is the date every place
  // page's rendered content actually changed, because the template did:
  // 2026-09-05 added the Chillanel Check verdict block (review-mined red
  // flags, 12-month trend, district standing, price-vs-district), the
  // most-critical-review block, folded long reviews, the price chip, the
  // ink hero, and the owner CTA. That is a real content change on all
  // 5,708 URLs, so claiming it is honest.
  //
  // Why it matters here (GSC 2026-09-07): 5,852 submitted / 126 indexed,
  // with 5,696 "Discovered - currently not indexed" and 3,862 "Crawled -
  // currently not indexed". The crawled-not-indexed bucket is a quality
  // judgement made on the OLD thin template; without a lastmod signal
  // Google has no reason to re-fetch and re-judge them against the new
  // one. Bump this constant only when the template genuinely changes
  // again -- never per deploy, or it becomes the untrustworthy stamp the
  // paragraph above warns about.
  // 2026-12-03: 같은 장소가 두 도시 데이터에 들어 있으면 URL 이 두 번 나간다.
  const uniquePlaces = new Map(submittablePlaces.map((e) => [e.place.id, e]));
  for (const { city, place } of uniquePlaces.values()) {
    // 2026-08-23: 장소 상세는 **en 한 벌만** 제출한다 (3언어 → 1언어).
    // 사이트맵 17,115 개 중 17,681 이 "크롤 후 미색인" 이었다 — 구글이 전부 보고
    // 전부 거부했다는 뜻이다. 원인은 th/ko 장소 페이지가 사실상 en 의 복제라는
    // 것(태국어 13% / 한글 6%, 본문 유사도 85~86%, title 3개 언어 동일).
    // 장소 본문은 리뷰 인용·주소·수치가 대부분이라 언어를 바꿔도 안 바뀐다.
    // 페이지 자체는 남기되(사용자 링크 유지) 색인 대상에서 빼고 canonical 을
    // en 으로 모은다 — place/[id]/page.tsx 의 robots/canonical 과 반드시 함께 간다.
    // 허브(도시·지역·서비스·가이드)는 실제로 번역돼 있으므로 3언어를 유지한다.
    entries.push({
      url: `${SITE.origin}/en/place/${place.id}`,
      // 2026-12-22: 장소 페이지에 "Data updated" 로 보이는 날짜(도시 데이터 생성일)와 같은 값.
      lastModified: cityDates.get(city) ?? PLACE_TEMPLATE_REVISED,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  // Mood-keyword pages ("Clean", "Good value", ...) are noindex'd in
  // service/[theme]/page.tsx as thin/duplicate content -- excluded here
  // too so the sitemap doesn't advertise URLs the page itself tells
  // Google not to index.
  const serviceLabels = allThemeAndMoodLabels(relevantPlaces.map(({ place }) => place)).filter(
    (label) => !isMoodLabel(label)
  );
  for (const label of serviceLabels) {
    entries.push(
      ...entriesFor((l) => `/${l}/service/${slugifyTheme(label)}`, { changeFrequency: "weekly", priority: 0.7 })
    );
  }

  const districts = allDistricts(relevantPlaces.map(({ place }) => place));
  for (const d of districts) {
    entries.push(
      ...entriesFor((l) => `/${l}/district/${slugifyDistrict(d)}`, { changeFrequency: "weekly", priority: 0.7 })
    );
  }

  // 2026-12-17: 공항 근처 마사지 (영어 전용 — hreflang 짝 없음)
  entries.push({
    url: `${SITE.origin}/en/near/suvarnabhumi-airport`,
    changeFrequency: "monthly",
    priority: 0.6,
  });

  return entries;
}
