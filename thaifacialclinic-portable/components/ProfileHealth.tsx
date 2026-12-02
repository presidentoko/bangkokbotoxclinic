import type { Clinic } from "@/lib/types";
import { TRUST_FORMULA as F, trustBreakdown } from "@/lib/trustFormula";

type Action = {
  done: boolean;
  text: string;
  detail: string;
  gain: number;            // estimated Trust Score gain
  category: "photo" | "video" | "source" | "review" | "content" | "language";
};

// Mirrors scripts/build-data.mjs trustScore() via lib/trustFormula.ts — "if you did X, score would be Y".
// 2026-11-17: 공식이 평점(리뷰 수로 보정)·리뷰 수 두 항목으로 바뀌었다. 예전 목록(사진·영상·웹사이트·
// Bookimed·시술 4개 이상·언어)은 점수에 반영되지 않으므로 "+N점" 으로 약속하지 않는다.
export function computeActions(c: Clinic): Action[] {
  const out: Action[] = [];
  const now = trustBreakdown(c.rating, c.review_count);
  const r = c.review_count ?? 0;
  const rating = c.rating ?? 0;

  // Review volume — e.g. +50 reviews at the current rating.
  const more = r < 50 ? 50 - r : Math.min(r, 500);
  const withMore = trustBreakdown(rating, r + more);
  if (withMore.total > now.total) {
    out.push({
      done: false,
      text: `Get ${more.toLocaleString()} more Google reviews (currently ${r.toLocaleString()})`,
      detail: `Review volume is up to ${F.volumePoints} pts on a log scale (${F.volumeFullAt.toLocaleString()}+ reviews = full), and more reviews also pull your adjusted rating toward your real rating. Ask patients to review on Google directly — never pay for reviews.`,
      gain: withMore.total - now.total,
      category: "review",
    });
  } else {
    out.push({ done: true, text: "Review volume", detail: "Already at the maximum for this part of the score.", gain: 0, category: "review" });
  }

  // Rating — +0.1★
  if (rating > 0 && rating < 5) {
    const better = trustBreakdown(Math.min(5, rating + 0.1), r);
    out.push({
      done: false,
      text: `Raise your Google rating to ${Math.min(5, rating + 0.1).toFixed(1)}★ (currently ${rating.toFixed(1)}★)`,
      detail: "Respond professionally to negative reviews and follow up unhappy patients privately.",
      gain: better.total - now.total,
      category: "review",
    });
  }

  return out;
}

const CATEGORY_META: Record<Action["category"], { label: string; color: string }> = {
  photo:   { label: "Photos",   color: "#8b5cf6" },
  video:   { label: "Video",    color: "#ef4444" },
  source:  { label: "Sources",  color: "#0ea5e9" },
  review:  { label: "Reviews",  color: "#10b981" },
  content: { label: "Content",  color: "#f59e0b" },
  language:{ label: "Language", color: "#ec4899" },
};

export default function ProfileHealth({ c }: { c: Clinic }) {
  const actions = computeActions(c);
  const todo = actions.filter((a) => !a.done);
  const done = actions.filter((a) => a.done);
  const potentialGain = todo.reduce((s, a) => s + a.gain, 0);
  const newScore = Math.min(100, c.trust_score + potentialGain);

  return (
    <section className="card overflow-hidden">
      <div className="grid items-center gap-3 border-b p-5 sm:grid-cols-[1fr_auto]" style={{ borderColor: "rgb(var(--border))" }}>
        <div>
          <div className="eyebrow">Profile health</div>
          <h2 className="mt-1 font-display text-2xl font-bold">
            {todo.length === 0 ? "Your profile is fully optimized" : `${todo.length} improvements available`}
          </h2>
          {todo.length > 0 && (
            <p className="mt-1 text-sm muted">
              Implementing all suggestions could lift Trust Score from <strong className="text-[rgb(var(--fg))]">{c.trust_score}</strong> to <strong className="text-mint-700">~{newScore}</strong>{" "}
              <span className="text-xs muted">(+{potentialGain} pts)</span>
            </p>
          )}
        </div>
        {todo.length > 0 && (
          <div className="rounded-2xl bg-gradient-to-br from-mint-50 to-transparent dark:from-mint-950/30 p-4 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-mint-700">Potential</div>
            <div className="font-display text-3xl font-bold tabular-nums text-mint-700">+{potentialGain}</div>
            <div className="text-[10px] muted">Trust points</div>
          </div>
        )}
      </div>

      {/* Action list */}
      <ul className="divide-y" style={{ borderColor: "rgb(var(--border))" }}>
        {todo.length === 0 && (
          <li className="p-5 text-center text-sm muted">All major signals covered. Excellent baseline.</li>
        )}
        {todo.map((a, i) => {
          const meta = CATEGORY_META[a.category];
          return (
            <li key={i} className="p-4 sm:p-5">
              <div className="grid grid-cols-[auto_1fr_auto] gap-3 items-start">
                <span className="grid h-8 w-8 place-items-center rounded-full text-[10px] font-bold text-white"
                  style={{ background: meta.color }}>
                  +{a.gain}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold leading-tight">{a.text}</span>
                    <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                      style={{ color: meta.color, background: `${meta.color}15` }}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed muted">{a.detail}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Done items collapsed */}
      {done.length > 0 && (
        <div className="border-t bg-[rgb(var(--bg))] p-4" style={{ borderColor: "rgb(var(--border))" }}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-mint-700 mb-2">
            ✓ Already covered ({done.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {done.map((a, i) => (
              <span key={i} className="rounded-full bg-mint-100 px-2 py-0.5 text-[10px] font-bold text-mint-800 dark:bg-mint-900/40 dark:text-mint-200">
                ✓ {a.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
