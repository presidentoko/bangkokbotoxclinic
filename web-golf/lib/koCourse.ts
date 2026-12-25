// 한국어 골프장 상세(/ko/course/[slug])와 지역별 그린피 비교(/ko/green-fees/[area]).
//
// 2026-12-01: 한국어 페이지 69장이 전부 블로그였고 골프장 상세는 한 장도 없었다.
// "파타야 골프장 그린피 비교"를 한국어로 검색하면 여행사 상품 페이지만 나온다 —
// 코스별 실제 그린피를 나란히 놓은 페이지가 비어 있는 자리다.
//
// 영어 템플릿을 402장 통째로 옮기지 않는다. 사이트가 강등된 상태에서 내용 없이
// 언어만 바꾼 페이지를 찍어내면 그 자체가 저품질 신호다. 한국어 페이지는
// 한국어로 보여줄 고유한 것이 있는 코스에만 만든다:
//   · 예약 사이트가 공개한 그린피가 있다 (이 사이트만의 데이터), 또는
//   · 한국어 리뷰가 있다 (한국 골퍼의 목소리).
// 리뷰 본문은 번역하지 않는다 — 원문 그대로 두고 언어만 표시한다.

import type { Course } from "./types";
import { isIndexableCourse } from "./indexable";
import { offersForCourse, type ProviderOffer } from "./providers";
import { claimedByDestination } from "./cityAliases";
import { courseSlug } from "./courseSlug";

export function hasPublishedFee(id: string): boolean {
  return offersForCourse(id).some((o) => o.weekday !== null || o.weekend !== null);
}

export function hasKoReviews(c: Course): boolean {
  return (c.sample_reviews_ko?.length ?? 0) > 0;
}

/** 한국어 상세 페이지를 발행할 코스. sitemap · generateStaticParams · 영어 페이지의 hreflang 이 전부 이걸 쓴다. */
export function hasKoPage(c: Course): boolean {
  return isIndexableCourse(c) && (hasPublishedFee(c.id) || hasKoReviews(c));
}

export function koCoursePath(id: string): string {
  return `/ko/course/${courseSlug(id)}`;
}

// 지역 슬러그 → 한국 골퍼가 부르는 이름. 목적지 별칭(hua_hin 등)을 도(道)보다 먼저 쓴다.
const KO_AREA: Record<string, string> = {
  bangkok: "방콕", pattaya: "파타야", chon_buri: "촌부리", hua_hin: "후아힌",
  prachuap_khiri_khan: "쁘라쭈압키리칸", phetchaburi: "펫차부리", chiang_mai: "치앙마이",
  chiang_rai: "치앙라이", phuket: "푸켓", koh_samui: "코사무이", surat_thani: "수랏타니",
  hat_yai: "핫야이", songkhla: "송클라", pathum_thani: "빠툼타니", nonthaburi: "논타부리",
  samut_prakan: "사뭇쁘라깐", nakhon_ratchasima: "카오야이·코랏", nakhon_pathom: "나콘빠톰",
  udon_thani: "우돈타니", chachoengsao: "차청사오", phra_nakhon_si_ayutthaya: "아유타야",
  lamphun: "람푼", nakhon_nayok: "나콘나욕", rayong: "라용", kanchanaburi: "깐짜나부리",
  krabi: "끄라비", phang_nga: "팡아", khon_kaen: "콘깬", ratchaburi: "랏차부리",
  samut_sakhon: "사뭇사콘", mae_hong_son: "매홍손", prachin_buri: "쁘라친부리", tak: "딱",
  nong_khai: "농카이", phetchabun: "펫차분", chanthaburi: "짠타부리", lampang: "람빵",
  saraburi: "사라부리", chumphon: "춤폰", lopburi: "롭부리", ubon_ratchathani: "우본랏차타니",
};

/** 코스가 속한 지역 슬러그 — 목적지(파타야·후아힌 등)에 잡히면 그것, 아니면 도. */
export function koAreaSlug(c: Course): string {
  return claimedByDestination(c)?.slug ?? c.city;
}

export function koAreaName(slug: string): string {
  return KO_AREA[slug] ?? slug.replace(/_/g, " ");
}

export type KoFeeRow = {
  course: Course;
  offers: ProviderOffer[];
  weekday: number | null;
  weekend: number | null;
  caddy: number | null;
  cart: number | null;
  scrapedAt: string | null;
};

/** 예약처 중 가장 싼 평일/주말 그린피. 캐디·카트는 평일 최저가를 낸 예약처의 값 — 섞지 않는다. */
export function koFeeRow(c: Course): KoFeeRow {
  const offers = offersForCourse(c.id);
  const wd = offers.filter((o) => o.weekday !== null).sort((a, b) => a.weekday! - b.weekday!)[0];
  const we = offers.filter((o) => o.weekend !== null).sort((a, b) => a.weekend! - b.weekend!)[0];
  const basis = wd ?? we;
  return {
    course: c,
    offers,
    weekday: wd?.weekday ?? null,
    weekend: we?.weekend ?? null,
    caddy: basis?.caddy ?? null,
    cart: basis?.cart ?? null,
    scrapedAt: offers.map((o) => o.scrapedAt).sort().at(-1) ?? null,
  };
}

export function baht(n: number | null): string {
  return n === null ? "—" : `฿${n.toLocaleString("en-US")}`;
}

export function koDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const p = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Bangkok", year: "numeric", month: "long", day: "numeric" });
  return p.format(d);
}

/** 그린피 비교 허브를 만들 지역 — 가격이 공개된 한국어 페이지 코스가 3곳 이상. */
export const KO_FEE_AREA_MIN = 3;

export function koFeeAreas(courses: Course[]): { slug: string; name: string; rows: KoFeeRow[] }[] {
  const byArea = new Map<string, KoFeeRow[]>();
  for (const c of courses) {
    if (!hasKoPage(c) || !hasPublishedFee(c.id)) continue;
    const slug = koAreaSlug(c);
    if (!byArea.has(slug)) byArea.set(slug, []);
    byArea.get(slug)!.push(koFeeRow(c));
  }
  return [...byArea.entries()]
    .filter(([, rows]) => rows.length >= KO_FEE_AREA_MIN)
    .map(([slug, rows]) => ({
      slug,
      name: koAreaName(slug),
      rows: rows.sort((a, b) => (a.weekday ?? a.weekend ?? Infinity) - (b.weekday ?? b.weekend ?? Infinity)),
    }))
    .sort((a, b) => b.rows.length - a.rows.length);
}

/** /ko/green-fees 비교표의 우선 지역 — 한국 골퍼가 가장 많이 가는 4곳. */
export const KO_FEE_PRIORITY = ["bangkok", "pattaya", "hua_hin", "chiang_mai"] as const;

/** 우선 지역별로 가격이 공개된 코스를 모은다. 지역당 최소 코스 수 제한 없음(적으면 적은 대로 보여준다). */
export function koFeeCompare(courses: Course[]): { slug: string; name: string; rows: KoFeeRow[] }[] {
  return KO_FEE_PRIORITY.map((slug) => {
    const rows = courses
      .filter((c) => isIndexableCourse(c) && hasPublishedFee(c.id) && koAreaSlug(c) === slug)
      .map(koFeeRow)
      .sort((a, b) => (a.weekday ?? a.weekend ?? Infinity) - (b.weekday ?? b.weekend ?? Infinity));
    return { slug, name: koAreaName(slug), rows };
  });
}
