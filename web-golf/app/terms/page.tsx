import type { Metadata } from "next";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "The terms for using Thailand Golf Guide: what the course data is, what it is not, how prices and booking links work, and how to ask for a correction.",
  alternates: { canonical: "/terms" },
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "umma@xx.gg";

// Written to match what the site actually does (same audit basis as /privacy):
// a free, read-only directory with no accounts and no payments, course data from
// public Google Maps listings, green fees copied from booking sites with the date
// they were checked, and affiliate/advertising funding. Do not add promises here
// that the site does not keep.
export default function TermsPage() {
  const cfg = getSiteConfig();
  return (
    <main className="max-w-2xl mx-auto px-4 py-12 text-sm leading-relaxed text-zinc-700">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Terms of Use", url: "/terms" },
        ]}
      />

      <h1 className="text-2xl font-bold text-zinc-900 mb-1">Terms of Use</h1>
      <p className="text-xs text-zinc-400 mb-8">Last updated: December 2026 · Applies to {cfg.domain.replace(/^https?:\/\//, "")}</p>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">1. What this site is</h2>
        <p>
          {cfg.brand} is a free, independent directory of golf courses in Thailand. It is not a golf club, a tour
          operator or a booking agent, and it is not affiliated with any course. Using the site does not require an
          account, and nothing is sold on the site itself.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">2. Information is for planning, not a guarantee</h2>
        <p className="mb-2">
          Course names, locations, ratings and review counts come from public Google Maps listings. Green fees are copied
          from the booking sites named next to each figure, and each page shows the date the data was checked. Courses
          change prices, opening hours and rules without notice, so a figure here can be out of date.
        </p>
        <p>
          Always confirm the current price, tee time, dress code and any extra fees (caddy, cart, tip) with the course or
          booking site before you travel or pay. We are not responsible for losses caused by relying on information that
          has since changed.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">3. Bookings happen on other sites</h2>
        <p>
          Links marked as booking links take you to third-party sites. Any booking, payment, cancellation or refund is
          between you and that site or the course, under their terms. Some of these links are affiliate links: if you book
          through one we may earn a commission at no extra cost to you. This never changes a course&apos;s ranking or
          rating — see the <a href="/methodology" className="underline">methodology</a>.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">4. Advertising</h2>
        <p>
          The site is funded by advertising and affiliate links. How ads use cookies is described in the{" "}
          <a href="/privacy" className="underline">privacy policy</a>.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">5. Reviews and quotes</h2>
        <p>
          Review excerpts and summaries reflect what public reviewers wrote; they are not our own opinion of a course and
          we do not write or pay for reviews. Trademarks and course names belong to their owners.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">6. Corrections and removal requests</h2>
        <p>
          If you represent a course, or you see something wrong, write to{" "}
          <a href={`mailto:${CONTACT}?subject=Correction`} className="underline">{CONTACT}</a> or use the{" "}
          <a href="/contact" className="underline">contact page</a>. Tell us the page address and what should change.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">7. Using our content</h2>
        <p>
          You may link to any page and quote short parts with a link back. Do not copy the site&apos;s pages or data in
          bulk, or run automated scraping that puts load on the site.
        </p>
      </section>

      <section className="mb-7">
        <h2 className="font-bold text-zinc-900 mb-2">8. Changes</h2>
        <p>
          We will update this page when the way the site works changes, and the &ldquo;Last updated&rdquo; date above will
          move with it.
        </p>
      </section>

      <div className="mt-10 pt-6 border-t border-zinc-200 text-xs text-zinc-400">
        <a href="/about" className="underline mr-4">About</a>
        <a href="/privacy" className="underline mr-4">Privacy</a>
        <a href="/contact" className="underline">Contact</a>
      </div>
    </main>
  );
}
