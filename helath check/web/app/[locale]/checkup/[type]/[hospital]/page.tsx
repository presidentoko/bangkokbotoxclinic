import type { Metadata } from "next";
import { productExtras, offerExtras } from "@/lib/offerSchema";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { RENAMED_HOSPITALS } from "@/lib/hospital-redirects";
import { type Locale, catLabel, CATEGORIES, localeAlternates } from "@/lib/i18n";
import {
  getPackage,
  getAllHospitalSlugs,
  getCheckupCombos,
  getPackagesByCategory,
  type PackageRow,
} from "@/lib/db";

// Static — see the note in app/[locale]/page.tsx.
export const revalidate = false;

export async function generateStaticParams() {
  // Every (category, hospital) pair that has a package behind it — nothing
  // else. The previous version took a cartesian product of six hard-coded
  // category names and the first 30 hospital slugs, which pre-rendered 180
  // pages per locale of which most had no matching row and so were *built* as
  // 404s. Two of those category names ("comprehensive", "cardiac") do not even
  // survive fix_all_data.py's redistribution, so every one of their combos was
  // a guaranteed miss. Search Console reported 1,306 such URLs.
  try {
    return (await getCheckupCombos()).map((c) => ({
      type: c.category,
      hospital: c.hospital_slug,
    }));
  } catch {
    return [];
  }
}

const BASE = "https://www.bangkoktopclinic.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; type: string; hospital: string }>;
}): Promise<Metadata> {
  const { locale, type, hospital } = await params;
  const label = catLabel(locale as Locale, type);
  // Title-casing the slug produced "Hdm 120 Wellness Villa" and, before the
  // 2026-08 re-slug, strings of percent escapes. The row is a local JSON read,
  // so there is no reason not to use the hospital's real name.
  const pkg = await getPackage(type, hospital).catch(() => null);
  const hospitalName =
    pkg?.hospital_name ??
    hospital.replace(/^hdm-/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const price = pkg?.price ? `฿${parseFloat(pkg.price).toLocaleString()}` : null;
  return {
    // Hospital names run long ("Bangkok Hospital Nakhon Si Thammarat"), so the
    // trailing qualifier is kept short and the searchable words come first —
    // Google renders roughly 60 characters and cuts the rest. The price goes
    // in the title because that is the query: people search "bumrungrad
    // check-up price", and a number in the SERP is the only differentiator
    // between 360 otherwise identically-shaped pages.
    title: price
      ? `${hospitalName} ${label} Check-Up — ${price}`
      : `${label} Check-Up at ${hospitalName} — Price 2026`,
    description: pkg
      ? `${pkg.package_name} at ${hospitalName}, ${pkg.city ?? "Thailand"}.${price ? ` ${price}.` : ""} What is included, results timeline, and how to book — no booking fee, no mark-up.`
      : `${label} check-up package at ${hospitalName}, Thailand. Real price, inclusions (blood, ultrasound, MRI, cancer markers), results timeline, and booking info.`,
    alternates: localeAlternates(locale, `/checkup/${type}/${hospital}`),
    // Out of the index, kept on the site.
    //
    // Measured on the 2026-09-30 build: across 40 sampled pages, the median
    // share of this template's text that appears nowhere else on the site is
    // 14.9% — the other 85% is boilerplate. Word counts across all 395 run
    // from 351 to 395. They are that uniform because no hospital publishes two
    // packages in one category, so each page is a single price row, and the
    // data cannot make them differ: 1,001 priced packages carry only 58
    // distinct inclusion combinations and one of those covers 372 of them.
    //
    // Three hundred and ninety-five near-identical pages is 30% of everything
    // this site submits, and all 1,667 URLs in "Discovered - currently not
    // indexed" have never been crawled once. The intent they serve is already
    // answered better elsewhere: /compare/<category> carries 1,467-2,517 words
    // comparing every hospital in that category, and the hospital page lists
    // all of that hospital's packages at 490 words with 46% unique text. Both
    // already rank.
    //
    // The cost is the 62 clicks these took in the three months to 2026-09-30.
    // `follow` is deliberate: the pages keep passing link equity to the
    // hospital and category pages that now answer for them.
    robots: { index: false, follow: true },
  };
}

function Flag({ val }: { val: number | null }) {
  if (val === 1) return <span className="text-emerald-600 font-bold">✓ Included</span>;
  if (val === 0) return <span className="text-slate-400">✗ Not included</span>;
  return <span className="text-amber-500">? Not specified</span>;
}

export default async function PackageDetailPage({
  params,
}: {
  params: Promise<{ locale: string; type: string; hospital: string }>;
}) {
  const { locale, type, hospital } = await params;
  const loc = locale as Locale;

  const [pkgResult, similarResult] = await Promise.allSettled([
    getPackage(type, hospital),
    getPackagesByCategory(type, "price"),
  ]);

  // A DB outage must NOT surface as a 404. Next caches the notFound() result
  // for the whole `revalidate` window (a day here) and Google reads 404 as
  // "delete this page" — so one bad afternoon on the DB permanently deindexes
  // real pages. Rethrow infra failures instead: a 500 tells crawlers to retry
  // and is never cached. notFound() is reserved for a query that actually came
  // back empty, which is the only real "this package doesn't exist" signal.
  if (pkgResult.status === "rejected") throw pkgResult.reason;
  const pkg = pkgResult.value;
  // No package for this pair. Google knows ~1,300 of these URLs from the
  // cartesian-product sitemap this site used to publish, and answering all of
  // them with 404 throws away the crawl signal and drops anyone arriving from
  // a stale SERP on the floor. If the hospital is real, its own page is the
  // nearest true answer; failing that, the category listing is. Only a URL
  // where neither half exists is genuinely not found.
  if (!pkg) {
    const slugs = await getAllHospitalSlugs().catch(() => [] as string[]);
    // Follow a renamed hospital before giving up on it. The 2026-08 rebuild
    // renamed 104 slugs, and this route only knew the current ones, so
    // /ar/checkup/executive/chulalongkorn-hospital — the second-best-earning
    // URL in the 2026-10-25 export, 5 clicks from 221 impressions — answered
    // with the generic executive listing instead of King Chulalongkorn
    // Memorial's own executive package.
    const renamed = RENAMED_HOSPITALS[hospital];
    if (renamed && renamed !== hospital) {
      const moved = await getPackage(type, renamed).catch(() => null);
      if (moved) permanentRedirect(`/${locale}/checkup/${type}/${renamed}`);
      if (slugs.includes(renamed)) permanentRedirect(`/${locale}/hospital/${renamed}`);
    }
    if (slugs.includes(hospital)) permanentRedirect(`/${locale}/hospital/${hospital}`);
    if ((CATEGORIES as readonly string[]).includes(type)) {
      permanentRedirect(`/${locale}/checkup/${type}`);
    }
    notFound();
  }

  // The "similar packages" rail is decorative — degrade it to empty rather
  // than take down a page that already has its primary content.
  const similar: PackageRow[] =
    similarResult.status === "fulfilled" ? similarResult.value : [];

  const price = pkg.price ? `฿${parseFloat(pkg.price).toLocaleString()}` : "Price on request";
  const bookUrl = pkg.source_url || pkg.checkup_url || "#";
  const label = catLabel(loc, type);
  // A price comparison, not a three-item rail.
  //
  // Every one of the 396 of these pages carries exactly one package — no
  // hospital publishes two in the same category — so on its own each is a
  // single price row. They were submitted anyway: 302 appeared in search over
  // the three months to 2026-09-30, drew 8,515 impressions and 62 clicks, and
  // 259 of them earned nothing at all. The page's reason to exist is the
  // comparison, so show the whole ranked category and mark where this hospital
  // falls in it.
  const ranked = similar
    .filter((r) => r.price != null && parseFloat(r.price) > 0)
    .sort((a, b) => parseFloat(a.price!) - parseFloat(b.price!));
  const otherPkgs = ranked.filter((r) => r.hospital_slug !== hospital).slice(0, 12);
  const myRank = ranked.findIndex((r) => r.hospital_slug === hospital);
  // "in Bangkok" was hardcoded on all 396, including every Chiang Mai, Phuket
  // and Pattaya hospital.
  const scope = pkg.city || "Thailand";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Breadcrumb */}
      <nav className="text-sm text-slate-400 mb-6 flex items-center gap-2 flex-wrap">
        <Link href={`/${locale}`} className="hover:text-blue-600">Home</Link>
        <span>›</span>
        <Link href={`/${locale}/checkup/${type}`} className="hover:text-blue-600">{label}</Link>
        <span>›</span>
        <span className="text-slate-600">{pkg.hospital_name}</span>
      </nav>

      {/* Package header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 mb-8">
        <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{pkg.package_name}</h1>
            <Link href={`/${locale}/hospital/${pkg.hospital_slug}`} className="text-blue-600 hover:underline font-medium">
              {pkg.hospital_name}
            </Link>
            {pkg.jci === 1 && (
              <span className="ms-2 bg-blue-100 text-blue-800 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">JCI</span>
            )}
            {pkg.area && <p className="text-sm text-slate-500 mt-1">📍 {pkg.area}</p>}
          </div>
          <div className="text-end">
            <p className="text-2xl font-bold text-blue-700">{price}</p>
            <p className="text-sm text-slate-400">{pkg.currency || "THB"}</p>
          </div>
        </div>

        {/* AEO sentence */}
        <p className="bg-blue-50 rounded-lg px-4 py-3 text-sm text-slate-700 mb-5">
          The {label.toLowerCase()} health check-up at {pkg.hospital_name} is priced at approximately {price}
          {pkg.has_mri === 1 ? ", and includes MRI scanning" : ""}
          {pkg.has_cancer_marker === 1 ? " and cancer marker tests" : ""}.
          {pkg.results_days ? ` Results are typically available within ${pkg.results_days} day${pkg.results_days > 1 ? "s" : ""}.` : ""}
        </p>

        {/* Inclusion list */}
        <h2 className="font-semibold text-slate-700 mb-3">What&apos;s included</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          <div><Flag val={pkg.has_blood} /> &nbsp;Blood tests</div>
          <div><Flag val={pkg.has_xray} /> &nbsp;X-Ray</div>
          <div><Flag val={pkg.has_ultrasound} /> &nbsp;Ultrasound</div>
          <div><Flag val={pkg.has_ecg} /> &nbsp;ECG / Electrocardiogram</div>
          <div><Flag val={pkg.has_ct} /> &nbsp;CT Scan</div>
          <div><Flag val={pkg.has_mri} /> &nbsp;MRI</div>
          <div><Flag val={pkg.has_treadmill} /> &nbsp;Treadmill / Stress test</div>
          <div><Flag val={pkg.has_cancer_marker} /> &nbsp;Cancer markers</div>
          <div><Flag val={pkg.has_doctor_consult} /> &nbsp;Doctor consultation</div>
          <div><Flag val={pkg.has_interpreter} /> &nbsp;Interpreter service</div>
        </div>

        {pkg.results_days != null && (
          <p className="mt-4 text-sm text-slate-600">📅 Results available in <strong>{pkg.results_days}</strong> day{pkg.results_days > 1 ? "s" : ""}</p>
        )}

        <div className="mt-6">
          <a
            href={`/api/track?pkg=${pkg.package_id}&url=${encodeURIComponent(bookUrl)}`}
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="inline-block bg-blue-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors"
          >
            Book this package →
          </a>
        </div>
      </div>

      {/* Compare CTA */}
      <div className="mb-8">
        <Link
          href={`/${locale}/compare/${type}`}
          className="text-blue-600 hover:underline text-sm"
        >
          ← Compare all {label.toLowerCase()} packages in Thailand
        </Link>
      </div>

      {/* Similar packages */}
      {otherPkgs.length > 0 && (
        <section>
          <h2 className="text-base font-bold text-slate-800 mb-1">
            {label} packages compared — {ranked.length} hospitals
          </h2>
          <p className="text-sm text-slate-500 mb-3">
            Cheapest first.
            {myRank >= 0 && ranked.length > 1
              ? ` ${pkg.hospital_name} is #${myRank + 1} of ${ranked.length} on price.`
              : ""}
          </p>
          <div className="space-y-3">
            {otherPkgs.map((r) => (
              <div key={r.package_id} className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <Link href={`/${locale}/checkup/${type}/${r.hospital_slug}`} className="font-medium text-slate-800 hover:text-blue-700">
                    {r.hospital_name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {r.package_name}
                    {r.city && r.city !== scope ? ` · ${r.city}` : ""}
                  </p>
                </div>
                <p className="font-bold text-slate-900 whitespace-nowrap">
                  {r.price ? `฿${parseFloat(r.price).toLocaleString()}` : "—"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${BASE}/${locale}` },
          { "@type": "ListItem", position: 2, name: label, item: `${BASE}/${locale}/checkup/${type}` },
          { "@type": "ListItem", position: 3, name: pkg.hospital_name, item: `${BASE}/${locale}/checkup/${type}/${hospital}` },
        ],
      }) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: pkg.package_name,
            ...productExtras(locale, pkg.hospital_name),
            description: `${label} health check-up at ${pkg.hospital_name}, Thailand. Price: ${pkg.price ? `฿${parseFloat(pkg.price).toLocaleString()}` : "on request"}`,
            // Only claim an Offer when there is a real price. The old `?? "0"`
            // published "this package is free" as structured data for every
            // price-on-request row — a factual mismatch with the visible page,
            // which is exactly what triggers a structured-data manual action.
            ...(pkg.price
              ? {
                  offers: {
                    "@type": "Offer",
                    price: pkg.price,
                    priceCurrency: pkg.currency || "THB",
                    availability: "https://schema.org/InStock",
                    ...offerExtras(),
                    url: `${BASE}/${locale}/checkup/${type}/${hospital}`,
                    seller: {
                      "@type": "MedicalOrganization",
                      name: pkg.hospital_name,
                      ...(pkg.jci === 1 ? { medicalSpecialty: "International Patient Center" } : {}),
                    },
                  },
                }
              : {}),
          }),
        }}
      />
    </div>
  );
}
