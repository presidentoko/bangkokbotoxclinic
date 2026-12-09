import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { localeOgImage } from "@/lib/i18n";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd } from "@/lib/schema";

const BASE = "https://bangkokfillers.com";
const URL_ = `${BASE}/en/guide/niacinamide-and-retinol`;
export const revalidate = false;
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: "en" }];
}

const SRC = "https://www.healthline.com/health/niacinamide-and-retinol";

const TITLE = "Can You Use Niacinamide and Retinol Together?";
const DESC =
  "Yes, per a medically reviewed Healthline summary: the pair is considered safe, and niacinamide may reduce retinol irritation. What the studies say, how to layer them, and when to see a doctor.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESC,
    alternates: { canonical: URL_ },
    openGraph: { title: TITLE, description: DESC, url: URL_, images: [localeOgImage("en")] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [localeOgImage("en").url] },
  };
}

const FAQ = [
  {
    q: "Can you use niacinamide and retinol together?",
    a: "Yes. A medically reviewed Healthline article says it is safe to combine them and that the pairing is typically considered safe for most skin types. It can be one product containing both, or two separate products.",
  },
  {
    q: "Does niacinamide reduce retinol irritation?",
    a: "Some research suggests so. Healthline cites a 2008 lab study in which niacinamide lessened the irritation and dryness caused by retinoic acid (what retinol becomes in the skin), and a 2017 study in which a retinol cream containing niacinamide and moisturizers caused less irritation than retinol alone. It may not be enough if your skin is very sensitive to retinol.",
  },
  {
    q: "Which do I apply first?",
    a: "If you use two separate products, Healthline says it is recommended to apply niacinamide first and then retinol. Follow each product's own instructions and do not apply more often than directed.",
  },
  {
    q: "What side effects can retinol still cause?",
    a: "Retinol is known to cause redness, a burning sensation, tightness, dryness, peeling and sun sensitivity. These usually ease over time. Healthline notes there is no specific research on downsides of the combination itself, but side effects depend on your skin, each ingredient's concentration and the rest of the formula.",
  },
  {
    q: "When should I ask a doctor?",
    a: "If irritation does not settle, if you are pregnant or breastfeeding, or if you are being treated for acne or another skin condition, ask a doctor or pharmacist before adding a retinoid. Prescription retinoids can be more irritating than over-the-counter retinol.",
  },
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222]">
          Can You Use Niacinamide and Retinol Together?
        </h1>
        <p className="text-base text-neutral-600 max-w-prose">
          Short answer: yes. This page summarizes the source listed at the bottom. It is general information, not medical advice or a diagnosis.
        </p>
      </header>

      <section className="space-y-3">
        {FAQ.map(({ q, a }) => (
          <div key={q} className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 space-y-1.5">
            <h2 className="font-semibold text-base text-[#2b2222]">{q}</h2>
            <p className="text-sm text-neutral-600">{a}</p>
          </div>
        ))}
      </section>

      <p className="text-sm text-neutral-600 flex flex-wrap gap-3">
        <Link href="/en/ingredient/niacinamide" className="underline">Niacinamide products</Link>
        <Link href="/en/sunscreen" className="underline">Face sunscreen ranking</Link>
        <Link href="/en/guide/thai-skincare-must-buy" className="underline">Thai skincare must-buys</Link>
      </p>

      <p className="text-xs text-neutral-500">
        Source (checked 9 December 2026):{" "}
        <a href={SRC} className="underline" rel="noopener">Healthline: What to Know About Combining Niacinamide and Retinol</a>{" "}
        (medically reviewed Sept 2020).
      </p>

      <JsonLd data={faqLd(FAQ)} />
      <JsonLd data={breadcrumbLd([{ name: "BangkokFillers", url: `${BASE}/en` }, { name: "Niacinamide and retinol", url: URL_ }])} />
    </article>
  );
}
