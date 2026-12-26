import { GUIDES } from "@/lib/guides";
import { autoTitle } from "@/lib/dataDate";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: autoTitle("Thailand Golf Travel Guides 2026 — Complete Planning Handbook"),
  description:
    "Complete Thailand golf travel guides: booking tee times, green fees, caddy tipping, best time to visit, Bangkok vs Pattaya, dress code — everything you need to plan your trip.",
  alternates: {
    canonical: "/guide",
    languages: { "x-default": "/guide", "en-US": "/guide", "ko-KR": "/ko/guide", "th-TH": "/th/guide" },
  },
};

export const dynamic = "force-static";

export default function GuideIndexPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>Guides</span>
      </nav>

      <h1 className="text-4xl font-bold tracking-tight mb-3">Thailand Golf Guides</h1>
      <p className="text-base text-[var(--muted)] leading-relaxed mb-10 max-w-2xl">
        Practical, no-fluff guides written by editors who actually play in Thailand. No paid placements, no agency talking points — just what you need to know before you book.
      </p>

      <div className="grid sm:grid-cols-2 gap-4">
        {GUIDES.map((g) => (
          <a
            key={g.slug}
            href={`/guide/${g.slug}`}
            className="group block p-6 border border-[var(--border)] rounded-2xl bg-white hover:border-[var(--accent)] hover:shadow-md transition"
          >
            <h2 className="text-lg font-bold leading-tight group-hover:text-[var(--accent)] transition">
              {g.title.replace(/ — .*$/, "").replace(/ \(\d{4}\)$/, "")}
            </h2>
            <p className="text-sm text-[var(--muted)] mt-2 leading-relaxed">
              {g.metaDescription}
            </p>
            <div className="mt-3 text-xs text-[var(--muted)]">Updated {g.updated}</div>
          </a>
        ))}
      </div>

      <h2 className="text-2xl font-bold tracking-tight mt-16 mb-4">Community roundups</h2>
      <p className="text-sm text-[var(--muted)] mb-6 max-w-2xl">
        Aggregated discussions from Naver (Korean) and Pantip (Thai) — real golfer voices outside the editorial.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        <a
          href="/guide/korean-golfer-blogs"
          className="group block p-6 border border-[var(--border)] rounded-2xl bg-white hover:border-[var(--accent)] hover:shadow-md transition"
        >
          <h3 className="text-lg font-bold leading-tight group-hover:text-[var(--accent)] transition">
            🇰🇷 한국 골퍼들의 태국 골프 후기 모음
          </h3>
          <p className="text-sm text-[var(--muted)] mt-2 leading-relaxed">
            지역별 한국 네이버 블로그 후기 200+편 큐레이션 — 방콕·파타야·후아힌·푸켓·치앙마이.
          </p>
        </a>
        <a
          href="/guide/pantip-golf-threads"
          className="group block p-6 border border-[var(--border)] rounded-2xl bg-white hover:border-[var(--accent)] hover:shadow-md transition"
        >
          <h3 className="text-lg font-bold leading-tight group-hover:text-[var(--accent)] transition">
            🇹🇭 Pantip Golf Threads
          </h3>
          <p className="text-sm text-[var(--muted)] mt-2 leading-relaxed">
            Curated Pantip discussions — local Thai and expat golfer conversations across 150+ threads.
          </p>
        </a>
      </div>

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: "Guides", url: "/guide" },
      ]} />
    </div>
  );
}
