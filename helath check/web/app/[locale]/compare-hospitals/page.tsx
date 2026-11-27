import type { Metadata } from "next";
import Link from "next/link";
import { localeAlternates } from "@/lib/i18n";
import { getHospitals } from "@/lib/db";
import CompareHospitals from "./CompareHospitals";

// Static — see the note in app/[locale]/page.tsx. The ?a=&b= pairing is
// rendered in the browser by CompareHospitals (the site is static files on
// Cloudflare since 2026-11-27, so the server never sees the query string).
export const revalidate = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // Pairings share this HTML, so they inherit the picker's canonical — which
  // is what the old noindex+canonical on each pairing was pointing at anyway.
  return {
    title: "Compare Hospitals — BangkokCheckup",
    description: "Side-by-side health check-up package prices and inclusions for any two hospitals in Thailand.",
    alternates: localeAlternates(locale, `/compare-hospitals`),
  };
}

// Slugs as they exist in the catalogue. The old list used names like
// "bumrungrad-international-hospital" that were never slugs, so every
// "popular comparison" landed on "Hospital not found".
const POPULAR_PAIRS = [
  { a: "bumrungrad", b: "samitivej-sukhumvit", label: "Bumrungrad vs Samitivej" },
  { a: "bumrungrad", b: "bangkok-hospital", label: "Bumrungrad vs Bangkok Hospital" },
  { a: "samitivej-sukhumvit", b: "vejthani", label: "Samitivej vs Vejthani" },
  { a: "bangkok-hospital", b: "phyathai-2", label: "Bangkok Hospital vs Phyathai 2" },
  { a: "bnh", b: "bumrungrad", label: "BNH vs Bumrungrad" },
  { a: "praram9", b: "samitivej-sukhumvit", label: "Praram 9 vs Samitivej" },
];

export default async function CompareHospitalsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const hospitals = await getHospitals();
  const known = new Set(hospitals.map((h) => h.slug));
  const pairs = POPULAR_PAIRS.filter((p) => known.has(p.a) && known.has(p.b));
  const options = hospitals
    .filter((h) => h.package_count > 0)
    .map((h) => ({ slug: h.slug, name: h.name, city: h.city }))
    .sort((x, y) => x.name.localeCompare(y.name));

  return (
    <CompareHospitals locale={locale} options={options}>
      <nav className="text-sm text-slate-400 mb-6 flex items-center gap-2">
        <Link href={`/${locale}`} className="hover:text-blue-600">Home</Link>
        <span>›</span>
        <span className="text-slate-600">Compare Hospitals</span>
      </nav>
      <h1 className="text-2xl font-bold text-slate-800 mb-2">Compare Bangkok Hospital Packages</h1>
      <p className="text-slate-500 mb-8 text-sm">Side-by-side price and inclusion comparison for any two hospitals in Thailand.</p>
      <div className="mb-8">
        <h2 className="text-sm font-semibold text-slate-600 mb-3 uppercase tracking-wide">Popular comparisons</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pairs.map((pair) => (
            <a key={pair.a + pair.b} href={`/${locale}/compare-hospitals?a=${pair.a}&b=${pair.b}`}
              className="bg-white border border-slate-200 rounded-xl px-4 py-3 hover:border-blue-300 hover:shadow-sm transition-all text-sm font-semibold text-slate-700 hover:text-blue-700">
              {pair.label} →
            </a>
          ))}
        </div>
      </div>
    </CompareHospitals>
  );
}
