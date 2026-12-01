import type { Restaurant } from "@/lib/types";
import { CATEGORY_LABELS, CATEGORY_ICONS } from "@/lib/types";
import { TrustBadge } from "./TrustBadge";
import { AIVerifiedBadge } from "./Badges";
import { sponsoredTier } from "@/lib/sponsored";
import { coursePath } from "@/lib/courseSlug";

export function RestaurantCard({ r, rank }: { r: Restaurant; rank?: number }) {
  const trend = r.rating_trend.trend;
  const trending = trend === "improving";
  const tier = sponsoredTier(r.id);
  const photo = r.hero_image || r.top_photo_url || null;

  const tierStyles = tier === "editors_pick"
    ? { wrapper: "shadow-lg shadow-amber-200/40 ring-2 ring-amber-300", corner: "from-amber-400 to-yellow-600" }
    : tier === "recommended"
    ? { wrapper: "shadow-lg shadow-blue-200/40 ring-2 ring-sky-300", corner: "from-sky-500 to-blue-600" }
    : tier === "featured"
    ? { wrapper: "shadow-lg shadow-purple-200/40 ring-2 ring-fuchsia-300", corner: "from-fuchsia-500 to-purple-600" }
    : { wrapper: "", corner: "" };

  return (
    <div
      className={`group block border border-[var(--border)] rounded-xl bg-white hover:shadow-md hover:border-gray-300 transition relative overflow-hidden ${tierStyles.wrapper}`}
    >
      {tier && (
        <>
          <div className={`absolute top-0 right-0 z-10 bg-gradient-to-r ${tierStyles.corner} text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-bl-lg shadow-md`}>
            {tier === "editors_pick" ? "★ Editor's Pick" : tier === "recommended" ? "✓ Recommended" : "◆ Featured"}
          </div>
        </>
      )}

      <a href={`${coursePath(r.id)}`} className="block">
        {photo && (
          <div className="relative h-40 bg-gray-100 overflow-hidden border-b border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt={r.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}

        <div className="p-5 pb-3">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-1 flex-wrap">
                {rank !== undefined && (
                  <span className="font-bold text-[var(--fg)] tabular-nums">#{rank}</span>
                )}
                {r.district && (
                  <span className="flex items-center gap-1">
                    <span aria-hidden>📍</span>
                    {r.district}
                  </span>
                )}
                {r.city_label && (
                  <span className="text-[var(--muted)]">{r.city_label}</span>
                )}
                {r.business_status === "Open" && (
                  <span className="flex items-center gap-1 text-green-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    Open
                  </span>
                )}
                {trending && (
                  <span className="flex items-center gap-0.5 text-green-700 font-medium">
                    ↗ Trending
                  </span>
                )}
                {r.price_symbol && (
                  <span className="text-[var(--muted)]">{r.price_symbol}</span>
                )}
              </div>
              <h3 className="font-semibold text-base group-hover:text-[var(--accent)] transition truncate">
                {r.name}
              </h3>
              <p className="text-sm text-[var(--muted)] truncate mt-0.5">
                {r.primary_type}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="bg-yellow-50 text-yellow-900 px-2.5 py-1 rounded-md text-sm font-bold whitespace-nowrap">
                ★ {r.rating.toFixed(1)}
              </div>
              <div className="text-xs text-[var(--muted)] mt-1 tabular-nums">
                {r.total_reviews.toLocaleString()} reviews
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
            <TrustBadge score={r.trust_score} size="md" />
            <div className="flex flex-wrap gap-1.5 text-xs justify-end items-center">
              <AIVerifiedBadge r={r} size="sm" />
              {r.categories.slice(0, 3).map((c) => (
                <span key={c} className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1 font-medium">
                  <span aria-hidden>{CATEGORY_ICONS[c] ?? "⛳"}</span>
                  {CATEGORY_LABELS[c] ?? c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </a>

      <div className="px-5 pb-4 flex gap-2">
        <a
          href={`${coursePath(r.id)}`}
          className="flex-1 text-center py-2 px-3 rounded-lg bg-black text-white text-xs font-bold hover:bg-gray-800 transition"
        >
          View details →
        </a>
        <a
          href={r.maps_url}
          target="_blank"
          rel="noopener noreferrer"
          className="py-2 px-3 rounded-lg bg-white border border-[var(--border)] text-xs font-bold hover:border-black transition flex items-center"
          title="View on Google Maps"
          aria-label="View on Google Maps"
        >
          📍
        </a>
        {r.phone && (
          <a
            href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}
            className="py-2 px-3 rounded-lg bg-white border border-[var(--border)] text-xs font-bold hover:border-black transition flex items-center"
            title={`Call ${r.phone}`}
            aria-label="Call course"
          >
            📞
          </a>
        )}
        {r.website && (
          <a
            href={r.website}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="py-2 px-3 rounded-lg bg-white border border-[var(--border)] text-xs font-bold hover:border-black transition flex items-center"
            title={`Website: ${r.website}`}
            aria-label="Course website"
          >
            🌐
          </a>
        )}
      </div>
    </div>
  );
}
