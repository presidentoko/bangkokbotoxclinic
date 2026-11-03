import Link from "next/link";
import type { Restaurant } from "@/lib/types";
import { profileFacts } from "@/lib/profile";

/**
 * 구글 패널에 없는 것 — 원본 리뷰를 집계해서만 나오는 사실들.
 *
 * 구글이 보여주는 건 평균 별점, 리뷰 수, 가격 기호다. 여기엔 리뷰어가 어느
 * 언어로 쓰는지, 직접 신고한 1인당 지출, 음식·서비스·분위기 중 어디서 점수를
 * 잃는지, 기다렸는지가 들어간다. 모든 줄은 근거가 된 표본 수를 단다 — "대부분"
 * 이라는 말이 3명을 뜻할 수도 300명을 뜻할 수도 있기 때문이다.
 *
 * 렌더 규칙(어느 사실을 보여줄지, 표본이 얼마면 말을 멈출지)은 lib/profile.ts 에
 * 있다. 여기는 그려주기만 한다.
 */
export function DinerProfile({ r }: { r: Restaurant }) {
  const facts = profileFacts(r);
  if (facts.length === 0 || !r.insights) return null;
  const { n, from, to } = r.insights;
  const span = from && to ? (from === to ? from : `${from}–${to}`) : null;

  return (
    <section className="dp" aria-label="What diners report">
      <h2 className="dp-h">What diners actually report</h2>
      <p className="dp-sub">
        Counted from {n.toLocaleString("en-US")} Google reviews{span ? ` (${span})` : ""} — details Google&apos;s own panel doesn&apos;t show.
      </p>
      <dl className="dp-list">
        {facts.map((f) => (
          <div className="dp-row" key={f.kind}>
            <dt>{f.label}</dt>
            <dd>
              {f.text} <span className="dp-n">n={f.n}</span>
              {f.href && (
                <>
                  <br />
                  <Link prefetch={false} href={f.href} className="dp-link">{f.hrefLabel ?? "How we counted"} →</Link>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <style>{`
        .dp{border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:20px 0;background:#fff}
        .dp-h{font-size:15px;font-weight:650;margin:0 0 4px;color:#0f172a}
        .dp-sub{font-size:12px;color:#64748b;margin:0 0 12px;line-height:1.5}
        .dp-list{margin:0}
        .dp-row{display:grid;grid-template-columns:150px 1fr;gap:12px;padding:9px 0;border-top:1px solid #f1f5f9}
        .dp-row:first-child{border-top:0;padding-top:0}
        .dp-row dt{font-size:12px;font-weight:600;color:#475569}
        .dp-row dd{margin:0;font-size:13px;color:#0f172a;line-height:1.55}
        .dp-n{font-size:11px;color:#94a3b8;white-space:nowrap}
        .dp-link{font-size:12px;color:#e8604c}
        .dp-link:hover{text-decoration:underline}
        @media (max-width:560px){.dp-row{grid-template-columns:1fr;gap:2px}}
      `}</style>
    </section>
  );
}
