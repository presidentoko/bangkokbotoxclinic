"use client";
// Trust Score breakdown popover — adapted for hair's Clinic shape.

import { useState } from "react";
import type { Clinic } from "@/lib/types";
import { TRUST_FORMULA as F, trustBreakdown } from "@/lib/trustFormula";

export default function TrustScoreExplainer({ clinic }: { clinic: Clinic }) {
  const [open, setOpen] = useState(false);

  const rating = clinic.rating ?? 0;
  const reviews = clinic.review_count ?? 0;
  const b = trustBreakdown(clinic.rating, clinic.review_count);

  // 2026-11-17: 실제 공식(scripts/build-data.mjs)과 같은 두 항목만 보여준다. 이전 목록
  // (평점 30·리뷰 20·스크랩 15·다중출처 15·사진 10·영상 10)은 실제 계산과 무관했다.
  const contributors = [
    {
      label: "Adjusted rating",
      weight: F.ratingPoints,
      earned: b.ratingPart,
      val: `${rating.toFixed(1)}★ on Google → ${b.adjusted.toFixed(2)}★ after adding ${F.priorReviews} reviews at ${F.priorRating.toFixed(1)}★ (${F.ratingFloor.toFixed(1)}★ = 0 pts, 5.0★ = ${F.ratingPoints} pts)`,
    },
    {
      label: "Review volume (log scale)",
      weight: F.volumePoints,
      earned: b.volumePart,
      val: `${reviews.toLocaleString()} Google reviews (${F.volumeFullAt.toLocaleString()}+ = full ${F.volumePoints} pts)`,
    },
  ];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 hover:underline"
      >
        ⓘ How
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal="true"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="px-5 py-3 border-b flex items-center justify-between" style={{ borderColor: "rgb(var(--border))" }}>
              <h3 className="font-black">Trust Score: {clinic.trust_score.toFixed(0)} / 100</h3>
              <button onClick={() => setOpen(false)} className="text-[rgb(var(--muted))] hover:text-black text-lg -m-2 p-2">✕</button>
            </div>
            <div className="p-5">
              <p className="text-xs text-[rgb(var(--muted))] mb-4 leading-relaxed">
                Two numbers from the clinic&apos;s Google Maps listing, nothing else. We never charge clinics to boost this number.
              </p>
              <ul className="space-y-2">
                {contributors.map((c, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-lg border p-3 bg-slate-50 border-slate-200">
                    <span className="grid h-9 min-w-9 px-1 place-items-center rounded-full text-xs font-black bg-emerald-500 text-white tabular-nums">
                      {c.earned.toFixed(0)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold">{c.label} · {c.earned.toFixed(1)} / {c.weight}</div>
                      <div className="text-[11px] text-[rgb(var(--muted))]">{c.val}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </>
  );
}
