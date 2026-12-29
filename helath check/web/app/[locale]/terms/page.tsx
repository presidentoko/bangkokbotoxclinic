import type { Metadata } from "next";
import Link from "next/link";
import { localeAlternates } from "@/lib/i18n";

// Static, like /about.
export const revalidate = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Terms of Use — BangkokCheckup",
    description:
      "The terms for using BangkokCheckup: what the price data is, what it is not, how links to hospitals work, and how to report a wrong price.",
    alternates: localeAlternates(locale, `/terms`),
  };
}

// Written to match what the site actually does (same basis as /about and
// /privacy): a free comparison of published check-up prices, no accounts, no
// payments on this site, prices machine-read from hospital pages and booking
// platforms, an enquiry form and a per-package report button. Do not add
// promises here that the site does not keep.
export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <nav className="text-sm text-slate-400 mb-6 flex items-center gap-2">
        <Link href={`/${locale}`} className="hover:text-blue-600">Home</Link>
        <span>›</span>
        <span className="text-slate-600">Terms of Use</span>
      </nav>

      <h1 className="text-2xl font-bold text-slate-900 mb-2">Terms of Use</h1>
      <p className="text-slate-400 text-sm mb-8">Last updated: December 2026</p>

      <div className="space-y-6 text-slate-700 leading-relaxed text-sm">
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">1. What this site is</h2>
          <p>
            BangkokCheckup is a free website that compares the published prices of health check-up packages at
            hospitals and clinics in Thailand. It is not a hospital, a clinic or a doctor. Using the site does not
            require an account, and nothing is paid for on this site.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">2. Not medical advice</h2>
          <p>
            Package descriptions, guides and FAQs explain what a check-up usually includes. They are general
            information, not a diagnosis or a recommendation for your health. Ask a doctor which tests are right for
            you, and get medical help directly if you have symptoms.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">3. Prices can change</h2>
          <p className="mb-2">
            Prices are machine-read from hospitals&apos; own pages and from booking platforms where clinics list their
            packages (see <Link href={`/${locale}/about`} className="text-blue-600 hover:underline">About</Link> and the{" "}
            <Link href={`/${locale}/editorial`} className="text-blue-600 hover:underline">editorial policy</Link>). Each
            package shows when the price was last confirmed. Hospitals can change a price, end a promotion or add fees
            at any time, so a figure here can be out of date.
          </p>
          <p>
            <strong>Always confirm the final price and what is included directly with the hospital before you book or pay.</strong>{" "}
            We are not responsible for losses caused by relying on a price that has since changed.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">4. Booking happens with the hospital</h2>
          <p>
            &quot;Book / Enquire&quot; links take you to the hospital&apos;s or the booking platform&apos;s own website. Any
            appointment, payment, cancellation or refund is between you and that hospital or platform, under their
            terms. Hospitals cannot pay to rank higher in our comparison tables.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">5. Messages you send us</h2>
          <p>
            If you use the enquiry or contact form, we use what you write only to reply to you, as described in the{" "}
            <Link href={`/${locale}/privacy`} className="text-blue-600 hover:underline">privacy policy</Link>. Please do not
            send medical records or other sensitive documents through the form.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">6. Corrections</h2>
          <p>
            If a price or a hospital detail is wrong, use the &quot;⚑ Report&quot; button on the package card or the{" "}
            <Link href={`/${locale}/contact`} className="text-blue-600 hover:underline">contact page</Link>, and tell us the page
            address and what should change. Hospital names and trademarks belong to their owners.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">7. Using our content</h2>
          <p>
            You may link to any page and quote short parts with a link back. Do not copy the site&apos;s pages or price data
            in bulk, or run automated scraping that puts load on the site.
          </p>
        </section>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2">8. Changes</h2>
          <p>
            We update this page when the way the site works changes, and the &quot;Last updated&quot; date above moves with it.
          </p>
        </section>
      </div>
    </div>
  );
}
