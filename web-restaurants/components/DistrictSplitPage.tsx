import Link from "next/link";
import type { Restaurant } from "@/lib/types";
import { BreadcrumbJsonLd, FaqJsonLd } from "@/components/JsonLd";
import { overratedRows, localRows } from "@/lib/districtPages";
import { platformGap } from "@/lib/insights";

type Kind = "overrated" | "locals";

export function districtSplitMeta(kind: Kind, d: string, n: number) {
  return kind === "overrated"
    ? {
        title: `Overrated restaurants in ${d}? ${n} where Google and Thai diners disagree`,
        description: `${n} restaurants in ${d} that Google rates at least 0.6★ higher than Wongnai, Thailand's own review site. Every score shown with its rating count.`,
      }
    : {
        title: `Where locals eat in ${d}: ${n} restaurants Thai diners rate 4.0★+`,
        description: `${n} restaurants in ${d} rated 4.0★ or higher by 50+ Wongnai diners, with the Google score and foreign-review share next to each.`,
      };
}

const card = "flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-white p-4 hover:border-[var(--accent)]";

export function DistrictSplitPage({ kind, district, slug, restaurants }: { kind: Kind; district: string; slug: string; restaurants: Restaurant[] }) {
  const p = platformGap(restaurants);
  const over = overratedRows(restaurants);
  const loc = localRows(restaurants);
  const here = kind === "overrated" ? `/overrated-on-google/${slug}` : `/where-locals-eat/${slug}`;
  const otherHref = kind === "overrated" ? `/where-locals-eat/${slug}` : `/overrated-on-google/${slug}`;
  const faqs =
    kind === "overrated"
      ? [
          {
            q: `Are the restaurants in ${district} on this list bad?`,
            a: "Not necessarily. They are places where the Google score is at least 0.6 stars above the Wongnai score and the gap is statistically meaningful given both rating counts. Different crowds rate differently; the list shows the disagreement, not a verdict.",
          },
          { q: "What is Wongnai?", a: "Wongnai is Thailand's largest local restaurant review platform, used mostly by Thai diners." },
        ]
      : [
          {
            q: `How are these ${district} restaurants chosen?`,
            a: "A Wongnai rating of 4.0 stars or higher from at least 50 diners, excluding any place where Google is significantly higher than Wongnai. Wongnai raters are overwhelmingly Thai.",
          },
        ];
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <Link prefetch={false} href="/">Home</Link>
        <span className="mx-2">›</span>
        <Link prefetch={false} href={`/d/${slug}`}>{district}</Link>
        <span className="mx-2">›</span>
        <span>{kind === "overrated" ? "Overrated on Google" : "Where locals eat"}</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
        {kind === "overrated" ? `Overrated restaurants in ${district}? Where Google and Thai diners disagree` : `Where locals eat in ${district}`}
      </h1>
      {kind === "overrated" ? (
        <p className="text-[var(--muted)] mb-6 max-w-2xl">
          {over.length} of the {p.compared} {district} restaurants rated on both Google and Wongnai score at least 0.6★ higher on Google, and the gap
          holds up statistically. Google reviewers are a mix of tourists and residents; Wongnai is Thailand&apos;s own platform. Rating counts are shown
          beside every score. A gap is a reason to look closer, not proof a place is bad.
        </p>
      ) : (
        <p className="text-[var(--muted)] mb-6 max-w-2xl">
          {loc.length} restaurants in {district} that 50+ Wongnai diners rate 4.0★ or higher, leaving out any place where Google is significantly higher
          than Thai diners. Where we have at least 20 text reviews, we show how many were written in a foreign language.
        </p>
      )}
      <div className="grid gap-3">
        {kind === "overrated"
          ? over.slice(0, 30).map((x, i) => (
              <Link prefetch={false} key={x.r.id} href={`/restaurant/${x.r.id}`} className={card}>
                <div>
                  <div className="text-xs text-[var(--muted)]">#{i + 1}</div>
                  <div className="font-bold">{x.r.name}</div>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <div className="text-xl font-black">{x.google.toFixed(1)}★</div>
                    <div className="text-xs text-[var(--muted)]">Google · {x.googleN.toLocaleString("en-US")}</div>
                  </div>
                  <div className="text-[var(--muted)]">vs</div>
                  <div>
                    <div className="text-xl font-black text-red-600">{x.local.toFixed(1)}★</div>
                    <div className="text-xs text-[var(--muted)]">Wongnai · {x.localN.toLocaleString("en-US")}</div>
                  </div>
                </div>
              </Link>
            ))
          : loc.slice(0, 30).map((x, i) => (
              <Link prefetch={false} key={x.r.id} href={`/restaurant/${x.r.id}`} className={card}>
                <div>
                  <div className="text-xs text-[var(--muted)]">#{i + 1}</div>
                  <div className="font-bold">{x.r.name}</div>
                  {x.foreignShare != null && (
                    <div className="text-xs text-[var(--muted)]">{Math.round(x.foreignShare * 100)}% of text reviews in a foreign language</div>
                  )}
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <div className="text-xl font-black text-green-700">{x.local.toFixed(1)}★</div>
                    <div className="text-xs text-[var(--muted)]">Wongnai · {x.localN.toLocaleString("en-US")}</div>
                  </div>
                  {x.google != null && (
                    <div>
                      <div className="text-xl font-black">{x.google.toFixed(1)}★</div>
                      <div className="text-xs text-[var(--muted)]">Google · {x.googleN.toLocaleString("en-US")}</div>
                    </div>
                  )}
                </div>
              </Link>
            ))}
      </div>
      <p className="mt-8 text-sm">
        See also:{" "}
        <Link prefetch={false} className="underline" href={otherHref}>
          {kind === "overrated" ? `Where locals eat in ${district}` : `Overrated on Google in ${district}`}
        </Link>
        {" · "}
        <Link prefetch={false} className="underline" href="/insights/google-vs-wongnai">How we compare the two scores</Link>
      </p>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: district, url: `/d/${slug}` },
          { name: kind === "overrated" ? "Overrated on Google" : "Where locals eat", url: here },
        ]}
      />
      <FaqJsonLd faqs={faqs} />
    </div>
  );
}
