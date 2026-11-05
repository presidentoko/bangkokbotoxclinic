// /about — methodology + trust + AEO 풍부.

import { loadMasterDb } from "@/lib/data";
import { BreadcrumbJsonLd, FaqJsonLd } from "@/components/JsonLd";
import { applySiteFilter, getSiteConfig } from "@/lib/site";
import { CONTACT } from "@/lib/contact";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About — Methodology & Data Sources",
  description:
    "How we compute Trust Score, where the data comes from, and our editorial principles. We are independent and not affiliated with any clinic.",
  alternates: { canonical: "/about" },
};

const FAQS = [
  {
    q: "Where does this data come from?",
    a: "Google Maps listings and reviews for every clinic — the Trust Score is computed from them. Where they exist we add HDmall package prices and Pantip forum mentions; a clinic page shows them only when that clinic has them.",
  },
  {
    q: "Why not just use Google's star rating?",
    a: "A 4.9 with 12 reviews is statistically weak; a 4.6 across 800 reviews is much stronger evidence. The Trust Score weighs rating against review volume and reviewer credibility, and we read the review text itself — billing complaints, upselling, redo work — which a star average hides.",
  },
  {
    q: "How is the Trust Score calculated?",
    a: "Trust Score (0-100) combines four signals: clinic Google rating (50% weight), review volume on logarithmic scale (40%), Local Guide reviewer ratio (10%), and average reviewer authority — i.e. how many reviews the average reviewer of this clinic has written elsewhere (5%). It's our derived metric, not a Google ranking.",
  },
  {
    q: "What does 'AI Verified · X% real' mean?",
    a: "It is a confidence score derived from the proportion of reviewers who are Google Local Guides — a status given by Google to high-volume, verified reviewers. We start with a 50% baseline and add up to 50% based on Local Guide ratio. It is intended as a defense against fake review concerns; it is not a guarantee.",
  },
  {
    q: "Are clinic listings sponsored?",
    a: "Organic listings are never paid. We offer Featured / Editor's Pick / Recommended slots that are clearly labelled with a coloured badge, but we do not delete, hide, or downrank any organic listing. Sponsored slots appear above organic ones with explicit disclosure.",
  },
  {
    q: "How fresh is the data?",
    a: "We re-collect public Google reviews in batches and rebuild the site when a batch is finished, so new reviews appear here days to weeks after they are posted — not in real time. The date of the current dataset is shown in the 'At a glance' box above.",
  },
  {
    q: "What are 'mentioned topics'?",
    a: "Phrases like 'genuine brand', 'long wait', 'English-speaking staff' that we count across all reviews of a clinic. These help patients spot patterns that a star rating alone misses. We use a fixed keyword dictionary in both English and Thai, applied uniformly.",
  },
  {
    q: "How does the rating timeline work?",
    a: "Each Google review has a relative timestamp. We bucket reviews into recent (less than 3 months), midterm (3-12 months), and historical (1+ year). Comparing the average rating in each bucket gives a quality trajectory: improving, stable, or declining.",
  },
  {
    q: "Where do the prices come from?",
    a: "From prices patients state in their Google reviews. We group them by procedure and city and show the typical range (middle half of what people reported) only where enough reviews mention a price. It is a guide, not a quote — ask the clinic for a current price before booking.",
  },
];

export default async function AboutPage() {
  const cfg = getSiteConfig();
  const db = await loadMasterDb();
  // 2026-10-26: 예전엔 db.total_clinics(전 도메인 합산 5,736)·"30 min" 고정값을
  // 보여줬다. 이 사이트가 실제로 싣는 클리닉과 데이터 빌드 날짜로 계산한다.
  const scoped = applySiteFilter(db.clinics, cfg);
  const analysed = scoped.filter((c) => c.scraped_review_count > 0).length;
  const districts = new Set(scoped.map((c) => c.district).filter(Boolean)).size;
  const updated = new Date(db.generated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>About</span>
      </nav>

      <h1 className="text-4xl font-bold tracking-tight mb-3">
        About {cfg.brand}
      </h1>
      <p className="text-base text-[var(--muted)] mb-8 leading-relaxed">
        We are an independent directory of Bangkok aesthetic and medical clinics. Our value comes from one thing: applying consistent analysis to public Google review data so patients can compare clinics on objective signals — not just star ratings.
      </p>

      <div className="bg-white border border-[var(--border)] rounded-xl p-6 mb-10">
        <h2 className="text-lg font-bold mb-3">At a glance</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold tabular-nums">{scoped.length.toLocaleString()}</div>
            <div className="text-xs text-[var(--muted)] uppercase tracking-wide">Clinics</div>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums">{analysed.toLocaleString()}</div>
            <div className="text-xs text-[var(--muted)] uppercase tracking-wide">Full review analysis</div>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums">{districts}</div>
            <div className="text-xs text-[var(--muted)] uppercase tracking-wide">Districts covered</div>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums">{updated}</div>
            <div className="text-xs text-[var(--muted)] uppercase tracking-wide">Data updated</div>
          </div>
        </div>
      </div>

      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-3">Who runs this site</h2>
        <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/about-owner-sm.jpg" alt="Yunmin Shin" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
        <p className="text-sm leading-relaxed">
          {CONTACT.owner.name}, founder. Korean-born, based in Bangkok. {cfg.brand} is not owned by, or affiliated with,
          any clinic. We make money from advertising: clinics can advertise here, every ad is labelled
          &quot;Ad&quot; or &quot;Sponsored&quot;, and advertising never changes a clinic&apos;s Trust Score.
        </p>
        </div>
      </section>

      <section className="space-y-3 mb-12">
        <h2 className="text-2xl font-bold">Editorial principles</h2>
        <Principle
          title="Transparent ranking"
          body="Every clinic's Trust Score breakdown is visible on its detail page. We show how the score is composed (rating, volume, reviewer credibility, authority). Sponsored placements have explicit badges and never replace organic results."
        />
        <Principle
          title="No paid testimonials"
          body="All reviews shown are excerpted from real Google Maps reviews with attribution. We do not write, edit, or commission reviews. We do not accept payment to remove or hide reviews."
        />
        <Principle
          title="Automated, not curated"
          body="Scores come from a fixed formula applied to public Google Maps data (see Methodology). Nobody adjusts a clinic's score by hand. The data is refreshed in batches, not live."
        />
        <Principle
          title="Patient first"
          body="The Trust Score rewards a high star rating, a large number of reviews (statistical confidence) and reviews written by experienced Google reviewers, including Local Guides."
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Frequently asked</h2>
        {FAQS.map((f, i) => (
          <details key={i} className="bg-white border border-[var(--border)] rounded-lg p-4 group">
            <summary className="font-medium cursor-pointer flex items-center justify-between gap-3">
              <span>{f.q}</span>
              <span className="text-[var(--muted)] group-open:rotate-180 transition">⌄</span>
            </summary>
            <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed">{f.a}</p>
          </details>
        ))}
      </section>

      <FaqJsonLd faqs={FAQS} />
      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: "About", url: "/about" },
      ]} />
    </div>
  );
}

function Principle({ title, body }: { title: string; body: string }) {
  return (
    <div className="bg-white border border-[var(--border)] rounded-lg p-4">
      <h3 className="font-bold text-base mb-1.5">{title}</h3>
      <p className="text-sm text-[var(--muted)] leading-relaxed">{body}</p>
    </div>
  );
}
