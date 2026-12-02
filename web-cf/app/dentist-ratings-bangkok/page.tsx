import type { Metadata } from "next";
import Link from "next/link";
import { loadMasterDb } from "@/lib/data";
import { getSiteConfig, getSiteUrl, applySiteFilter } from "@/lib/site";
import { getClinicLicense, LICENSE_SOURCE } from "@/lib/licenses";
import type { Clinic } from "@/lib/types";

/**
 * 데이터 기사 (2026-11-11): "별점으로는 방콕 치과를 못 고른다".
 * 매체 제보·커뮤니티 답글이 링크할 원본. 숫자는 전부 빌드 때 우리 데이터에서 계산한다
 * (하드코딩하면 데이터 갱신 뒤 문장과 숫자가 어긋난다 — site-claims-drift 교훈).
 * 클리닉 이름은 쓰지 않는다. 개별 클리닉을 문제 삼지 않는다.
 */

export const dynamic = "force-static";

const SITE = getSiteUrl();
const MIN_READ = 20;

export const metadata: Metadata = {
  title: { absolute: "Five stars don't pick a dentist in Bangkok. Here is what does." },
  description:
    "Most Bangkok dental clinics are rated 4.8 or higher, so stars barely separate them. What the numbers behind the rating, review timing and the Thai licence register tell you instead.",
  alternates: { canonical: `${SITE}/dentist-ratings-bangkok` },
  openGraph: {
    title: "Five stars don't pick a dentist in Bangkok",
    description: "What to look at instead: review volume, review timing and the clinic's licence.",
    url: `${SITE}/dentist-ratings-bangkok`,
    type: "article",
  },
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function recentShare(c: Clinic): number | null {
  const t = c.rating_trend;
  if (!t) return null;
  const n = (t.recent?.count ?? 0) + (t.midterm?.count ?? 0) + (t.old?.count ?? 0);
  return n >= MIN_READ ? (100 * (t.recent?.count ?? 0)) / n : null;
}

const fmt = (n: number) => n.toLocaleString("en");

export default async function DentistRatingsPage() {
  const cfg = getSiteConfig();
  const db = await loadMasterDb();
  const clinics = applySiteFilter(db.clinics, cfg);
  const rated = clinics.filter((c) => (c.rating ?? 0) > 0);
  const reviews = clinics.reduce((s, c) => s + (c.total_reviews ?? 0), 0);
  const medRating = median(rated.map((c) => c.rating));
  const pct48 = Math.round((100 * rated.filter((c) => c.rating >= 4.8).length) / rated.length);
  const shares = clinics.map(recentShare).filter((x): x is number => x != null);
  const medRecent = Math.round(median(shares));
  const heavy = shares.filter((x) => x >= 50).length;
  const licensed = clinics.filter((c) => getClinicLicense(c.id)).length;
  const cities = [...new Set(clinics.map((c) => c.city_label).filter(Boolean))];
  const updated = new Date(db.generated_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "Five stars don't pick a dentist in Bangkok. Here is what does.",
    url: `${SITE}/dentist-ratings-bangkok`,
    inLanguage: "en",
    author: { "@type": "Organization", name: cfg.brand },
    dateModified: db.generated_at,
    citation: ["https://hosp.hss.moph.go.th/"],
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-xs uppercase tracking-wider text-[var(--muted)] mb-2">Data · {updated}</p>
      <h1 className="text-3xl font-black mb-4">Five stars don&apos;t pick a dentist in Bangkok. Here is what does.</h1>

      <p className="leading-relaxed mb-4">
        Search for a dentist in Bangkok and almost every clinic looks excellent. We looked at {fmt(clinics.length)} dental
        clinics in {cities.join(", ")}, with {fmt(reviews)} Google reviews between them. The median rating is{" "}
        <strong>{medRating.toFixed(1)} stars</strong>, and <strong>{pct48}%</strong> of clinics are rated 4.8 or higher.
      </p>
      <p className="leading-relaxed mb-8">
        That says something good about Thai dentistry, but it makes stars close to useless for choosing between clinics. A
        4.9 and a 5.0 are the same number for practical purposes. Three other things tell you more.
      </p>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">1. How many reviews the rating rests on</h2>
        <p className="leading-relaxed">
          A 5.0 from twelve reviews and a 4.8 from two thousand are not comparable. The second has lasted through years of
          patients, including the unhappy ones. Every clinic page on this site shows the rating next to the number of
          reviews behind it.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">2. When the reviews were written</h2>
        <p className="leading-relaxed mb-3">
          We read at least {MIN_READ} reviews for each of {fmt(shares.length)} clinics. In the typical clinic,{" "}
          <strong>{medRecent}%</strong> of those were written in the last three months. In <strong>{fmt(heavy)}</strong>{" "}
          clinics it was half or more.
        </p>
        <p className="leading-relaxed">
          A burst like that has ordinary explanations, such as a new opening or a new branch, and it can also follow a
          marketing push. Either way it is a reason to read the older reviews, not to stop at the score. Clinic pages here
          show this share next to the site-wide median, under &ldquo;How the reviews are spread&rdquo;.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">3. The licence</h2>
        <p className="leading-relaxed mb-3">
          Every private clinic in Thailand needs a licence under the Sanatorium Act B.E. 2541 and must show its 11-digit
          licence number on its sign. Few patients check, but it takes about two minutes on the Ministry of Public
          Health&apos;s register, which shows the registered name and the date the licence runs to.
        </p>
        <p className="leading-relaxed mb-3">
          We searched that register for the clinics in this directory that have a Thai-language name, and could match{" "}
          <strong>{fmt(licensed)}</strong> with confidence. Not finding a clinic does not mean it is unlicensed: registered
          names are often company names that differ from the sign outside. That is why we would rather you check for
          yourself — <Link href="/verify" className="underline">here is how</Link>.
        </p>
        <p className="leading-relaxed">
          In November 2026 police in Chanthaburi arrested three people for making braces and dentures at home, advertised
          on Facebook from 799 baht. Their advice afterwards was the same: check the provider&apos;s licence and the
          clinic&apos;s licence before treatment starts.
        </p>
      </section>

      <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 mb-8">
        <h2 className="text-lg font-bold text-emerald-900 mb-2">Before you book, ask for three things in writing</h2>
        <ol className="list-decimal pl-5 space-y-1 text-sm leading-relaxed">
          <li>The name of the dentist who will treat you.</li>
          <li>The full price, including follow-up visits and adjustments.</li>
          <li>What happens if something goes wrong after you fly home.</li>
        </ol>
      </section>

      <p className="text-xs text-[var(--muted)] leading-relaxed">
        How we counted: ratings and review counts come from public Google Maps listings. Review timing comes from the
        reviews we read for each clinic, in Google&apos;s default order, so it is a sample rather than every review.
        Licence records come from the Department of Health Service Support register, read {LICENSE_SOURCE.retrieved}. Full method:{" "}
        <Link href="/methodology" className="underline">methodology</Link>. No clinic paid to appear in or influence these
        numbers.
      </p>
    </main>
  );
}
