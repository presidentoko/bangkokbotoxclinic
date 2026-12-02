// Trust Score 공식의 "설명" — 계산은 scripts/build-data.mjs 가 한다. 두 곳 모두
// data/trust_formula.json 의 숫자를 읽으므로, 숫자를 바꾸면 사이트 문구도 같이 바뀐다.
// (2026-11-17: 사이트 문구가 실제 공식과 달랐던 전례가 있어 문구를 여기 한 곳에서만 만든다.)
import tf from "@/data/trust_formula.json";

export const TRUST_FORMULA = {
  priorReviews: tf.prior_reviews,
  priorRating: tf.prior_rating,
  ratingFloor: tf.rating_floor,
  ratingPoints: tf.rating_points,
  volumePoints: tf.volume_points,
  volumeFullAt: tf.volume_full_at,
} as const;

const F = TRUST_FORMULA;

/** 클리닉 한 곳의 점수를 두 부분으로 나눠 다시 계산한다 (설명 팝업용). build-data.mjs 와 같은 식. */
export function trustBreakdown(rating: number | null, reviewCount: number | null) {
  const r = rating ?? 0;
  const n = reviewCount ?? 0;
  const adjusted = r > 0 ? (n * r + F.priorReviews * F.priorRating) / (n + F.priorReviews) : 0;
  const ratingPart = F.ratingPoints * Math.min(Math.max((adjusted - F.ratingFloor) / (5 - F.ratingFloor), 0), 1);
  const volumePart = F.volumePoints * Math.min(Math.log10(n + 1) / Math.log10(F.volumeFullAt + 1), 1);
  return { adjusted, ratingPart, volumePart, total: Math.round(ratingPart + volumePart) };
}

/** 영어 한 문단 — llms.txt·FAQ·가이드가 같은 문장을 쓴다. */
export const TRUST_FORMULA_EN =
  `Trust Score (0–100) uses two numbers from each clinic's Google Maps listing: its star rating and its number of reviews. ` +
  `(1) Adjusted rating, up to ${F.ratingPoints} points: the rating is averaged as if the clinic also had ${F.priorReviews} extra ` +
  `${F.priorRating.toFixed(1)}★ reviews, so a 5.0 from a dozen reviews does not beat a 4.9 from hundreds. ` +
  `An adjusted ${F.ratingFloor.toFixed(1)}★ or lower scores 0, 5.0★ scores ${F.ratingPoints}, linear in between. ` +
  `(2) Review volume, up to ${F.volumePoints} points, on a log scale: ${F.volumeFullAt.toLocaleString("en")}+ reviews scores the full ${F.volumePoints}. ` +
  `Nothing else is counted, and no clinic can pay to change its score.`;
