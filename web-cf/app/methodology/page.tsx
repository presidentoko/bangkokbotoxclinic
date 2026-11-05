import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "How Trust Score Works — Methodology",
  description: "How we calculate Trust Score: an automated, opinion-based metric from publicly available review signals.",
  alternates: { canonical: "/methodology" },
};

export const dynamic = "force-static";

const BUILD_DATE = "2026-06-23";

export default function MethodologyPage() {
  const cfg = getSiteConfig();
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>Methodology</span>
      </nav>

      <h1 className="text-3xl md:text-4xl font-black tracking-tight mb-3">How Trust Score Works</h1>
      <p className="text-sm text-[var(--muted)] mb-8">Last updated: {BUILD_DATE}</p>

      <div className="prose prose-sm max-w-none space-y-6 text-[var(--fg)]">
        <section className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <p className="text-sm leading-relaxed text-amber-900">
            <strong>Important:</strong> Trust Score is an automated, opinion-based metric generated from publicly
            available signals. It is <strong>not</strong> a measure of medical quality, safety, or competence.
            It is <strong>not</strong> a verified factual finding about any business or its reviews. It is an
            estimate that may contain errors and can change as public data changes.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">What Trust Score measures</h2>
          <p className="text-sm leading-relaxed">
            Trust Score is a 0–100 composite index that estimates the credibility and consistency of a
            clinic&apos;s public Google review profile. A higher score indicates a more consistent, high-volume
            review history from credible reviewer types — it does <strong>not</strong> certify clinical outcomes or
            safety.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">Signal breakdown</h2>
          <p className="text-sm leading-relaxed mb-3">
            The score is derived from four publicly available Google Maps signals, added together with the fixed formula below:
          </p>
          {/* overflow-x-auto safety net — same class of bug fixed on
              about/trust-score's table (2026-07-28 감사): a table with no
              scroll wrapper either clips silently or forces page-wide
              horizontal scroll on narrow viewports. */}
          <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="text-left py-2 pr-4 font-semibold">Signal</th>
                <th className="text-left py-2 pr-4 font-semibold">Points</th>
                <th className="text-left py-2 font-semibold">What it reflects</th>
              </tr>
            </thead>
            <tbody className="text-[var(--muted)]">
              <tr className="border-b border-[var(--border)]">
                <td className="py-2 pr-4">Average star rating</td>
                <td className="py-2 pr-4">up to 50 points</td>
                <td className="py-2">Google Maps rating divided by 5, times 50</td>
              </tr>
              <tr className="border-b border-[var(--border)]">
                <td className="py-2 pr-4">Review volume</td>
                <td className="py-2 pr-4">up to 40 points</td>
                <td className="py-2">log10(total reviews) times 12. Reaches the 40-point maximum at about 2,150 reviews</td>
              </tr>
              <tr className="border-b border-[var(--border)]">
                <td className="py-2 pr-4">Local Guide share</td>
                <td className="py-2 pr-4">up to 10 points</td>
                <td className="py-2">Share of the reviews we read that were written by Google Local Guides, times 20 (maximum reached at 50%)</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Reviewer experience</td>
                <td className="py-2 pr-4">up to 5 points</td>
                <td className="py-2">log10(average number of reviews the reviewers have written) times 2</td>
              </tr>
            </tbody>
          </table>
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">The four parts add up to at most 105 points and the total is capped at 100. Nothing else enters the score: no photos, no other websites, and nothing a clinic pays us.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">How lists are ordered</h2>
          <p className="text-sm leading-relaxed">
            Lists are sorted by Trust Score, highest first. On the home page we add a small adjustment for the
            treatment the site is about: up to 20 extra points for clinics whose reviews mention it often (2 points
            per mention), and 5 more if the clinic is tagged for it. That adjustment only changes the order. It never
            changes the Trust Score shown. Nobody edits a clinic&apos;s score by hand.
          </p>
          <p className="text-sm leading-relaxed mt-2">
            Clinics marked Sponsored or Featured can be pinned above the others. They always carry a badge, and their
            Trust Score is calculated exactly like everyone else&apos;s.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">How we make money</h2>
          <p className="text-sm leading-relaxed">
            We make money from advertising. Clinics can advertise on this site, and every ad is labelled &quot;Ad&quot;
            or &quot;Sponsored&quot;. Advertising does not change a clinic&apos;s Trust Score, and we do not write, edit
            or sell reviews.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">Authenticity estimate</h2>
          <p className="text-sm leading-relaxed">
            The &quot;Authenticity est. ~X%&quot; figure shown on some clinic cards is a separate automated estimate
            of review credibility, calculated from the Local Guide ratio with a 50% floor. It is{" "}
            <strong>not a finding that any review is fake or fraudulent</strong>. It is an automated opinion
            based on publicly observable review patterns. Values below 65% are not shown on listing cards.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">Data sources</h2>
          <p className="text-sm leading-relaxed">
            All signals are derived from publicly available Google Maps listings. We do not have access to Google&apos;s
            internal review verification systems. Our data is refreshed continuously via automated collection and
            may lag real-time changes by up to 30 days.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">Limitations</h2>
          <ul className="list-disc pl-5 text-sm space-y-1">
            <li>Trust Score does not measure actual medical outcomes, safety, or clinical quality.</li>
            <li>A high Trust Score does not guarantee a good patient experience.</li>
            <li>New or recently-opened clinics may have insufficient data for a reliable score.</li>
            <li>The metric can be influenced by review campaigns outside our control.</li>
            <li>Scores are automated estimates and may contain errors.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-2">Dispute or correct a score</h2>
          <p className="text-sm leading-relaxed">
            If you are a clinic and believe your Trust Score contains an error, or wish to dispute any figure,
            please use our{" "}
            <a href="/corrections" className="underline">Corrections page</a>. We review all requests and aim
            to respond within a reasonable timeframe.
          </p>
        </section>
      </div>
    </div>
  );
}
