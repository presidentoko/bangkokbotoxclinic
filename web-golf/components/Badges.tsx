// 신뢰도 / 검증 / 시간 / sponsored 배지들.

import type { Restaurant } from "@/lib/types";
import { sponsoredTier, SPONSORED_BADGE } from "@/lib/sponsored";

// Trust badge — Trust Score + verified review count.
export function AIVerifiedBadge({ r, size = "sm" }: { r: Restaurant; size?: "sm" | "md" }) {
  if (r.scraped_review_count < 5) return null;
  const cls = size === "md" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ${cls}`}
      style={{ background: "#ecfeff", color: "#155e75" }}
      title={`Trust Score is derived from ${r.scraped_review_count.toLocaleString()} verified Google reviews including ${r.local_guide_count} by Local Guides.`}
    >
      <span aria-hidden>✓</span>
      Trust Score {r.trust_score} · {r.total_reviews.toLocaleString()} reviews
    </span>
  );
}

export function SponsoredBadge({ id }: { id: string }) {
  const tier = sponsoredTier(id);
  if (!tier) return null;
  const cfg = SPONSORED_BADGE[tier];
  // 메탈릭 그라디언트 — 진짜 sponsored 슬롯 느낌
  const gradient =
    tier === "editors_pick" ? "linear-gradient(135deg, #fbbf24 0%, #f59e0b 50%, #d97706 100%)"
    : tier === "recommended" ? "linear-gradient(135deg, #38bdf8 0%, #2563eb 50%, #1d4ed8 100%)"
    : "linear-gradient(135deg, #d946ef 0%, #9333ea 50%, #7e22ce 100%)";
  return (
    <span
      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-bold whitespace-nowrap text-white shadow-md"
      style={{ background: gradient }}
    >
      <span>{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

export function Freshness({ generatedAt, mode = "card" }: {
  generatedAt: string;
  mode?: "card" | "detail";
}) {
  const ago = relativeTimeFromIso(generatedAt);
  if (mode === "card") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
        <span className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
        Updated {ago}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs text-[var(--muted)] bg-white px-3 py-1 rounded-full border border-[var(--border)]">
      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
      Last updated {ago}
    </span>
  );
}

export function RelativeRanking({ percentile, label }: {
  percentile: number;
  label: string;
}) {
  const top = Math.max(1, Math.round((1 - percentile / 100) * 100));
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ background: "#f0fdf4", color: "#166534" }}
    >
      <span aria-hidden>🏆</span>
      Top {top}% in {label}
    </span>
  );
}

function relativeTimeFromIso(iso: string): string {
  const then = new Date(iso).getTime();
  if (isNaN(then)) return "recently";
  const diff = Math.max(0, Date.now() - then);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

/** Visible data date: "Updated 2026-11-08" / "업데이트 2026-11-08" / bare date for th. */
export function UpdatedDate({ date, lang = "en", className = "" }: {
  date: string;
  lang?: "en" | "ko" | "th";
  className?: string;
}) {
  if (!date) return null;
  const label = lang === "ko" ? "업데이트 " : lang === "th" ? "" : "Updated ";
  return (
    <span className={`text-xs text-[var(--muted)] ${className}`}>
      {label}<time dateTime={date}>{date}</time>
    </span>
  );
}
