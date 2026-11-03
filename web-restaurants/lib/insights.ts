// 식당 한 곳이 아니라 전체를 가로질러야만 나오는 사실들.
//
// 여기 계산은 우리가 가진 원본 리뷰 집계(식당별 profile)를 지역·요리·전체로 다시
// 묶는다. 구글은 한 가게의 평균을, 구글을 베끼는 사이트는 그 평균의 사본을 보여
// 준다. "방콕 어느 동네에서 한 끼에 얼마를 쓰나", "태국인과 외국인 평가가
// 실제로 갈리는 곳은 어디인가" 같은 질문은 리뷰를 언어별·속성별로 쪼개 합산해야
// 답이 나온다.
//
// 모든 비교는 표본 수와 유의성 기준을 통과한 것만 낸다. 숫자가 우연히 크게
// 나온 곳을 실존 업소에 대한 주장으로 내보내는 일은 하지 않는다.

import type { Restaurant } from "@/lib/types";
import { deriveLocalityFromAddress } from "@/lib/locality";
import {
  FS_GAP_MIN, FS_MIN_PAIRS, FS_Z, LANG_GAP_MIN, LANG_GAP_Z, LANG_MIN_SIDE, fsGap, langGap,
} from "@/lib/profile";

/** 지출 비교는 동네에 이만큼은 있어야 한다. 3곳의 중앙값은 동네가 아니라 그 3곳이다. */
export const AREA_MIN_VENUES = 10;
// 음식−서비스 상수와 검정은 lib/profile.ts 에 있다 — 식당 페이지의 링크 조건과
// 이 페이지의 목록 조건이 같은 값을 봐야 해서다.

export function areaOf(r: Pick<Restaurant, "district" | "address">): string | null {
  return r.district || deriveLocalityFromAddress(r.address) || null;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// ── 1. 태국어 리뷰어 vs 외국어 리뷰어 ─────────────────────────────

export type SplitRow = {
  r: Restaurant;
  gap: number;   // 외국어 평균 − 태국어 평균
  z: number;
  thN: number; thAvg: number;
  foreignN: number; foreignAvg: number;
};

export type ReviewerSplit = {
  /** 본문 20건 이상인 식당들에서 외국어 리뷰 비중의 중앙값(0~1). 구글 리뷰어가 누구인지의 실측값. */
  medianForeignShare: number;
  mostlyThai: number;      // 그 식당들 중 90% 이상이 태국어 리뷰인 곳
  textVenues: number;
  compared: number;        // 양쪽 모두 LANG_MIN_SIDE 건 이상인 식당
  indistinct: number;      // 그중 유의한 차이가 없는 곳
  meanGap: number;
  foreignHigher: SplitRow[];
  thaiHigher: SplitRow[];
};

export function reviewerSplit(rs: Restaurant[]): ReviewerSplit {
  let compared = 0;
  let sum = 0;
  const shares: number[] = [];
  const foreignHigher: SplitRow[] = [];
  const thaiHigher: SplitRow[] = [];
  for (const r of rs) {
    const l = r.insights?.lang;
    if (l && l.th_n + l.foreign_n >= 20) shares.push(l.foreign_n / (l.th_n + l.foreign_n));
    const g = langGap(l);
    if (!l || !g || l.th_avg == null || l.foreign_avg == null) continue;
    compared++;
    sum += g.gap;
    if (Math.abs(g.gap) < LANG_GAP_MIN || Math.abs(g.z) < LANG_GAP_Z) continue;
    const row: SplitRow = {
      r, gap: g.gap, z: g.z,
      thN: l.th_n, thAvg: l.th_avg, foreignN: l.foreign_n, foreignAvg: l.foreign_avg,
    };
    (g.gap > 0 ? foreignHigher : thaiHigher).push(row);
  }
  foreignHigher.sort((a, b) => b.z - a.z);
  thaiHigher.sort((a, b) => a.z - b.z);
  const flagged = foreignHigher.length + thaiHigher.length;
  shares.sort((a, b) => a - b);
  return {
    medianForeignShare: shares.length ? quantile(shares, 0.5) : 0,
    mostlyThai: shares.filter((x) => x <= 0.1).length,
    textVenues: shares.length,
    compared,
    indistinct: compared - flagged,
    meanGap: compared ? sum / compared : 0,
    foreignHigher,
    thaiHigher,
  };
}

// ── 2. 동네별 1인당 지출 ─────────────────────────────────────────

export type AreaSpend = {
  area: string;
  city: string;
  venues: number;
  median: number;
  q1: number;
  q3: number;
};

export function spendByArea(rs: Restaurant[]): AreaSpend[] {
  const groups = new Map<string, { city: string; mids: number[] }>();
  for (const r of rs) {
    const mid = r.insights?.spend?.mid;
    const area = areaOf(r);
    if (mid == null || !area) continue;
    const key = `${r.city}|${area}`;
    const g = groups.get(key) ?? { city: r.city_label || r.city, mids: [] };
    g.mids.push(mid);
    groups.set(key, g);
  }
  const out: AreaSpend[] = [];
  for (const [key, g] of groups) {
    if (g.mids.length < AREA_MIN_VENUES) continue;
    const s = [...g.mids].sort((a, b) => a - b);
    out.push({
      area: key.split("|")[1],
      city: g.city,
      venues: s.length,
      median: Math.round(quantile(s, 0.5)),
      q1: Math.round(quantile(s, 0.25)),
      q3: Math.round(quantile(s, 0.75)),
    });
  }
  return out.sort((a, b) => b.median - a.median);
}

// ── 3. 음식은 좋은데 서비스가 처지는 곳 (그 반대도) ───────────────

export type FsRow = {
  r: Restaurant;
  d: number;     // 음식 − 서비스 (같은 리뷰 안에서 쌍으로 잰 평균)
  z: number;
  n: number;
  food: number;
  service: number;
};

export type FoodVsService = {
  compared: number;
  foodAhead: FsRow[];      // 음식이 서비스보다 유의하게 높다
  serviceAhead: FsRow[];   // 서비스가 음식보다 유의하게 높다
};

export function foodVsService(rs: Restaurant[]): FoodVsService {
  let compared = 0;
  const foodAhead: FsRow[] = [];
  const serviceAhead: FsRow[] = [];
  for (const r of rs) {
    const g = fsGap(r.insights);
    const sub = r.insights?.sub;
    if (!g || !sub?.food || !sub?.service) continue;
    compared++;
    if (Math.abs(g.d) < FS_GAP_MIN || Math.abs(g.z) < FS_Z) continue;
    const row: FsRow = { r, d: g.d, z: g.z, n: g.n, food: sub.food.avg, service: sub.service.avg };
    (g.d > 0 ? foodAhead : serviceAhead).push(row);
  }
  foodAhead.sort((a, b) => b.z - a.z);
  serviceAhead.sort((a, b) => a.z - b.z);
  return { compared, foodAhead, serviceAhead };
}

// ── 4. 구글 vs Wongnai(태국 현지 플랫폼) ─────────────────────────

/** 양쪽 플랫폼에 이만큼은 평가가 있어야 비교한다. */
export const PLATFORM_MIN_N = 30;
export const PLATFORM_GAP_MIN = 0.6;
/** 플랫폼 격차 검정도 약 700곳에 동시에 건다. z>=3.5 면 우연히 걸리는 게 0.3곳이다. */
export const PLATFORM_Z = 3.5;
/**
 * 구글·Wongnai 모두 평균만 갖고 있어서 표준편차를 모른다. 가정한다: 1.2.
 * 근거: 3,723개 (식당×언어 집단) 의 실측 별점 SD 중앙값이 0.99, 상위 25% 가 1.31 이다.
 * 중앙값보다 높게 잡으면 SE 가 커져 z 가 작아지므로 더 보수적(덜 걸리는) 쪽이다.
 */
export const PLATFORM_SD = 1.2;

export type PlatformRow = {
  r: Restaurant;
  google: number; googleN: number;
  local: number; localN: number;
  gap: number;   // 구글 − Wongnai
  z: number;
};

export type PlatformGap = {
  compared: number;
  meanGap: number;
  googleHigherShare: number;   // 구글이 0.05 넘게 높은 식당 비율
  googleAvg: number;
  localAvg: number;
  googleHigher: PlatformRow[]; // 유의하게 갈리는 곳
  localHigher: PlatformRow[];
};

export function platformGap(rs: Restaurant[]): PlatformGap {
  let compared = 0, sum = 0, gSum = 0, lSum = 0, gHigh = 0;
  const googleHigher: PlatformRow[] = [];
  const localHigher: PlatformRow[] = [];
  for (const r of rs) {
    const lr = r.local_rating;
    if (!lr || lr.rating_count < PLATFORM_MIN_N || (r.total_reviews ?? 0) < PLATFORM_MIN_N || !r.rating) continue;
    compared++;
    const gap = r.rating - lr.rating;
    sum += gap; gSum += r.rating; lSum += lr.rating;
    if (gap > 0.05) gHigh++;
    const z = gap / (PLATFORM_SD * Math.sqrt(1 / r.total_reviews + 1 / lr.rating_count));
    if (Math.abs(gap) < PLATFORM_GAP_MIN || Math.abs(z) < PLATFORM_Z) continue;
    const row: PlatformRow = {
      r, gap, z, google: r.rating, googleN: r.total_reviews, local: lr.rating, localN: lr.rating_count,
    };
    (gap > 0 ? googleHigher : localHigher).push(row);
  }
  googleHigher.sort((a, b) => b.gap - a.gap || b.z - a.z);
  localHigher.sort((a, b) => a.gap - b.gap || a.z - b.z);
  return {
    compared,
    meanGap: compared ? sum / compared : 0,
    googleHigherShare: compared ? gHigh / compared : 0,
    googleAvg: compared ? gSum / compared : 0,
    localAvg: compared ? lSum / compared : 0,
    googleHigher,
    localHigher,
  };
}

export const INSIGHT_SLUGS = [
  "google-vs-wongnai",
  "thai-vs-foreign-reviewers",
  "what-a-meal-costs",
  "food-vs-service",
] as const;
export type InsightSlug = (typeof INSIGHT_SLUGS)[number];

export { LANG_MIN_SIDE, LANG_GAP_MIN, LANG_GAP_Z, FS_GAP_MIN, FS_MIN_PAIRS, FS_Z };

// ── 5. 동네 페이지용 "숫자로 본 이 동네" ───────────────────────────
// 모든 줄은 표본 하한을 넘을 때만 나온다. 하한 미달이면 줄 자체가 없다.

export const DISTRICT_MIN_SPEND = AREA_MIN_VENUES; // 지출 중앙값은 동네 비교와 같은 하한
export const DISTRICT_MIN_PAIRS = 8;               // 구글·Wongnai 평균 격차에 필요한 쌍

export type DistrictFact = { label: string; value: string; n: string };

export function districtFacts(rs: Restaurant[]): DistrictFact[] {
  const out: DistrictFact[] = [];
  const mids = rs.map((r) => r.insights?.spend?.mid).filter((x): x is number => x != null).sort((a, b) => a - b);
  if (mids.length >= DISTRICT_MIN_SPEND) {
    out.push({
      label: "Typical cost per person",
      value: `฿${Math.round(quantile(mids, 0.5)).toLocaleString("en-US")} (middle half ฿${Math.round(quantile(mids, 0.25)).toLocaleString("en-US")}–${Math.round(quantile(mids, 0.75)).toLocaleString("en-US")})`,
      n: `diner-reported, ${mids.length} restaurants`,
    });
  }
  const gaps: number[] = [];
  for (const r of rs) {
    const lr = r.local_rating;
    if (lr && lr.rating_count >= PLATFORM_MIN_N && (r.total_reviews ?? 0) >= PLATFORM_MIN_N && r.rating) gaps.push(r.rating - lr.rating);
  }
  if (gaps.length >= DISTRICT_MIN_PAIRS) {
    const m = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    out.push({
      label: "Google vs. Wongnai",
      value: Math.abs(m) < 0.05 ? "scores agree on average" : `Google averages ${Math.abs(m).toFixed(2)}★ ${m > 0 ? "higher" : "lower"}`,
      n: `${gaps.length} restaurants rated on both`,
    });
  }
  const shares: number[] = [];
  for (const r of rs) {
    const l = r.insights?.lang;
    if (l && l.th_n + l.foreign_n >= 20) shares.push(l.foreign_n / (l.th_n + l.foreign_n));
  }
  if (shares.length >= DISTRICT_MIN_SPEND) {
    shares.sort((a, b) => a - b);
    out.push({
      label: "Reviews written in a foreign language",
      value: `${Math.round(quantile(shares, 0.5) * 100)}% (median restaurant)`,
      n: `${shares.length} restaurants with 20+ text reviews`,
    });
  }
  return out;
}

/** 한 식당이 구글/Wongnai 평점이 유의하게 갈리는 곳이면 그 행, 아니면 null. platformGap 과 같은 규칙. */
export function platformFlag(r: Restaurant): PlatformRow | null {
  const lr = r.local_rating;
  if (!lr || lr.rating_count < PLATFORM_MIN_N || (r.total_reviews ?? 0) < PLATFORM_MIN_N || !r.rating) return null;
  const gap = r.rating - lr.rating;
  const z = gap / (PLATFORM_SD * Math.sqrt(1 / r.total_reviews + 1 / lr.rating_count));
  if (Math.abs(gap) < PLATFORM_GAP_MIN || Math.abs(z) < PLATFORM_Z) return null;
  return { r, gap, z, google: r.rating, googleN: r.total_reviews, local: lr.rating, localN: lr.rating_count };
}
