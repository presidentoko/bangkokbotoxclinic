// 우리 리뷰 집계(place.insights)로 만드는 도시별 순위 (2026-10-23).
// 구글 별점 정렬이 아니라 "리뷰가 실제로 무엇을 말하는가"로 줄 세운다 —
// 다른 사이트가 베낄 수 없는, 이 사이트에만 있는 데이터다.
import type { AspectKey, Place } from "./types";
import { isSpaMassagePlace } from "./content-policy.ts";
import { loadCity } from "./data";

export const RANKING_TOPICS = [
  "korean-favorites",
  "cleanest",
  "best-value",
  "most-skilled",
  "friendliest",
  "improving",
] as const;
export type RankingTopic = (typeof RANKING_TOPICS)[number];

const ASPECT_OF: Partial<Record<RankingTopic, AspectKey>> = {
  cleanest: "cleanliness",
  "best-value": "value",
  "most-skilled": "skill",
  friendliest: "staff",
};

// 한 순위에 이보다 적게 남으면 페이지를 만들지 않는다 (얇은 페이지 방지).
export const MIN_ENTRIES = 5;
const MAX_ENTRIES = 30;
const MIN_ASPECT_MENTIONS = 8;
const MIN_KO_REVIEWS = 3;

export type RankEntry = {
  place: Place;
  /** 화면에 보여줄 핵심 숫자 */
  pct?: number;        // 긍정 비율
  mentions?: number;   // 해당 항목 언급 수
  koReviews?: number;
  recentAvg?: number;
  beforeAvg?: number;
  recentN?: number;
};

// Wilson score 하한 (95%) — "3건 중 3건 칭찬" 이 "200건 중 190건" 을 이기지 않게.
function wilson(pos: number, n: number): number {
  if (n === 0) return 0;
  const z = 1.96;
  const p = pos / n;
  return (p + (z * z) / (2 * n) - z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / (1 + (z * z) / n);
}

export function rankPlaces(places: Place[], topic: RankingTopic): RankEntry[] {
  // 2026-11-17: 순위는 마사지·스파 업소만 (피부과·물리치료·호텔 제외).
  const pool = places.filter((p) => p.insights && isSpaMassagePlace(p));
  const aspect = ASPECT_OF[topic];
  if (aspect) {
    return pool
      .map((place) => {
        const a = place.insights!.aspects[aspect];
        const n = a.pos + a.neg;
        return { place, n, pos: a.pos, score: wilson(a.pos, n) };
      })
      .filter((x) => x.n >= MIN_ASPECT_MENTIONS && x.pos / x.n >= 0.8)
      .sort((a, b) => b.score - a.score || (b.place.rating ?? 0) - (a.place.rating ?? 0))
      .slice(0, MAX_ENTRIES)
      .map((x) => ({ place: x.place, pct: Math.round((100 * x.pos) / x.n), mentions: x.n }));
  }
  if (topic === "korean-favorites") {
    return pool
      .map((place) => ({ place, ko: place.insights!.languages.ko ?? 0 }))
      .filter((x) => x.ko >= MIN_KO_REVIEWS && (x.place.rating ?? 0) >= 4)
      .sort((a, b) => b.ko - a.ko || (b.place.rating ?? 0) - (a.place.rating ?? 0))
      .slice(0, MAX_ENTRIES)
      .map((x) => ({ place: x.place, koReviews: x.ko }));
  }
  // improving
  return pool
    .map((place) => ({ place, t: place.insights!.trend }))
    .filter((x) => x.t && x.t.recentN >= 10 && x.t.recentAvg - x.t.beforeAvg >= 0.3 && x.t.recentAvg >= 4.3)
    .sort((a, b) => b.t!.recentAvg - b.t!.beforeAvg - (a.t!.recentAvg - a.t!.beforeAvg) || b.t!.recentN - a.t!.recentN)
    .slice(0, MAX_ENTRIES)
    .map((x) => ({ place: x.place, recentAvg: x.t!.recentAvg, beforeAvg: x.t!.beforeAvg, recentN: x.t!.recentN }));
}

/** 전체 리뷰 분석 건수 — 페이지 문구의 "리뷰 n건 분석" 용. */
export function analysedReviewCount(places: Place[]): number {
  return places.reduce((s, p) => s + (p.insights?.analysed ?? 0), 0);
}

/**
 * 가게 id → 이 가게가 오른 순위들 (topic, 몇 위). 가게 페이지가 "청결 2위" 같은
 * 링크를 거는 데 쓴다. 가게 페이지 수천 개가 같은 도시를 다시 줄 세우지 않게
 * 도시별로 한 번만 계산해 둔다.
 */
const placeRanksCache = new Map<string, Map<string, { topic: RankingTopic; rank: number }[]>>();
export function placeRanks(city: string): Map<string, { topic: RankingTopic; rank: number }[]> {
  const hit = placeRanksCache.get(city);
  if (hit) return hit;
  const places = loadCity(city).places;
  const out = new Map<string, { topic: RankingTopic; rank: number }[]>();
  for (const topic of RANKING_TOPICS) {
    const entries = rankPlaces(places, topic);
    if (entries.length < MIN_ENTRIES) continue;
    entries.forEach((e, i) => {
      const list = out.get(e.place.id) ?? [];
      list.push({ topic, rank: i + 1 });
      out.set(e.place.id, list);
    });
  }
  placeRanksCache.set(city, out);
  return out;
}

/** 이 도시에서 페이지를 낼 만큼 항목이 있는 순위들. 페이지·링크·사이트맵이 같이 쓴다. */
export function topicsWithEnoughEntries(city: string): RankingTopic[] {
  const places = loadCity(city).places;
  return RANKING_TOPICS.filter((topic) => rankPlaces(places, topic).length >= MIN_ENTRIES);
}
