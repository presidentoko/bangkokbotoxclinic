import Link from "next/link";
import type { Metadata } from "next";
import { loadMasterDb } from "@/lib/data";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { foodVsService, platformGap, reviewerSplit, spendByArea } from "@/lib/insights";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Data reads: what Bangkok restaurant reviews say when you count them",
  description:
    "Original analysis of Bangkok and Pattaya restaurant reviews — Thai vs. foreign reviewers, what a meal really costs by neighbourhood, and where food outscores service.",
  alternates: { canonical: "/insights" },
};

export default async function InsightsIndex() {
  const db = await loadMasterDb();
  const split = reviewerSplit(db.restaurants);
  const spend = spendByArea(db.restaurants);
  const fvs = foodVsService(db.restaurants);
  const plat = platformGap(db.restaurants);
  const platFlagged = plat.googleHigher.length + plat.localHigher.length;
  const flagged = split.foreignHigher.length + split.thaiHigher.length;

  const cards = [
    {
      href: "/insights/google-vs-wongnai",
      title: "Where Google and Thai diners disagree",
      stat: `${plat.googleAvg.toFixed(1)} vs ${plat.localAvg.toFixed(1)}`,
      line: `average Google and Wongnai rating across ${plat.compared} restaurants on both. ${platFlagged} diverge by 0.6★ or more.`,
    },
    {
      href: "/insights/thai-vs-foreign-reviewers",
      title: "Do Thai and foreign diners rate restaurants differently?",
      stat: `${Math.round((split.indistinct / split.compared) * 100)}%`,
      line: `of ${split.compared} restaurants show no real difference between the two groups. Only ${flagged} split clearly.`,
    },
    {
      href: "/insights/what-a-meal-costs",
      title: "What a meal costs, neighbourhood by neighbourhood",
      stat: `฿${spend[spend.length - 1].median}–${spend[0].median}`,
      line: `median spend per person across ${spend.length} neighbourhoods, as reported by the diners who paid.`,
    },
    {
      href: "/insights/food-vs-service",
      title: "Where the food outscores the service",
      stat: `${fvs.foodAhead.length} vs ${fvs.serviceAhead.length}`,
      line: `restaurants where food clearly leads service, against the reverse, out of ${fvs.compared.toLocaleString("en-US")} compared.`,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-28 sm:pb-8">
      <BreadcrumbJsonLd items={[{ name: "Home", url: "/" }, { name: "Data reads", url: "/insights" }]} />
      <nav className="text-sm text-[var(--muted)] mb-4">
        <Link prefetch={false} href="/" className="hover:text-[var(--fg)]">Home</Link>
        <span className="mx-2">›</span>
        <span className="text-[var(--fg)]">Data reads</span>
      </nav>
      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">Data reads</h1>
        <p className="text-lg text-[var(--muted)] max-w-2xl">
          Google shows each restaurant on its own. These pieces come from counting across all of them —
          comparing Google with Thailand's own Wongnai, splitting reviews by language, by what diners say they paid, by food versus service. Every
          figure is recomputed from the data when the site is built, and every comparison names its
          sample size and the test it had to pass.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <Link prefetch={false}
            key={c.href}
            href={c.href}
            className="block rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--accent)] transition"
          >
            <div className="text-3xl font-bold text-[var(--accent)] tabular-nums">{c.stat}</div>
            <div className="mt-1 text-sm text-[var(--muted)] leading-snug">{c.line}</div>
            <h2 className="mt-4 font-semibold leading-snug">{c.title}</h2>
          </Link>
        ))}
      </div>
    </div>
  );
}
