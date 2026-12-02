import type { Clinic } from "@/lib/types";

/**
 * "리뷰 구성" 블록 (2026-11-10): 이 클리닉 리뷰가 누구에게서, 언제 쓰였는지를 사이트 중앙값 옆에 놓는다.
 * 판정 문구 없음 — 숫자와 중앙값만. "가짜/의심/조작" 같은 단어는 쓰지 않는다(명예훼손 리스크).
 * 우리가 읽은 리뷰(scraped_review_count)가 20건 미만이면 아무것도 그리지 않는다.
 * 구글 기본 정렬(관련성순)로 읽은 표본이라 전체 리뷰와 다를 수 있다고 밝힌다.
 */
const MIN_READ = 20;

type Row = { label: string; value: string; site: string };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const recentShare = (c: Clinic) => {
  const t = c.rating_trend;
  if (!t) return null;
  const n = (t.recent?.count ?? 0) + (t.midterm?.count ?? 0) + (t.old?.count ?? 0);
  return n >= MIN_READ ? (100 * (t.recent?.count ?? 0)) / n : null;
};
const guideShare = (c: Clinic) =>
  (c.scraped_review_count ?? 0) >= MIN_READ ? (100 * (c.local_guide_count ?? 0)) / c.scraped_review_count : null;
const experience = (c: Clinic) =>
  (c.scraped_review_count ?? 0) >= MIN_READ && (c.avg_author_review_count ?? 0) > 0 ? c.avg_author_review_count : null;

const COPY = {
  en: {
    title: "How the reviews are spread",
    recent: "Reviews written in the last 3 months",
    guide: "Reviewers who are Google Local Guides",
    exp: "Reviews the average reviewer has written",
    site: (v: string) => `site median ${v}`,
    note: (n: number) =>
      `Based on the ${n} Google reviews we read for this clinic, in Google's default order, so it may differ from all of its reviews. The site median covers the other clinics on this site. These are counts, not a verdict.`,
  },
  th: {
    title: "รีวิวกระจายตัวอย่างไร",
    recent: "รีวิวที่เขียนในช่วง 3 เดือนล่าสุด",
    guide: "ผู้รีวิวที่เป็น Local Guide ของ Google",
    exp: "จำนวนรีวิวเฉลี่ยที่ผู้รีวิวเคยเขียน",
    site: (v: string) => `ค่ากลางของเว็บไซต์ ${v}`,
    note: (n: number) =>
      `คำนวณจากรีวิว Google ${n} รายการที่เราอ่านของคลินิกนี้ ตามลำดับเริ่มต้นของ Google จึงอาจต่างจากรีวิวทั้งหมด ค่ากลางคิดจากคลินิกอื่นในเว็บไซต์นี้ เป็นตัวเลขเท่านั้น ไม่ใช่ข้อสรุป`,
  },
  ko: {
    title: "후기 구성",
    recent: "최근 3개월 안에 쓰인 후기",
    guide: "구글 Local Guide 인 후기 작성자",
    exp: "작성자 1인당 평균 후기 수",
    site: (v: string) => `사이트 중앙값 ${v}`,
    note: (n: number) =>
      `이 클리닉의 구글 후기 중 우리가 읽은 ${n}건(구글 기본 정렬) 기준이라 전체 후기와 다를 수 있습니다. 사이트 중앙값은 이 사이트의 다른 클리닉 기준입니다. 판정이 아니라 집계 숫자입니다.`,
  },
};

export function ReviewMix({ clinic, peers, lang = "en" }: { clinic: Clinic; peers: Clinic[]; lang?: "en" | "th" | "ko" }) {
  if ((clinic.scraped_review_count ?? 0) < MIN_READ) return null;
  const t = COPY[lang] ?? COPY.en;
  const others = peers.filter((p) => p.id !== clinic.id);

  const defs: { label: string; f: (c: Clinic) => number | null; fmt: (v: number) => string }[] = [
    { label: t.recent, f: recentShare, fmt: (v) => `${Math.round(v)}%` },
    { label: t.guide, f: guideShare, fmt: (v) => `${Math.round(v)}%` },
    { label: t.exp, f: experience, fmt: (v) => v.toFixed(1) },
  ];

  const rows: Row[] = [];
  for (const d of defs) {
    const mine = d.f(clinic);
    if (mine == null) continue;
    const pool = others.map(d.f).filter((x): x is number => x != null);
    if (pool.length < 30) continue;
    rows.push({ label: d.label, value: d.fmt(mine), site: t.site(d.fmt(median(pool))) });
  }
  if (rows.length < 2) return null;

  return (
    <section className="bg-white border border-[var(--border)] rounded-xl p-5 mt-4">
      <h2 className="text-lg font-bold mb-3">🧮 {t.title}</h2>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="flex items-baseline justify-between gap-3 text-sm">
            <span>{r.label}</span>
            <span className="tabular-nums">
              <strong>{r.value}</strong> <span className="text-xs text-[var(--muted)]">· {r.site}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-[var(--muted)] leading-relaxed">{t.note(clinic.scraped_review_count)}</p>
    </section>
  );
}
