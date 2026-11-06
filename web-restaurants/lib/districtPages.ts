import type { Restaurant } from "./types";
import { platformFlag, platformGap, PLATFORM_MIN_N, type PlatformRow } from "./insights";
import { langGap, fsGap, LANG_GAP_MIN, LANG_GAP_Z, FS_GAP_MIN, FS_Z } from "./profile";
import { filterByDistrict } from "./data";

export type Kind = "overrated" | "locals";

export const OVERRATED_MIN_ROWS = 3; // fewer than 3 significant splits in a district -> no page
export const LOCALS_MIN_ROWS = 5;
export const LOCAL_MIN_RATING = 4.0;
export const LOCAL_MIN_N = 50; // Wongnai raters

export type LocalRow = {
  r: Restaurant;
  local: number;
  localN: number;
  google: number | null;
  googleN: number;
  foreignShare: number | null; // only with 20+ text reviews
};

export function overratedRows(rs: Restaurant[]): PlatformRow[] {
  return platformGap(rs).googleHigher;
}

export function localRows(rs: Restaurant[]): LocalRow[] {
  const out: LocalRow[] = [];
  for (const r of rs) {
    const lr = r.local_rating;
    if (!lr || lr.rating < LOCAL_MIN_RATING || lr.rating_count < LOCAL_MIN_N) continue;
    const f = platformFlag(r);
    if (f && f.gap > 0) continue; // Google-only love is not "local favourite"
    const l = r.insights?.lang;
    out.push({
      r,
      local: lr.rating,
      localN: lr.rating_count,
      google: r.rating ?? null,
      googleN: r.total_reviews ?? 0,
      foreignShare: l && l.th_n + l.foreign_n >= 20 ? l.foreign_n / (l.th_n + l.foreign_n) : null,
    });
  }
  out.sort((a, b) => b.local - a.local || b.localN - a.localN);
  return out;
}

export function qualifyingDistricts(restaurants: Restaurant[], districts: string[], kind: Kind): string[] {
  return districts.filter((d) => {
    const rs = filterByDistrict(restaurants, d);
    return kind === "overrated" ? overratedRows(rs).length >= OVERRATED_MIN_ROWS : localRows(rs).length >= LOCALS_MIN_ROWS;
  });
}

// ── 동네 비교 + 식당별 "왜 갈리나" (모두 우리 데이터에서만, 표본 하한 통과분만) ──────────


export const GAP_TABLE_MIN_PAIRS = 8;

export type DistrictGap = {
  name: string;
  pairs: number;        // 구글·Wongnai 양쪽 평점이 충분한 식당 수
  meanGap: number;      // 구글 − Wongnai 평균
  flagged: number;      // 유의하게 갈리는(구글이 높은) 곳
  foreignMedian: number | null; // 외국어 리뷰 비중 중앙값(본문 20건 이상 식당 5곳 이상일 때)
};

export function districtGapTable(restaurants: Restaurant[], districts: string[]): DistrictGap[] {
  const out: DistrictGap[] = [];
  for (const d of districts) {
    const rs = filterByDistrict(restaurants, d);
    const gaps: number[] = [];
    for (const r of rs) {
      const lr = r.local_rating;
      if (lr && lr.rating_count >= PLATFORM_MIN_N && (r.total_reviews ?? 0) >= PLATFORM_MIN_N && r.rating) gaps.push(r.rating - lr.rating);
    }
    if (gaps.length < GAP_TABLE_MIN_PAIRS) continue;
    const shares: number[] = [];
    for (const r of rs) {
      const l = r.insights?.lang;
      if (l && l.th_n + l.foreign_n >= 20) shares.push(l.foreign_n / (l.th_n + l.foreign_n));
    }
    shares.sort((a, b) => a - b);
    out.push({
      name: d,
      pairs: gaps.length,
      meanGap: gaps.reduce((a, b) => a + b, 0) / gaps.length,
      flagged: overratedRows(rs).length,
      foreignMedian: shares.length >= 5 ? shares[Math.floor(shares.length / 2)] : null,
    });
  }
  return out.sort((a, b) => b.meanGap - a.meanGap);
}

/** 이 식당에서 두 점수가 갈리는 이유로 *말할 수 있는* 사실만. 없으면 빈 배열. */
export function whyLines(r: Restaurant): string[] {
  const out: string[] = [];
  const l = r.insights?.lang;
  if (l && l.th_n + l.foreign_n >= 20) {
    const share = Math.round((l.foreign_n / (l.th_n + l.foreign_n)) * 100);
    out.push(`${share}% of its text reviews are in a foreign language (${l.th_n + l.foreign_n} read)`);
    const g = langGap(l);
    if (g && Math.abs(g.gap) >= LANG_GAP_MIN && Math.abs(g.z) >= LANG_GAP_Z) {
      out.push(g.gap > 0
        ? `foreign-language reviewers give ${l.foreign_avg!.toFixed(1)}★ vs ${l.th_avg!.toFixed(1)}★ from Thai-language reviewers`
        : `Thai-language reviewers give ${l.th_avg!.toFixed(1)}★ vs ${l.foreign_avg!.toFixed(1)}★ from foreign-language reviewers`);
    }
  }
  const fs = fsGap(r.insights);
  if (fs && Math.abs(fs.d) >= FS_GAP_MIN && Math.abs(fs.z) >= FS_Z) {
    out.push(fs.d > 0 ? `diners rate the food higher than the service (${fs.n} reviews)` : `diners rate the service higher than the food (${fs.n} reviews)`);
  }
  const sp = r.insights?.spend;
  if (sp?.mid && sp.of >= 10) out.push(`diners report about ฿${sp.mid.toLocaleString("en-US")} per person (${sp.of} reports)`);
  return out.slice(0, 3);
}

// ── 요리 × 동네 사실 블록 (표본 하한 미달 항목은 null → 화면에서 생략) ──────────

export const CD_MIN_PAIRS = 5;
export const CD_MIN_SPEND_VENUES = 5;

export type CuisineDistrictFacts = {
  venues: number;
  pairs: number;
  meanGap: number | null;     // 구글 − Wongnai, pairs>=5 일 때만
  flagged: number;
  locals: number;             // Wongnai 4.0+ (50명+) 로컬 인기 수
  spendMedian: number | null; // 1인당 신고 지출 중앙값, 신고 10건+ 업소 5곳 이상일 때만
  spendVenues: number;
};

export function cuisineDistrictFacts(rs: Restaurant[]): CuisineDistrictFacts {
  const gaps: number[] = [];
  const spends: number[] = [];
  for (const r of rs) {
    const lr = r.local_rating;
    if (lr && lr.rating_count >= PLATFORM_MIN_N && (r.total_reviews ?? 0) >= PLATFORM_MIN_N && r.rating) gaps.push(r.rating - lr.rating);
    const sp = r.insights?.spend;
    if (sp?.mid && sp.of >= 10) spends.push(sp.mid);
  }
  spends.sort((a, b) => a - b);
  return {
    venues: rs.length,
    pairs: gaps.length,
    meanGap: gaps.length >= CD_MIN_PAIRS ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null,
    flagged: overratedRows(rs).length,
    locals: localRows(rs).length,
    spendMedian: spends.length >= CD_MIN_SPEND_VENUES ? spends[Math.floor(spends.length / 2)] : null,
    spendVenues: spends.length,
  };
}
