import type { Metadata } from "next";
import Link from "next/link";
import { localeAlternates } from "@/lib/i18n";
import { ContactForm } from "@/app/components/ContactForm";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Contact BangkokCheckup",
    description:
      "How to reach BangkokCheckup: report a wrong price, ask a question about the site, or ask for help choosing a health check-up package.",
    alternates: localeAlternates(locale, `/contact`),
  };
}

// The form posts to /api/contact (cloudflare/worker.ts), the same endpoint as
// the enquiry form. No email address is published because the site has none.
export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <nav className="text-sm text-slate-400 mb-6 flex items-center gap-2">
        <Link href={`/${locale}`} className="hover:text-blue-600">Home</Link>
        <span>›</span>
        <span className="text-slate-600">Contact</span>
      </nav>

      <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mb-3">Contact us</h1>
      <div className="space-y-3 text-slate-700 leading-relaxed text-sm mb-8">
        <p>Send us a message with the form below. We read every message and reply by email.</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>A price looks wrong?</strong> The quickest way is the &quot;⚑ Report&quot; button on the package card.
            If you write here instead, include the page address.
          </li>
          <li>
            <strong>Help choosing a check-up?</strong> The{" "}
            <Link href={`/${locale}/enquiry`} className="text-blue-600 hover:underline">enquiry form</Link> asks for the
            details we need (age, concerns, budget).
          </li>
          <li>
            <strong>A hospital or clinic?</strong> See{" "}
            <Link href={`/${locale}/for-clinics`} className="text-blue-600 hover:underline">for clinics</Link>. Hospitals
            cannot pay to rank higher.
          </li>
        </ul>
        <p className="text-slate-500">
          We are a price comparison site, not a hospital, and cannot give medical advice. If you have symptoms, contact a
          doctor directly.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <ContactForm type="general" fields={["name", "email", "message"]} />
      </div>

      <p className="mt-8 text-xs text-slate-400">
        <Link href={`/${locale}/about`} className="hover:text-blue-600 mr-4">About</Link>
        <Link href={`/${locale}/privacy`} className="hover:text-blue-600 mr-4">Privacy</Link>
        <Link href={`/${locale}/terms`} className="hover:text-blue-600">Terms</Link>
      </p>
    </div>
  );
}
