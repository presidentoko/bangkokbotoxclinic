// Chillanel Check — 구글 별점이 말해주지 않는 것들을 리뷰 원문에서 캔다.
// 2026-09-04: 이 사이트의 존재 이유는 "검증"인데 place 페이지가 구글 리뷰의
// 재배열에 그치고 있었다. 여기 있는 건 전부 이미 수집된 데이터(리뷰 원문
// 최대 20건 + 도시 전체 데이터셋)에서 빌드타임에 계산된다 — 새 스크래핑 없음.
import type { Place, Review } from "./types";
import { priceMedian } from "./summary.ts";
import { countComplaints, isFlagged, FLAG_KEYS, type FlagKey } from "./complaints.ts";
import { isLodgingPlace, isSpaMassagePlace } from "./content-policy.ts";

// ---------- 불만 신호 ----------
// 문장 매칭은 lib/complaints.ts(빌드 때 읽은 리뷰 전부에 돌린다). 여기선 그 숫자로만
// 판정한다. 화면에 내보내는 건 유형 + 건수 + 분모뿐 — 리뷰 원문 인용은 없다
// (2026-11-17: 태국 명예훼손은 형사라 업소 이름 옆에 "scam" 원문을 싣지 않는다).
export type { FlagKey };

export type Flag = {
  key: FlagKey;
  count: number;     // 이 불만을 말한 리뷰 수 (매치 수 아님)
  analysed: number;  // 읽은 리뷰 수 — "N of M reviews"
  flagged: boolean;  // 비율·최소건수 기준(isFlagged)을 넘었나
};

/** place.complaints(빌드 때 전체 리뷰)가 있으면 그걸, 없으면(옛 JSON) 보이는 리뷰로 센다. */
export function complaintFlags(place: Place): Flag[] {
  const c = place.complaints ?? countComplaints(place.reviews ?? [], { lodging: isLodgingPlace(place) });
  const out: Flag[] = [];
  for (const key of FLAG_KEYS) {
    const count = c.counts[key] ?? 0;
    if (count === 0) continue;
    out.push({ key, count, analysed: c.analysed, flagged: isFlagged(count, c.analysed) });
  }
  return out.sort((a, b) => b.count - a.count);
}

// ---------- 최근 추세 ----------
// relativeDate 는 구글 영어 포맷으로 통일돼 있다: "a month ago", "2 weeks ago",
// "3 years ago" 등. 개월 수로 환산해 최근 12개월 리뷰의 평균 평점을 낸다.
export function relativeToMonths(rel: string): number | null {
  const m = /^(a|an|\d+)\s+(hour|day|week|month|year)s?\s+ago/i.exec(rel.trim());
  if (!m) return null;
  const n = m[1] === "a" || m[1] === "an" ? 1 : parseInt(m[1], 10);
  switch (m[2].toLowerCase()) {
    case "hour": case "day": return 0;
    case "week": return Math.round((n * 7) / 30);
    case "month": return n;
    case "year": return n * 12;
    default: return null;
  }
}

export type Trend = {
  recentAvg: number;   // 최근 12개월 평균 평점
  recentCount: number;
  direction: "up" | "down" | "steady"; // 전체 평점 대비 ±0.3
};

export function recentTrend(reviews: Review[], overallRating: number | null): Trend | null {
  if (overallRating == null) return null;
  const recent = reviews.filter((r) => {
    if (r.rating == null) return false;
    const mo = relativeToMonths(r.relativeDate || "");
    return mo != null && mo <= 12;
  });
  if (recent.length < 5) return null;
  const avg = recent.reduce((s, r) => s + (r.rating as number), 0) / recent.length;
  const delta = avg - overallRating;
  return {
    recentAvg: Math.round(avg * 10) / 10,
    recentCount: recent.length,
    direction: delta >= 0.3 ? "up" : delta <= -0.3 ? "down" : "steady",
  };
}

// ---------- 지역 내 위치 ----------
// 같은 구(district) 안에서 이 곳보다 평점이 낮은 곳의 비율. 리뷰 30개 미만인
// 곳은 표본이 얇어 제외. 비교군이 8곳 미만이면 표시하지 않는다(의미 없음).
export type DistrictStanding = { betterThanPct: number; total: number };

export function districtStanding(place: Place, cityPlaces: Place[]): DistrictStanding | null {
  if (!place.district || place.rating == null) return null;
  const peers = cityPlaces.filter(
    (p) => p.district === place.district && p.rating != null && (p.reviewCount ?? 0) >= 30,
  );
  if (peers.length < 8 || (place.reviewCount ?? 0) < 30) return null;
  const below = peers.filter((p) => (p.rating as number) < (place.rating as number)).length;
  return { betterThanPct: Math.round((below / peers.length) * 100), total: peers.length };
}

// ---------- 지역 시세 대비 가격 ----------
export type PriceContext = { verdict: "below" | "typical" | "above"; districtMedian: number };

export function priceVsDistrict(place: Place, cityPlaces: Place[]): PriceContext | null {
  const mine = priceMedian(place.priceMentions);
  if (mine == null || !place.district) return null;
  const meds = cityPlaces
    .filter((p) => p.district === place.district && p.id !== place.id)
    .map((p) => priceMedian(p.priceMentions))
    .filter((v): v is number => v != null)
    .sort((a, b) => a - b);
  if (meds.length < 8) return null;
  const dm = meds[Math.floor(meds.length / 2)];
  const verdict = mine < dm * 0.85 ? "below" : mine > dm * 1.15 ? "above" : "typical";
  return { verdict, districtMedian: dm };
}

// ---------- 워치리스트 ----------
// 2026-11-17 개편:
//  - 마사지·스파 업소만(isSpaMassagePlace). 호텔·리조트는 경고 목록·클린 목록 둘 다에서 뺀다
//    — 리뷰 대부분이 객실·프런트 얘기라 "스파 경고"로 셀 수 없다(OYO·Days Inn·Mandarin Oriental 건).
//  - 건수가 아니라 비율: isFlagged(읽은 리뷰의 5% 이상 + 3건 이상).
//  - 클린 목록: 어떤 불만도 0건 + 읽은 리뷰 20+ + ★4.7 + 리뷰 100+.
export type WatchEntry = { place: Place; flags: Flag[]; analysed: number };

export function buildWatchlist(places: Place[]): { flagged: WatchEntry[]; clean: Place[] } {
  const flagged: WatchEntry[] = [];
  const clean: Place[] = [];
  for (const p of places) {
    if (!isSpaMassagePlace(p)) continue;
    const all = complaintFlags(p);
    const strong = all.filter((f) => f.flagged);
    const analysed = p.complaints?.analysed ?? (p.reviews ?? []).filter((r) => r.text).length;
    if (strong.length > 0) {
      flagged.push({ place: p, flags: strong, analysed });
    } else if (
      all.length === 0 && analysed >= 20 &&
      (p.rating ?? 0) >= 4.7 && (p.reviewCount ?? 0) >= 100
    ) {
      clean.push(p);
    }
  }
  // 가장 높은 비율부터 — 리뷰가 많다고 위로 오지 않게.
  const topRate = (e: WatchEntry) => Math.max(...e.flags.map((f) => f.count / Math.max(1, f.analysed)));
  flagged.sort((a, b) => topRate(b) - topRate(a));
  clean.sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
  return { flagged, clean };
}
