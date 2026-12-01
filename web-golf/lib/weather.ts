// web-golf/lib/weather.ts
// 배수 신호등. 예전엔 OpenWeatherMap 예보 강수량도 섞었는데 /conditions 와 함께
// 걷어냈다(2026-12-01) — 예보를 "7일 강수"로 표시했고 키가 없으면 0mm 를 찍었다.

export type DrainageStatus = "safe" | "caution" | "danger";

export function drainageStatus(
  drainageScore: number,
  rainfall7d: number
): DrainageStatus {
  if (drainageScore < 40 || rainfall7d > 60) return "danger";
  if (drainageScore < 70 || rainfall7d > 30) return "caution";
  return "safe";
}

export const STATUS_EMOJI: Record<DrainageStatus, string> = {
  safe: "🟢",
  caution: "🟡",
  danger: "🔴",
};

export const STATUS_LABEL: Record<DrainageStatus, string> = {
  safe: "정상 — 라운딩 가능",
  caution: "주의 — 일부 구간 습함",
  danger: "위험 — 침수 가능성",
};
