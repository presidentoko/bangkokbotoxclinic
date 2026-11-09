import Link from "next/link";
import { getClinicInsights, wilson, type ClinicAspect } from "@/lib/clinicInsights";
import type { Clinic } from "@/lib/types";

/**
 * 구역(district) 단위 리뷰 집계 (2026-11-08).
 *
 * 구글 지도에도 다른 디렉터리에도 없는 숫자만 낸다: 이 구역 클리닉들의 리뷰를 항목별로
 * 합산한 긍정 비율을, 이 사이트 전체 평균과 나란히 놓는다. 페이지마다 값이 달라서
 * "같은 틀에 이름만 바꾼" 페이지가 아니게 된다. 후기 본문은 쓰지 않고 숫자만 쓴다.
 *
 * 항목 집계는 scripts/build_clinic_insights.py (키워드 + 부정어 처리). 언급 30건 미만인
 * 항목은 말할 근거가 없으니 숨긴다. 구역 안 클리닉이 3곳 미만이면 아무것도 안 그린다.
 */

const ASPECTS: Record<ClinicAspect, string> = {
  painless: "little or no pain",
  explanation: "clear explanations",
  staff: "staff attitude",
  cleanliness: "cleanliness",
  value: "fair pricing",
  english: "English communication",
};
const LABEL: Record<ClinicAspect, string> = {
  painless: "Little or no pain",
  explanation: "Explains treatment clearly",
  staff: "Staff attitude",
  cleanliness: "Cleanliness",
  value: "Fair pricing",
  english: "English communication",
};
const MIN_AREA_MENTIONS = 30;
const MIN_CLINICS = 3;
const MIN_TOP_MENTIONS = 10;

type Tally = Record<ClinicAspect, { pos: number; neg: number }>;

function tally(clinics: Clinic[]): { t: Tally; analysedClinics: number; reviews: number } {
  const t = Object.fromEntries((Object.keys(ASPECTS) as ClinicAspect[]).map((k) => [k, { pos: 0, neg: 0 }])) as Tally;
  let analysedClinics = 0;
  let reviews = 0;
  for (const c of clinics) {
    const ins = getClinicInsights(c.id);
    if (!ins || ins.analysed === 0) continue;
    analysedClinics++;
    reviews += ins.analysed;
    for (const k of Object.keys(t) as ClinicAspect[]) {
      t[k].pos += ins.aspects[k].pos;
      t[k].neg += ins.aspects[k].neg;
    }
  }
  return { t, analysedClinics, reviews };
}

export function AreaInsights({ clinics, baseline, areaName, prep = "in" }: { clinics: Clinic[]; baseline: Clinic[]; areaName: string; prep?: "in" | "of" }) {
  if (clinics.length < MIN_CLINICS) return null;
  const area = tally(clinics);
  if (area.analysedClinics < MIN_CLINICS) return null;
  const base = tally(baseline);

  const rows = (Object.keys(ASPECTS) as ClinicAspect[])
    .map((k) => {
      const n = area.t[k].pos + area.t[k].neg;
      const bn = base.t[k].pos + base.t[k].neg;
      if (n < MIN_AREA_MENTIONS || bn === 0) return null;
      const pct = Math.round((100 * area.t[k].pos) / n);
      const basePct = Math.round((100 * base.t[k].pos) / bn);
      // 구역 비율의 95% 구간이 전체 평균을 벗어날 때만 "높다/낮다"고 말한다 (표본이 작으면 말하지 않는다).
      const lo = 100 * wilson(area.t[k].pos, n);
      const hi = 100 * (1 - wilson(area.t[k].neg, n));
      // 키워드로 센 긍정 비율은 거의 전부 95~100% 라 1~2%p 차이는 의미가 없다.
      // 구간이 평균을 벗어나고 **차이가 3%p 이상**일 때만 "높다/낮다"고 쓴다.
      const gap = pct - basePct;
      const diff = lo > basePct && gap >= 3 ? "above" : hi < basePct && gap <= -3 ? "below" : "same";
      // 구역마다 실제로 달라지는 값: 리뷰 100건당 이 항목이 언급된 횟수.
      const per100 = (100 * n) / area.reviews;
      const basePer100 = (100 * bn) / base.reviews;
      return { k, n, pct, basePct, diff, per100, basePer100 } as const;
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.n - a.n);
  if (rows.length === 0) return null;

  // 가장 두드러지는 항목: 전체 평균과의 차이가 큰 쪽 (구간이 평균을 벗어난 것만)
  const above = rows.filter((r) => r.diff === "above").sort((a, b) => b.pct - b.basePct - (a.pct - a.basePct))[0];
  const below = rows.filter((r) => r.diff === "below").sort((a, b) => a.pct - a.basePct - (b.pct - b.basePct))[0];

  // 항목별 상위 클리닉 (언급 10건 이상, Wilson 하한 기준)
  const pickTop = (k: ClinicAspect) => {
    let best: { c: Clinic; score: number; n: number } | null = null;
    for (const c of clinics) {
      const ins = getClinicInsights(c.id);
      if (!ins) continue;
      const n = ins.aspects[k].pos + ins.aspects[k].neg;
      if (n < MIN_TOP_MENTIONS) continue;
      const score = wilson(ins.aspects[k].pos, n);
      if (!best || score > best.score) best = { c, score, n };
    }
    return best;
  };
  // 이 구역 리뷰어가 유독 많이 이야기하는 항목 (언급 비율이 사이트 평균의 1.25배 이상)
  const talked = rows
    .filter((r) => r.basePer100 > 0 && r.per100 / r.basePer100 >= 1.25)
    .sort((a, b) => b.per100 / b.basePer100 - a.per100 / a.basePer100)[0];
  const topKey = talked?.k ?? above?.k ?? rows[0].k;
  const top = pickTop(topKey);

  return (
    <section className="my-8 bg-white border border-[var(--border)] rounded-xl p-5">
      <h2 className="text-lg font-bold mb-1">
        📊 What reviewers {prep} {areaName} say
      </h2>
      <p className="text-xs text-[var(--muted)] mb-3">
        Our own count across {area.reviews.toLocaleString("en")} reviews of {area.analysedClinics} clinics here,
        next to the average for all {base.analysedClinics.toLocaleString("en")} clinics on this site. Share of mentions that are positive.
      </p>
      <p className="text-sm leading-relaxed mb-4">
        {talked && (
          <>
            Reviewers {prep} {areaName} bring up <strong>{ASPECTS[talked.k]}</strong> more than elsewhere:{" "}
            {talked.per100.toFixed(1)} mentions per 100 reviews, against {talked.basePer100.toFixed(1)} site-wide.{" "}
          </>
        )}
        {above && (
          <>
            <strong>{LABEL[above.k]}</strong> is a relative strength here
            ({above.pct}% positive vs {above.basePct}% site-wide, {above.n.toLocaleString("en")} mentions).{" "}
          </>
        )}
        {below && (
          <>
            <strong>{LABEL[below.k]}</strong> is where this area trails
            ({below.pct}% vs {below.basePct}% site-wide, {below.n.toLocaleString("en")} mentions).{" "}
          </>
        )}
        {!talked && !above && !below && (
          <>Reviews here read much like the rest of the site: nothing stands out in either direction. </>
        )}
        {top && (
          <>
            For {ASPECTS[topKey]}, the clinic with the strongest record here is{" "}
            <Link href={`/clinic/${top.c.url_slug}`} className="underline hover:no-underline">{top.c.name}</Link>{" "}
            ({top.n} mentions).
          </>
        )}
      </p>
      <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
        {rows.map((r) => (
          <li key={r.k}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{LABEL[r.k]}</span>
              <span className="tabular-nums">
                <strong>{r.pct}%</strong>{" "}
                <span className="text-xs text-[var(--muted)]">
                  positive · {r.per100.toFixed(1)} mentions/100 reviews (site {r.basePer100.toFixed(1)})
                </span>
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-gray-100 overflow-hidden mt-1" aria-hidden="true">
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${r.pct}%` }} />
              <div className="absolute top-0 h-full w-0.5 bg-gray-700" style={{ left: `${r.basePct}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-[var(--muted)] leading-relaxed">
        Counted by keyword in English and Thai reviews; a mention preceded by a negation counts the other way.
        Aspects with fewer than {MIN_AREA_MENTIONS} mentions in the area are not shown. The dark tick marks the site-wide positive share. Differences under 3 points are not called out.
        Ads and sponsorship play no part in these numbers.
      </p>
    </section>
  );
}
