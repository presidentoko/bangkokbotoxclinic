import type { Clinic } from "@/lib/types";
import { thDistrict } from "@/lib/th-labels";

/**
 * 클리닉이 같은 구역 동료들 사이에서 어디에 있는지 (2026-11-08).
 * 구글 지도에는 없는 상대 위치만 낸다: 구역 내 Trust Score 순위, 후기 수 백분위, 구역 중앙값.
 * 동료가 8곳 미만이면 비교가 의미 없어서 아무것도 그리지 않는다. 광고 여부와 무관한 순수 계산.
 */
const MIN_PEERS = 8;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const COPY = {
  en: {
    title: (d: string) => `Where it stands in ${d}`,
    rank: (r: number, n: number) => `#${r} of ${n} clinics by Trust Score`,
    vol: (rev: number, pct: number, med: number) =>
      `${rev.toLocaleString("en")} Google reviews — more than ${pct}% of clinics here (district median: ${Math.round(med).toLocaleString("en")}).`,
    score: (s: number, med: number) => `Trust Score ${s.toFixed(0)}; the district median is ${med.toFixed(0)}.`,
    note: "Computed from our data for the clinics listed on this site in the same district. Not influenced by advertising.",
  },
  th: {
    title: (d: string) => `ตำแหน่งในเขต${thDistrict(d)}`,
    rank: (r: number, n: number) => `อันดับ ${r} จาก ${n} คลินิก ตามคะแนน Trust Score`,
    vol: (rev: number, pct: number, med: number) =>
      `รีวิว Google ${rev.toLocaleString("th")} รายการ — มากกว่า ${pct}% ของคลินิกในเขตนี้ (ค่ากลาง: ${Math.round(med).toLocaleString("th")})`,
    score: (s: number, med: number) => `Trust Score ${s.toFixed(0)} ค่ากลางของเขตคือ ${med.toFixed(0)}`,
    note: "คำนวณจากข้อมูลของเราสำหรับคลินิกที่แสดงในเว็บไซต์นี้ในเขตเดียวกัน ไม่ได้รับอิทธิพลจากโฆษณา",
  },
  ko: {
    title: (d: string) => `${d} 안에서의 위치`,
    rank: (r: number, n: number) => `Trust Score 기준 ${n}곳 중 ${r}위`,
    vol: (rev: number, pct: number, med: number) =>
      `구글 후기 ${rev.toLocaleString("ko")}건 — 이 구역 클리닉의 ${pct}% 보다 많음 (구역 중앙값 ${Math.round(med).toLocaleString("ko")}건)`,
    score: (s: number, med: number) => `Trust Score ${s.toFixed(0)}, 구역 중앙값은 ${med.toFixed(0)}입니다.`,
    note: "이 사이트에 올라 있는 같은 구역 클리닉들의 우리 데이터로 계산했습니다. 광고와 무관합니다.",
  },
};

export function ClinicStanding({ clinic, peers, lang = "en" }: { clinic: Clinic; peers: Clinic[]; lang?: "en" | "th" | "ko" }) {
  const area = clinic.district;
  if (!area) return null;
  const group = peers.filter((p) => p.district === area);
  if (!group.some((p) => p.id === clinic.id)) group.push(clinic);
  if (group.length < MIN_PEERS) return null;
  const t = COPY[lang] ?? COPY.en;

  const rank = 1 + group.filter((p) => p.trust_score > clinic.trust_score).length;
  const others = group.filter((p) => p.id !== clinic.id);
  const below = others.filter((p) => (p.total_reviews ?? 0) < (clinic.total_reviews ?? 0)).length;
  const pct = Math.round((100 * below) / others.length);
  const medReviews = median(group.map((p) => p.total_reviews ?? 0));
  const medScore = median(group.map((p) => p.trust_score));

  return (
    <section className="bg-white border border-[var(--border)] rounded-xl p-5">
      <h2 className="text-lg font-bold mb-2">📍 {t.title(area)}</h2>
      <p className="text-base font-semibold mb-1">{t.rank(rank, group.length)}</p>
      <p className="text-sm leading-relaxed">{t.score(clinic.trust_score, medScore)}</p>
      <p className="text-sm leading-relaxed">{pct >= 10 ? t.vol(clinic.total_reviews ?? 0, pct, medReviews) : `${(clinic.total_reviews ?? 0).toLocaleString("en")} Google reviews (district median: ${Math.round(medReviews).toLocaleString("en")}).`}</p>
      <p className="mt-2 text-[11px] text-[var(--muted)]">{t.note}</p>
    </section>
  );
}
