"use client";
import Link from "next/link";
import { useLocale } from "@/hooks/useLocale";
import { strings, tr } from "@/lib/strings";
import { CUISINE_LABELS } from "@/lib/types";
import { localizedHubHref } from "@/lib/localizedHref";
import { slugify } from "@/lib/slug";

export function ClientFooter({
  brand,
  year,
  topCuisines = [],
  topDistricts = [],
}: {
  brand: string;
  year: number;
  topCuisines?: string[];
  topDistricts?: string[];
}) {
  const locale = useLocale();
  const s = strings.footer;
  const c = strings.common;

  return (
    <footer className="border-t border-[var(--border)] mt-16 bg-[var(--card)]">
      <div className="max-w-5xl mx-auto px-4 py-8 text-sm text-[var(--muted)]">
        <p className="font-serif-display text-xl text-[var(--fg)] mb-1">{tr(s.tagline, locale)}</p>
        <p className="text-xs text-[var(--muted)] mb-5 max-w-xl">
          {tr(s.desc, locale)}{" "}
          <Link prefetch={false} href="/famous-vs-good" className="text-[var(--accent)] hover:underline font-medium">
            {tr(s.seeDetector, locale)}
          </Link>
        </p>

        {(topCuisines.length > 0 || topDistricts.length > 0) && (
          <div className="flex flex-wrap gap-x-8 gap-y-4 mb-5 pb-5 border-b border-[var(--border)]">
            {topCuisines.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide font-bold mb-2">Popular cuisines</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {topCuisines.map((cat) => (
                    <Link prefetch={false} key={cat} href={localizedHubHref(`/c/${cat}`, locale)} className="hover:text-[var(--fg)]">
                      {CUISINE_LABELS[cat] ?? cat}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {topDistricts.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide font-bold mb-2">Popular areas</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {topDistricts.map((d) => (
                    <Link prefetch={false} key={d} href={localizedHubHref(`/d/${slugify(d)}`, locale)} className="hover:text-[var(--fg)]">
                      {d}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-x-8 gap-y-3 mb-4">
          <Link prefetch={false} href="/famous-vs-good" className="hover:text-[var(--fg)] font-medium">{tr(c.snsCheck, locale)}</Link>
          <Link prefetch={false} href="/insights" className="hover:text-[var(--fg)] font-medium">Data reads</Link>
          <Link prefetch={false} href="/overrated-on-google" className="hover:text-[var(--fg)] font-medium">Google vs Wongnai</Link>
          <Link prefetch={false} href="/about" className="hover:text-[var(--fg)]">{tr(c.about, locale)}</Link>
          <Link prefetch={false} href="/contact" className="hover:text-[var(--fg)]">{tr(c.contact, locale)}</Link>
          <Link prefetch={false} href="/for-restaurants" className="hover:text-[var(--fg)]">{tr(c.forRestaurants, locale)}</Link>
          <a href="/sitemap.xml" className="hover:text-[var(--fg)]">Sitemap</a>
          <a href="/llms.txt" className="hover:text-[var(--fg)]">llms.txt</a>
          <a href="/feed.xml" className="hover:text-[var(--fg)]">RSS</a>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 mb-4 text-xs">
          <Link prefetch={false} href="/" hrefLang="en" className="hover:text-[var(--fg)]">English</Link>
          <Link prefetch={false} href="/th" hrefLang="th" className="hover:text-[var(--fg)]">ไทย</Link>
          <Link prefetch={false} href="/ko" hrefLang="ko" className="hover:text-[var(--fg)]">한국어</Link>
        </div>
        <p className="text-xs leading-relaxed max-w-2xl">{tr(s.disclaimer, locale)}</p>
        <p className="text-xs mt-3">© {year} {brand} · {tr(s.tagline, locale)}</p>
      </div>
    </footer>
  );
}
