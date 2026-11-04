import { notFound } from "next/navigation";
import { loadMasterDb, filterByDistrict, slugify } from "@/lib/data";
import { RestaurantCard } from "@/components/RestaurantCard";
import { BreadcrumbJsonLd, CollectionPageJsonLd } from "@/components/JsonLd";
import { AffiliateInline, AdSlot } from "@/components/AffiliateSlot";
import { sortWithSponsored } from "@/lib/sponsored";
import { CUISINE_LABELS } from "@/lib/types";
import { GenericShareButton } from "@/components/ShareButton";
import { districtFacts } from "@/lib/insights";
import { SplitShowcase } from "@/components/SplitShowcase";
import { overratedRows, localRows, OVERRATED_MIN_ROWS, LOCALS_MIN_ROWS } from "@/lib/districtPages";
import type { Metadata } from "next";

// Static. app/layout.tsx calls headers() to set <html lang>, which makes
// every route dynamic unless it opts out — so these hub pages, which are
// the site's main search-landing surface, were server-rendering on every
// request despite having generateStaticParams and no dynamic data of their
// own. Nothing here reads searchParams, cookies or headers.
export const dynamic = "force-static";

function districtFromSlug(slug: string, all: string[]): string | null {
  const target = slug.toLowerCase();
  return all.find((d) => slugify(d) === target) ?? null;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  const db = await (await import("@/lib/data")).loadMasterDb();
  const districts = Array.from(new Set(
    Object.keys(db.district_counts).map((k) => k.split("/")[1])
  ));
  return districts.map((d) => ({ district: slugify(d) }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ district: string }> }
): Promise<Metadata> {
  const { district } = await params;
  const db = await loadMasterDb();
  const allDistricts = Array.from(new Set(
    Object.keys(db.district_counts).map((k) => k.split("/")[1])
  ));
  const districtName = districtFromSlug(district, allDistricts) ?? district;
  const count = db.restaurants.filter((r) => r.district === districtName).length;
  return {
    title: `${count} Restaurants in ${districtName} — Real Reviews, Not SNS Hype`,
    description: `${count} restaurants in ${districtName} ranked by verified Google review analysis. Trust Score, reviewer credibility, and what diners actually mention.`,
    alternates: {
      canonical: `/d/${district}`,
      languages: {
        en: `/d/${district}`,
        th: `/th/d/${district}`,
        ko: `/ko/d/${district}`,
        "x-default": `/d/${district}`,
      },
    },
    openGraph: {
      title: `Restaurants in ${districtName}`,
      description: `${count} verified restaurants. Trust Score ranking from real reviews.`,
      url: `/d/${district}`,
    },
  };
}

export default async function DistrictPage(
  { params }: { params: Promise<{ district: string }> }
) {
  const { district } = await params;
  const db = await loadMasterDb();
  const allDistricts = Array.from(new Set(
    Object.keys(db.district_counts).map((k) => k.split("/")[1])
  ));
  const districtName = districtFromSlug(district, allDistricts);
  if (!districtName) notFound();

  const filtered = sortWithSponsored(filterByDistrict(db.restaurants, districtName));

  const cuisineCounts = new Map<string, number>();
  for (const r of filtered) {
    for (const c of r.cuisines) cuisineCounts.set(c, (cuisineCounts.get(c) ?? 0) + 1);
  }
  const facts = districtFacts(filtered);
  const cuisinesHere = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>{districtName}</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
        Restaurants in {districtName}
      </h1>
      <p className="text-[var(--muted)] mb-4">
        {filtered.length} restaurants across all cuisines in {districtName}.
      </p>
      <div className="mb-8">
        <GenericShareButton
          title={`Restaurants in ${districtName}, Bangkok`}
          text={`${filtered.length} verified restaurants in ${districtName}, ranked by real Google review Trust Score:`}
          url={`/d/${district}`}
          label="Share this list"
        />
      </div>

      {facts.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)] mb-3">
            {districtName} in numbers
          </h2>
          <dl className="grid gap-2 sm:grid-cols-3">
            {facts.map((f) => (
              <div key={f.label} className="rounded-lg border border-[var(--border)] bg-white p-3">
                <dt className="text-xs text-[var(--muted)]">{f.label}</dt>
                <dd className="font-semibold">{f.value}</dd>
                <dd className="text-xs text-[var(--muted)]">{f.n}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <SplitShowcase restaurants={filtered} scope={districtName} />
      {(overratedRows(filtered).length >= OVERRATED_MIN_ROWS || localRows(filtered).length >= LOCALS_MIN_ROWS) && (
        <p className="mb-8 text-sm flex flex-wrap gap-4">
          {localRows(filtered).length >= LOCALS_MIN_ROWS && (
            <a className="underline font-semibold" href={`/where-locals-eat/${district}`}>Where locals eat in {districtName} →</a>
          )}
          {overratedRows(filtered).length >= OVERRATED_MIN_ROWS && (
            <a className="underline font-semibold" href={`/overrated-on-google/${district}`}>Overrated on Google in {districtName}? →</a>
          )}
        </p>
      )}

      {cuisinesHere.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)] mb-3">
            By cuisine in {districtName}
          </h2>
          <div className="flex flex-wrap gap-2">
            {cuisinesHere.map(([c, n]) => (
              <a
                key={c}
                href={`/c/${c}/${district}`}
                className="px-3 py-1.5 rounded-full border border-[var(--border)] text-sm bg-white hover:border-[var(--accent)] hover:text-[var(--accent)] transition"
              >
                {CUISINE_LABELS[c] ?? c} <span className="text-[var(--muted)]">{n}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-3">
        {filtered.slice(0, 10).map((r, i) => (
          <RestaurantCard key={r.id} r={r} rank={i + 1} />
        ))}
      </div>
      <AffiliateInline district={districtName} />
      <AdSlot slot="district-mid" />
      <div className="grid gap-3 mt-3">
        {filtered.slice(10, 36).map((r, i) => (
          <RestaurantCard key={r.id} r={r} rank={i + 11} />
        ))}
      </div>
      {filtered.length > 36 && (
        <p className="mt-6 text-sm text-[var(--muted)]">
          Showing top 36 of {filtered.length}. Use cuisine filters to narrow.
        </p>
      )}

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: districtName, url: `/d/${district}` },
      ]} />
      <CollectionPageJsonLd
        name={`Restaurants in ${districtName}`}
        description={`${filtered.length} restaurants in ${districtName} ranked by Trust Score from Google review analysis.`}
        url={`/d/${district}`}
        items={filtered}
      />
    </div>
  );
}
