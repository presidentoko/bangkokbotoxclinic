import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { allProducts, productSlug, generatedAt } from "@/lib/data";
import { localeOgImage } from "@/lib/i18n";
import { baht } from "@/lib/format";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd, itemListLd } from "@/lib/schema";
import type { Product } from "@/lib/types";

const BASE = "https://bangkokfillers.com";
const URL_ = `${BASE}/en/guide/thai-skincare-must-buy`;
export const revalidate = false;
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: "en" }];
}

// Thai-owned brands, listed by hand: the catalogue has no country field.
const THAI_BRANDS = new Set([
  "Srichand", "Smooth E", "Plantnery", "Rojukiss", "SASI", "Beauty Buffet", "Cathy Doll",
  "Baby Bright", "HER HYNESS", "Jula's Herb", "PROVAMED", "Yanhee", "INGU Skin",
]);

/** The most-reviewed skincare item of each brand, so one brand cannot fill the list. */
function picks(): Product[] {
  const best = new Map<string, Product>();
  for (const p of allProducts()) {
    if (!THAI_BRANDS.has(p.brand) || p.form === "oral" || p.makeup_category) continue;
    if (p.konvy_review_count < 30) continue;
    const cur = best.get(p.brand);
    if (!cur || p.konvy_review_count > cur.konvy_review_count) best.set(p.brand, p);
  }
  return [...best.values()].sort((a, b) => b.konvy_review_count - a.konvy_review_count);
}

const TITLE = "Thailand Skincare Must-Buys: Thai Brands by Review Count";
const DESC = "What to buy from Thai skincare brands: the most-reviewed product of each brand on a Thai beauty retailer, with listed price in baht. No paid placement.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESC,
    alternates: { canonical: URL_ },
    openGraph: { title: TITLE, description: DESC, url: URL_, images: [localeOgImage("en")] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [localeOgImage("en").url] },
  };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  const items = picks();
  const date = new Date(generatedAt()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const faq = [
    {
      q: "Which Thai skincare product has the most reviews?",
      a: `In our catalogue (data ${date}) it is ${items[0].name} by ${items[0].brand}, with ${items[0].konvy_review_count.toLocaleString("en-US")} buyer reviews on Konvy, listed at ${baht(items[0].price_thb)}.`,
    },
    {
      q: "How was this list chosen?",
      a: "One product per Thai brand: the one with the most Konvy buyer reviews, with at least 30. A high review count shows that many people bought and rated it, not that it will suit your skin. The brand list is selected by us and is not every Thai brand.",
    },
    {
      q: "Are the prices the same in shops?",
      a: `Not necessarily. Prices are the online listing on ${date}; shop and promotion prices differ.`,
    },
  ];

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222]">Thailand skincare must-buys</h1>
        <p className="text-base text-neutral-600 max-w-prose">
          {items.length} Thai brands, one product each: the one buyers reviewed most on Konvy, a Thai beauty retailer. Prices as listed on {date}. Patch-test anything new before using it on your face.
        </p>
      </header>

      <ol className="rounded-2xl border border-[#efe1db] bg-white divide-y divide-[#f5ecec]">
        {items.map((p, i) => (
          <li key={p.product_id}>
            <Link href={`/en/product/${productSlug(p)}`} className="flex gap-3 px-4 py-3 hover:bg-rose-50/30">
              <span className="w-6 text-sm font-bold text-[#c9a86a]">{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-rose-500">{p.brand}</span>
                <span className="block text-sm font-semibold text-[#2b2222]">{p.name}</span>
                <span className="block text-xs text-neutral-500">
                  {baht(p.price_thb)} · {p.konvy_review_count.toLocaleString("en-US")} reviews · rated {p.konvy_rating}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <section className="space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-[#2b2222]">Questions</h2>
        {faq.map(({ q, a }) => (
          <div key={q} className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#2b2222]">{q}</h3>
            <p className="text-sm text-neutral-600">{a}</p>
          </div>
        ))}
      </section>

      <p className="text-sm text-neutral-600 space-x-3">
        <Link href="/en/sunscreen" className="underline">Face sunscreens sold in Thailand</Link>
        <Link href="/en/budget/under-300" className="underline">Skincare under ฿300</Link>
        <Link href="/en/methodology" className="underline">How we score</Link>
      </p>

      <JsonLd data={faqLd(faq)} />
      <JsonLd data={itemListLd(URL_, items, (p) => `${BASE}/en/product/${productSlug(p)}`)} />
      <JsonLd data={breadcrumbLd([{ name: "BangkokFillers", url: `${BASE}/en` }, { name: "Thai skincare must-buys", url: URL_ }])} />
    </article>
  );
}
