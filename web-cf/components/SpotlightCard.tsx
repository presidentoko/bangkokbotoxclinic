// Editor's-pick organic Spotlight — used when no sponsored clinic is present.
// Sibling to SponsoredHero but with neutral palette (no paid gold ribbons).

import type { Clinic } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { CategoryIcon } from "./CategoryIcon";
import { loadPhotos } from "@/lib/photos";
import { formatTrustScore } from "@/lib/utils";
import { ClinicPhoto } from "./ClinicPhoto";
import { localePath } from "@/lib/localePath";
import { districtLabel, cityLabel, primaryTypeLabel, serviceLabel } from "@/lib/th-labels";

type Lang = "en" | "ko" | "th";
const COPY: Record<Lang, { pick: string; handPicked: string; trust: string; rating: string; reviews: string; viewDetails: string; site: string; bangkok: string }> = {
  en: { pick: "Editor's Pick #1", handPicked: "Hand-picked by our editors", trust: "Trust", rating: "Rating", reviews: "Reviews", viewDetails: "View details", site: "🌐 Site", bangkok: "Bangkok" },
  ko: { pick: "에디터 픽 #1", handPicked: "에디터가 직접 선정", trust: "신뢰도", rating: "평점", reviews: "리뷰", viewDetails: "상세 보기", site: "🌐 웹사이트", bangkok: "방콕" },
  th: { pick: "ตัวเลือกบรรณาธิการ #1", handPicked: "คัดสรรโดยทีมบรรณาธิการ", trust: "ความน่าเชื่อถือ", rating: "คะแนน", reviews: "รีวิว", viewDetails: "ดูรายละเอียด", site: "🌐 เว็บไซต์", bangkok: "กรุงเทพ" },
};

export async function SpotlightCard({ c, accent = "#0f766e", lang = "en" }: { c: Clinic; accent?: string; lang?: Lang }) {
  const t = COPY[lang] ?? COPY.en;
  const photoSet = await loadPhotos(c.id);
  const hero = photoSet?.photos?.[0];

  return (
    <article className="my-8 group relative overflow-hidden rounded-3xl bg-white shadow-xl border border-[var(--border)]">
      <div className="grid lg:grid-cols-[1.4fr_1fr]">
        {/* Photo side */}
        <a href={localePath(lang === "th" ? "th" : "en", `/clinic/${c.url_slug}`)} className="relative block aspect-[16/10] overflow-hidden bg-slate-100 lg:aspect-auto">
          {hero ? (
            <ClinicPhoto
              src={hero.thumb}
              alt={c.name}
              priority
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-slate-200 to-slate-400" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          <div className="absolute left-5 top-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 shadow-lg backdrop-blur">
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
              {t.pick}
            </span>
          </div>
        </a>

        {/* Info side */}
        <div className="flex flex-col justify-between p-7 sm:p-10">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest" style={{ color: accent }}>
              {t.handPicked}
            </div>
            <h3 className="mt-3 text-3xl sm:text-4xl font-black leading-tight tracking-tight">
              {c.name}
            </h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {(c.district && districtLabel(lang, c.district)) || (c.city_label && cityLabel(lang, c.city_label)) || t.bangkok}
              {primaryTypeLabel(lang, c.primary_type) && <> · {primaryTypeLabel(lang, c.primary_type)}</>}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 border-y py-5" style={{ borderColor: "var(--border)" }}>
            <div className="text-center">
              <div className="text-2xl font-black tabular-nums" style={{
                color: c.trust_score >= 75 ? "#16a34a" : c.trust_score >= 60 ? "#059669" : "#ca8a04",
              }}>
                {formatTrustScore(c.trust_score)}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{t.trust}</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-black tabular-nums">
                {c.rating.toFixed(1)}<span className="text-base font-medium text-[var(--muted)]">★</span>
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{t.rating}</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-black tabular-nums">{c.total_reviews.toLocaleString()}</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{t.reviews}</div>
            </div>
          </div>

          {c.categories.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {c.categories.slice(0, 5).map((cat) => (
                <span key={cat} className="bg-white border border-[var(--border)] text-xs px-2.5 py-1 rounded-full inline-flex items-center gap-1 font-medium">
                  <CategoryIcon category={cat} size={14} />
                  {serviceLabel(lang, cat, CATEGORY_LABELS[cat] ?? cat)}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <a
              href={localePath(lang === "th" ? "th" : "en", `/clinic/${c.url_slug}`)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition shadow-md hover:opacity-90"
              style={{ background: accent }}
            >
              {t.viewDetails} <span aria-hidden>→</span>
            </a>
            {c.website && (
              <a
                href={c.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[var(--border)] text-sm font-semibold hover:border-black transition"
              >
                {t.site}
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
