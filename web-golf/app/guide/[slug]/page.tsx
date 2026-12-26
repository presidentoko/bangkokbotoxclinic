import { notFound } from "next/navigation";
import { autoTitle } from "@/lib/dataDate";
import { GUIDES, findGuide } from "@/lib/guides";
import { findGuideKo } from "@/lib/guides_ko";
import { findGuideTh } from "@/lib/guides_th";
import { BreadcrumbJsonLd, FaqJsonLd, HowToJsonLd } from "@/components/JsonLd";
import { AffiliateInline, AdSlot } from "@/components/AffiliateSlot";
import { TravelStackAffiliate } from "@/components/TravelStackAffiliate";
import { loadMasterDb, topByTrust } from "@/lib/data";
import { RestaurantCard } from "@/components/RestaurantCard";
import type { Metadata } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.thailandgolfguide.com";

export async function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

// GUIDES 는 고정 목록 — 그 외는 봇/스캐너 probe. false = 즉시 404, ISR write 없음.
// (/guide/korean-golfer-blogs, /guide/pantip-golf-threads 는 별도 정적 라우트라 영향 없음.)
export const dynamicParams = false;

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const g = findGuide(slug);
  if (!g) return { title: "Guide not found" };
  const hasKo = !!findGuideKo(slug);
  const hasTh = !!findGuideTh(slug);
  const langs: Record<string, string> = { "x-default": `/guide/${slug}`, "en-US": `/guide/${slug}` };
  if (hasKo) langs["ko-KR"] = `/ko/guide/${slug}`;
  if (hasTh) langs["th-TH"] = `/th/guide/${slug}`;
  return {
    title: autoTitle(g.metaTitle),
    description: g.metaDescription,
    alternates: { canonical: `/guide/${slug}`, languages: langs },
    openGraph: {
      type: "article",
      title: g.title,
      description: g.metaDescription,
      publishedTime: g.updated,
      modifiedTime: g.updated,
    },
  };
}

export default async function GuidePage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const g = findGuide(slug);
  if (!g) notFound();

  const db = await loadMasterDb();
  const featured = topByTrust(db.restaurants, 6);
  const related = (g.related ?? []).map((s) => findGuide(s)).filter(Boolean);
  const hasKo = !!findGuideKo(slug);
  const hasTh = !!findGuideTh(slug);

  // Article schema
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.metaDescription,
    datePublished: g.updated,
    dateModified: g.updated,
    publisher: {
      "@type": "Organization",
      name: "Thailand Golf Guide",
      url: SITE,
    },
    author: {
      "@type": "Organization",
      name: "Thailand Golf Guide Editorial",
    },
    mainEntityOfPage: `${SITE}/guide/${g.slug}`,
  };

  return (
    <article className="max-w-3xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <a href="/guide" className="hover:text-[var(--fg)]">Guides</a>
        <span className="mx-2">›</span>
        <span>{g.title.replace(/ — .*$/, "").replace(/ \(\d{4}\)$/, "")}</span>
      </nav>

      <header className="mb-8">
        {(hasKo || hasTh) && (
          <div className="text-xs text-[var(--muted)] mb-2">
            English
            {hasKo && <> · <a href={`/ko/guide/${slug}`} className="underline hover:text-[var(--fg)]">한국어</a></>}
            {hasTh && <> · <a href={`/th/guide/${slug}`} className="underline hover:text-[var(--fg)]">ภาษาไทย</a></>}
          </div>
        )}
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3 text-balance">
          {g.title}
        </h1>
        <p className="text-base text-[var(--muted)] leading-relaxed">{g.intro}</p>
        <p className="text-xs text-[var(--muted)] mt-3 italic">
          Updated {g.updated} · Editorial guide · Independent of any course
        </p>
      </header>

      <AdSlot slot="guide-top" />

      <div className="prose prose-sm max-w-none mt-8 space-y-8">
        {g.sections.map((s, i) => (
          <section key={i}>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-3 mt-2">{s.heading}</h2>
            <p className="text-base leading-relaxed text-[var(--fg)] whitespace-pre-line">{s.body}</p>
          </section>
        ))}
      </div>

      {g.sources && g.sources.length > 0 && (
        <section className="mt-8 text-xs text-[var(--muted)]">
          <h2 className="font-semibold mb-1">Sources</h2>
          <ul className="list-disc pl-5 space-y-1">
            {g.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} rel="nofollow noopener" target="_blank" className="underline">{s.label}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AffiliateInline />
      <TravelStackAffiliate city={g.city_slugs?.[0] || "bangkok"} context="guide" />

      {g.faqs.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold mb-4">Frequently asked</h2>
          <div className="space-y-3">
            {g.faqs.map((f, i) => (
              <details key={i} className="bg-white border border-[var(--border)] rounded-lg p-4 group">
                <summary className="font-medium cursor-pointer flex items-center justify-between gap-3">
                  <span>{f.q}</span>
                  <span className="text-[var(--muted)] group-open:rotate-180 transition">⌄</span>
                </summary>
                <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed whitespace-pre-line">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Top-rated courses to book</h2>
          <p className="text-sm text-[var(--muted)] mb-4">
            Highest Trust Score courses across Thailand — based on real Google reviews.
          </p>
          <div className="grid gap-3">
            {featured.slice(0, 3).map((r, i) => (
              <RestaurantCard key={r.id} r={r} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-12 border-t border-[var(--border)] pt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)] mb-4">
            Related guides
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {related.map((r) => r && (
              <a
                key={r.slug}
                href={`/guide/${r.slug}`}
                className="block p-4 border border-[var(--border)] rounded-xl bg-white hover:border-[var(--accent)] transition"
              >
                <div className="font-medium leading-tight">{r.title.replace(/ — .*$/, "")}</div>
                <p className="text-xs text-[var(--muted)] mt-1">{r.metaDescription.slice(0, 100)}…</p>
              </a>
            ))}
          </div>
        </section>
      )}

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: "Guides", url: "/guide" },
        { name: g.title, url: `/guide/${g.slug}` },
      ]} />
      <FaqJsonLd faqs={g.faqs} />
      {g.slug === "booking-thai-golf" && (
        <HowToJsonLd
          name="How to Book Golf in Thailand"
          description="Step-by-step process for booking a tee time in Thailand — from choosing a channel through tipping the caddy."
          totalTime="PT15M"
          steps={[
            { name: "Pick your booking channel", text: "Choose between direct (course website / phone — cheapest, no English help), agency (Golfsavers / Sawasdee — full bundle), hotel concierge (best for first trip), or Klook (one-off rounds at popular tourist courses)." },
            { name: "Book lead time", text: "Weekend tee times at popular Bangkok-area courses: 1-2 weeks ahead. Weekday at the same courses: 1-3 days. Off-season (May-Sept): often same-day. Hua Hin and Pattaya weekends fill around Korean and Japanese tour cycles." },
            { name: "Understand what's included", text: "Green fee covers the round and course access. Caddy fee (~฿400), caddy tip (฿400-600), cart (฿700-1,000 if not walking), and club rental (฿700-2,500) are all extra. Visitor surcharges of 10-30% on weekends are common at country clubs." },
            { name: "Arrive 60-90 minutes early", text: "Allow time for locker, range balls, breakfast. Dress code: collared shirt, no denim, soft spikes only. Bring cash for caddy fee and tip (caddy is cash; green fee is usually card-accepted)." },
            { name: "Tip the caddy at round end", text: "Standard ฿400-500 at public courses, ฿500-800 at premium country clubs. Korean-speaking caddies typically receive ฿600-1,000 due to Korean tour-group tipping culture. Pay caddy fee at the clubhouse on arrival; tip in cash directly to the caddy after the round." },
          ]}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
    </article>
  );
}
