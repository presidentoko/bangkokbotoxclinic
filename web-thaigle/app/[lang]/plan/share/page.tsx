import type { Metadata } from "next";
import { SharedPlanView } from "@/components/SharedPlanView";

// 2026-11-08: prerendered per language for Cloudflare static assets, which
// never see the query string. The plan itself is in `?d=` and is decoded in
// the browser by SharedPlanView, so a shared link no longer carries a
// plan-specific <title>/OG text for link previews — the page is noindex, and
// that was the only thing the server render bought.
//
// dynamicParams = false keeps the old guarantee that /wp-admin/plan/share and
// other bot probes 404 instead of answering 200.
const SUPPORTED_LANGS = ["th", "en", "ko", "ja", "ru", "ar"];

export const dynamicParams = false;

export function generateStaticParams() {
  return SUPPORTED_LANGS.map((lang) => ({ lang }));
}

const title = "Bangkok Day Plan — Thaigle";
const description = "A curated Bangkok day itinerary from Thaigle.";

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: true },
  openGraph: { title, description },
};

export default async function SharePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return <SharedPlanView lang={lang} />;
}
