import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { type Locale, catLabel, CATEGORIES, hreflangMap } from "@/lib/i18n";
import { compareT } from "@/lib/compare-i18n";
import { getCheckupCombos, getPackagesByCategory, DATA_GENERATED_AT, type PackageRow } from "@/lib/db";
import { ShareButtons } from "@/app/components/ShareButtons";
import { FilteredPackageGrid } from "@/app/components/FilteredPackageGrid";
import { RecentlyViewedBar } from "@/app/components/RecentlyViewed";

// Shared renderer for /compare (bare = executive view) and /compare/[category].
// Compare pages used to be a single ?category= query route, which forced
// per-request SSR (searchParams opt out of static rendering) — every crawler
// hit ran DB queries and a full render. Path-based categories are SSG'd once
// a day instead. Old query URLs 308-redirect via next.config.

const BASE = "https://www.bangkoktopclinic.com";

export function categoryHref(locale: string, cat: string): string {
  // Executive is the default view served at the bare URL (which all nav /
  // homepage links target); /compare/executive canonicalizes to it.
  return cat === "executive" ? `/${locale}/compare` : `/${locale}/compare/${cat}`;
}

// Bare /compare is the package list, not the "executive" category it happens to
// default to, so it gets a list title. Thai labels such as หัวใจ / พื้นฐาน /
// มาตรฐาน mean nothing alone, so they are completed to "ตรวจสุขภาพ…".
function compareTitle(loc: Locale, label: string, isList: boolean): string {
  if (loc === "th") {
    if (isList) return "เปรียบเทียบแพ็กเกจตรวจสุขภาพในไทย ราคาจริง 2026";
    const vague = ["ครบวงจร", "เอ็กเซกคิวทีฟ", "หัวใจ", "พื้นฐาน", "มาตรฐาน", "ตามอายุ", "ผู้สูงอายุ"];
    const name = vague.includes(label) ? `ตรวจสุขภาพ${label}` : label.startsWith("ตรวจ") ? label : `ตรวจ${label}`;
    return `${name} ในไทย — เปรียบเทียบราคา 2026`;
  }
  if (isList) return "Compare Health Check-Up Packages in Thailand — Prices 2026";
  return `${label} Health Check-Up Thailand — Compare Prices 2026`;
}

export function buildCompareMetadata(locale: string, category: string | null): Metadata {
  const cat = category ?? "executive";
  const loc = locale as Locale;
  const label = catLabel(loc, cat);
  const canonicalPath = `${BASE}${categoryHref(locale, cat)}`;
  // categoryHref already includes the locale prefix, so strip it back off and
  // let hreflangMap re-apply it — that keeps x-default in one place.
  const languages = hreflangMap((l) => categoryHref(l, cat).replace(`/${l}`, ""));
  return {
    title: compareTitle(loc, label, category === null),
    description: `Compare ${label.toLowerCase()} health check-up packages across Bangkok, Phuket, Chiang Mai hospitals. Real scraped prices, JCI status, MRI/CT/cancer marker inclusion filters. Updated weekly.`,
    alternates: { canonical: canonicalPath, languages },
    openGraph: {
      title: `${label} Health Check-Up Thailand — Compare Prices`,
      description: `Find the best ${label.toLowerCase()} health check-up in Thailand. Real prices, no ads, filter by MRI/cancer screening.`,
      url: canonicalPath,
    },
  };
}

function buildAeoSummary(loc: Locale, cat: string, rows: PackageRow[]): string {
  if (!rows.length) return "";
  const prices = rows.map((r) => parseFloat(r.price ?? "0")).filter(Boolean);
  if (!prices.length) return "";
  const cc = compareT(loc);
  const min = Math.min(...prices).toLocaleString();
  const max = Math.max(...prices).toLocaleString();
  const withMri = rows.filter((r) => r.has_mri === 1).length;
  const withCancer = rows.filter((r) => r.has_cancer_marker === 1).length;
  const withInterp = rows.filter((r) => r.has_interpreter === 1).length;
  const jciCount = [...new Set(rows.filter((r) => r.jci === 1).map((r) => r.hospital_slug))].length;
  const parts = [cc.aeoRange(catLabel(loc, cat), min, max, rows.length)];
  if (jciCount > 0) parts.push(cc.aeoJci(jciCount));
  if (withMri > 0) parts.push(cc.aeoMri(withMri));
  if (withCancer > 0) parts.push(cc.aeoCancer(withCancer));
  if (withInterp > 0) parts.push(cc.aeoInterp(withInterp));
  return parts.join(" ");
}

// Only the executive set lives in lib/compare-i18n.ts (translated); the other
// category FAQ sets below stay English pending a follow-up translation pass.
const CATEGORY_FAQS: Record<string, { q: string; a: string }[]> = {
  comprehensive: [
    { q: "What is included in a comprehensive health check-up in Bangkok?", a: "A comprehensive health check-up in Bangkok typically includes a full blood panel, chest X-ray, abdominal ultrasound, ECG, thyroid function, urine and stool analysis, and a physician consultation. Premium packages add CT, MRI, and cancer markers." },
    { q: "How long does a comprehensive check-up take in Bangkok?", a: "Most comprehensive check-ups take 3–5 hours at the hospital. Results are typically available within 1–3 business days, though same-day results are offered at some hospitals." },
    { q: "How much is a comprehensive check-up in Bangkok?", a: "Comprehensive health check-up packages range from ฿5,000 for a basic panel to ฿80,000+ for a full-body scan with cancer screening. Most mid-range comprehensive packages fall between ฿15,000–฿35,000." },
  ],
  cancer: [
    { q: "Which Bangkok hospitals offer cancer marker screening?", a: "Most JCI-accredited hospitals offer tumour marker packages (AFP, CEA, CA-125, PSA). Bumrungrad, Bangkok Hospital, BNH, and Vejthani are among the most comprehensive. Prices range from ฿3,000 for a basic panel to ฿25,000+ for CT-enhanced cancer screening." },
    { q: "What cancer tests are included in a Bangkok cancer screening package?", a: "Standard cancer screening includes AFP (liver), CEA (colon), CA-125 (ovarian), CA 19-9 (pancreas), and PSA (prostate for men). Premium packages add mammogram, Pap smear, and low-dose CT for lung cancer detection." },
  ],
  cardiac: [
    { q: "What does a cardiac health check-up in Bangkok include?", a: "A cardiac health check-up typically includes resting ECG, echocardiogram, lipid panel, blood pressure monitoring, and a cardiology consultation. Advanced packages add exercise stress test (EST) or coronary CT angiography." },
    { q: "How much does a cardiac check-up cost in Bangkok?", a: "Basic cardiac screening starts from around ฿5,000. Comprehensive cardiac packages including echocardiogram and stress test range from ฿15,000–฿40,000 at JCI hospitals." },
  ],
  women: [
    { q: "What is included in a women's health check-up in Bangkok?", a: "Women's health packages typically include Pap smear, mammogram, breast ultrasound, pelvic ultrasound, bone density test (for 40+), complete blood count, hormonal panel, and thyroid function. Some add HPV testing and CA-125 cancer marker." },
    { q: "How much is a women's health check-up in Bangkok?", a: "Women's health check-up packages range from ฿5,000 for basic gynaecological screen to ฿30,000+ for comprehensive package including mammogram, bone density, and hormonal panel." },
  ],
  men: [
    { q: "What is included in a men's health check-up in Bangkok?", a: "Men's health packages typically include PSA (prostate cancer marker), testosterone levels, complete blood count, lipid panel, liver and kidney function, abdominal ultrasound, and a physician consultation. Advanced packages add cardiac stress test and cancer screening." },
    { q: "How much is a men's health check-up in Bangkok?", a: "Men's health check-up packages range from ฿4,000 for a basic panel to ฿25,000+ for a comprehensive package including PSA and cardiac screening." },
  ],
  basic: [
    { q: "What is a basic health check-up in Bangkok?", a: "A basic health check-up includes essential tests: complete blood count (CBC), fasting blood sugar, lipid panel, liver enzymes, kidney function, urine analysis, blood pressure, and BMI. Ideal for young, healthy adults as an annual baseline." },
    { q: "How much is a basic health check-up in Bangkok?", a: "Basic health check-up packages in Bangkok typically cost ฿1,500–฿5,000. Most hospitals offer annual basic packages at this price point." },
  ],
  // The "age" set is deliberately empty. Its two answers priced four age
  // brackets and named the hospitals with "the most detailed age-stratified
  // packages"; this dataset has no age dimension and no such ranking, so both
  // were invented. CATEGORIES no longer contains "age" either.
  age: [],
  senior: [
    { q: "What is a senior health check-up package in Bangkok?", a: "Senior packages are designed for adults 60+ and include age-appropriate tests: bone density scan (DEXA), cognitive function assessment, prostate health (PSA for men), colorectal cancer markers, cardiac risk assessment, thyroid, and a geriatric physician consultation. Prices range from ฿3,500 for a basic senior screen to ฿40,000 for an executive senior package." },
    { q: "Which Bangkok hospital is best for senior health check-ups?", a: "Bumrungrad International has a dedicated Geriatric & Senior Health Centre. Samitivej Sukhumvit has the most comprehensive senior packages for women. Bangkok Hospital (BDMS) has the widest senior programme range across all cities." },
  ],
  diabetes: [
    { q: "What diabetes tests can I get at Bangkok hospitals?", a: "Bangkok private hospitals offer fasting blood glucose (฿100–฿300), HbA1c (฿300–฿600), fasting insulin, 2-hour OGTT (oral glucose tolerance test), C-peptide, and microalbumin for kidney monitoring. A full diabetic metabolic panel costs ฿1,500–฿9,000 depending on what's included." },
    { q: "Do I need to fast for a diabetes blood test in Bangkok?", a: "Yes, fasting for 8–12 hours is required for fasting glucose and most HbA1c tests. Book a morning appointment, drink only water, and bring your current medications list. Most Bangkok private hospitals offer walk-in blood tests with same-day results." },
  ],
};

const CAT_ICONS: Record<string, string> = {
  executive: "💼", comprehensive: "🔬", cancer: "🎗️",
  cardiac: "❤️", women: "♀️", men: "♂️", basic: "📋", age: "🗓️",
};

export async function CompareView({ locale, activeCat }: { locale: string; activeCat: string }) {
  const loc = locale as Locale;
  const cc = compareT(loc);

  // Unguarded on purpose. The old `dbError` banner was rendered inside a 200,
  // so Next cached "we can't reach the database" as the canonical body of the
  // site's highest-priority commercial pages for a full revalidate window.
  // Throwing yields a 500 instead: never cached, and crawlers come back.
  // See hospital/[slug]/page.tsx for the full reasoning.
  const rows: PackageRow[] = await getPackagesByCategory(activeCat, "price");
  const liveCategories = new Set(
    (await getCheckupCombos().catch(() => [])).map((c) => c.category),
  );

  const aeoSummary = buildAeoSummary(loc, activeCat, rows);
  // Price answers come from the rows on the page, not from prose.
  //
  // The hardcoded sets below each carried a range someone typed. Against this
  // site's own data most were wrong: "basic ... typically cost ฿1,500-฿5,000"
  // when the 236 priced basic packages run from ฿300 with a median of ฿1,331,
  // so the claimed floor sat above the typical price. The "age" set invented
  // four price bands for an age dimension this dataset does not have at all.
  // Any FAQ whose question asks how much something costs is now answered from
  // the packages being compared, and the age-band answer is gone.
  const priced = rows
    .map((r) => parseFloat(r.price ?? "0"))
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const money = (n: number) => `฿${Math.round(n).toLocaleString()}`;
  const priceAnswer = priced.length >= 8
    ? `Across the ${priced.length} ${catLabel(loc, activeCat).toLowerCase()} packages on this page, the middle price is ${money(priced[Math.floor(priced.length / 2)])}. Eight in ten fall between ${money(priced[Math.floor(priced.length * 0.1)])} and ${money(priced[Math.floor(priced.length * 0.9)])}, and the cheapest published is ${money(priced[0])}. Every figure is read from the hospital's own listing and linked under the price.`
    : null;
  const baseFaqs = activeCat === "executive" ? cc.executiveFaqs : (CATEGORY_FAQS[activeCat] ?? []);
  const faqs = baseFaqs.flatMap((f) => {
    const asksPrice = /how much|cost|price/i.test(f.q);
    if (!asksPrice) return [f];
    return priceAnswer ? [{ q: f.q, a: priceAnswer }] : [];
  });
  const shareUrl = `${BASE}${categoryHref(locale, activeCat)}`;
  const shareTitle = `${catLabel(loc, activeCat)} Health Check-Up Bangkok — Compare Prices`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 leading-tight">
            Bangkok Health Check-Up
          </h1>
          <p className="text-slate-500 mt-1 text-sm flex items-center gap-1.5">
            <span>{CAT_ICONS[activeCat]}</span>
            <span className="font-semibold text-slate-700">{catLabel(loc, activeCat)}</span>
            <span>·</span>
            <span>{rows.length} packages</span>
            <span>·</span>
            <span className="text-emerald-600 font-medium">{cc.noSponsoredListings}</span>
          </p>
        </div>
        <div className="shrink-0">
          <ShareButtons title={shareTitle} url={shareUrl} />
        </div>
      </div>

      {/* Category tabs — only the ones with packages. CATEGORIES still holds
          eight importer staging names with zero rows, and linking them from
          every compare page pointed a crawler at eight empty tables. */}
      <div className="flex flex-wrap gap-2 mb-5">
        {CATEGORIES.filter((cat) => liveCategories.has(cat)).map((cat) => (
          <Link key={cat} href={categoryHref(locale, cat)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              cat === activeCat
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:border-blue-400 hover:text-blue-600"
            }`}>
            <span>{CAT_ICONS[cat]}</span>
            {catLabel(loc, cat)}
          </Link>
        ))}
      </div>

      {/* AEO answer box */}
      {aeoSummary && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl px-5 py-4 text-sm text-slate-700 mb-5 flex items-start gap-3">
          <span className="text-xl shrink-0">💡</span>
          <p><span className="font-semibold text-blue-800">{cc.quickAnswerLabel}</span>{aeoSummary}</p>
        </div>
      )}

      <RecentlyViewedBar locale={locale} />
      {/* Filtered card grid with search (sorting lives in the grid, client-side) */}
      {rows.length === 0 ? (
        <p className="text-slate-400 text-center py-16">{cc.noPackagesFound}</p>
      ) : (
        <Suspense fallback={<div className="h-20" />}>
          <FilteredPackageGrid rows={rows} loc={loc} serverCategory={activeCat} asOf={DATA_GENERATED_AT} />
        </Suspense>
      )}

      {/* Legend */}
      <p className="text-xs text-slate-400 mb-8">
        <span className="bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded me-1">JCI</span>
        JCI = Joint Commission International accreditation &nbsp;·&nbsp;
        <span className="text-emerald-600 font-bold">✓</span> Included &nbsp;·&nbsp;
        <span className="text-slate-300">✗</span> Not included &nbsp;·&nbsp;
        Prices in Thai Baht (฿). Updated weekly.
      </p>

      {/* AEO block for crawlers */}
      {rows.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-100 p-5 md:p-6 mb-8">
          <h2 className="text-base font-bold text-slate-800 mb-2">
            {catLabel(loc, activeCat)} Health Check-Up in Bangkok
          </h2>
          <p className="text-slate-600 text-sm">{aeoSummary}</p>
          <p className="text-slate-400 text-xs mt-3">
            Data scraped from hospital websites. No paid placement. Updated weekly.
          </p>
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="mb-10">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <details key={i} className="bg-white border border-slate-200 rounded-2xl px-5 py-4 group open:shadow-sm">
                <summary className="font-semibold text-slate-800 cursor-pointer list-none flex justify-between items-center gap-3">
                  <span>{faq.q}</span>
                  <span className="text-slate-400 group-open:rotate-180 transition-transform text-xs shrink-0">▼</span>
                </summary>
                <p className="mt-3 text-slate-600 text-sm leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Hospital browse */}
      {rows.length > 0 && (
        <section className="border-t border-slate-100 pt-6">
          <h2 className="text-sm font-semibold text-slate-600 mb-3">Browse by hospital</h2>
          <div className="flex flex-wrap gap-2">
            {[...new Set(rows.map((r) => r.hospital_slug))].map((slug) => {
              const name = rows.find((r) => r.hospital_slug === slug)?.hospital_name ?? slug;
              return (
                <Link key={slug} href={`/${loc}/hospital/${slug}`}
                  className="text-sm text-blue-600 hover:underline bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-full transition-colors">
                  {name}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Related guides */}
      <section className="border-t border-slate-100 pt-6 mt-6">
        <h2 className="text-sm font-semibold text-slate-600 mb-3">Related guides</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { href: `/${locale}/guide/what-is-included-checkup`, label: "What's in each package tier" },
            { href: `/${locale}/guide/how-to-prepare-health-checkup-thailand`, label: "How to prepare" },
            { href: `/${locale}/guide/understanding-health-checkup-results`, label: "Understanding your results" },
            { href: `/${locale}/guide/jci-hospitals-bangkok`, label: "JCI hospitals guide" },
            { href: `/${locale}/guide/private-vs-government-hospital-thailand`, label: "Private vs government" },
          ].map((g) => (
            <Link key={g.href} href={g.href}
              className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-slate-600 hover:border-blue-300 hover:text-blue-600 transition-colors">
              {g.label} →
            </Link>
          ))}
        </div>
      </section>

      {/* BreadcrumbList */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "BangkokCheckup", item: `${BASE}/${locale}` },
          { "@type": "ListItem", position: 2, name: "Compare", item: `${BASE}/${locale}/compare` },
          { "@type": "ListItem", position: 3, name: catLabel("en", activeCat), item: `${BASE}${categoryHref(locale, activeCat)}` },
        ],
      }) }} />

      {/* Schema: ItemList — priced rows only, capped.
          `price: r.price ?? "0"` used to publish "free" for every
          price-on-request package, contradicting the visible page. And mapping
          every row inlined a JSON blob of several hundred entries into the
          HTML for no ranking benefit; Google reads the head of a list. */}
      {(() => {
        const priced = rows.filter((r) => r.price).slice(0, 25);
        if (!priced.length) return null;
        return (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "ItemList",
            name: `${catLabel("en", activeCat)} Health Check-Up Bangkok`,
            numberOfItems: priced.length,
            itemListElement: priced.map((r, i) => ({
              "@type": "ListItem", position: i + 1,
              item: {
                "@type": "Product", name: r.package_name,
                offers: { "@type": "Offer", price: r.price, priceCurrency: "THB",
                  availability: "https://schema.org/InStock",
                  seller: { "@type": "MedicalOrganization", name: r.hospital_name } },
              },
            })),
          }) }} />
        );
      })()}

      {faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org", "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question", name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        }) }} />
      )}
    </div>
  );
}
