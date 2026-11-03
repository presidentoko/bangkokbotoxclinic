import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { loadMasterDb, slugify } from "@/lib/data";
import { BreadcrumbJsonLd, ItemListJsonLd } from "@/components/JsonLd";
import { GenericShareButton } from "@/components/ShareButton";
import {
  AREA_MIN_VENUES, FS_GAP_MIN, FS_MIN_PAIRS, FS_Z, INSIGHT_SLUGS, LANG_GAP_MIN, LANG_GAP_Z,
  LANG_MIN_SIDE, PLATFORM_GAP_MIN, PLATFORM_MIN_N, PLATFORM_SD, PLATFORM_Z, areaOf, foodVsService,
  platformGap, reviewerSplit, spendByArea,
  type InsightSlug,
} from "@/lib/insights";

// 이 페이지들은 식당 한 곳이 아니라 전체를 가로질러 계산해야만 나온다. 숫자는 빌드 시
// 데이터에서 매번 새로 계산한다 — 손으로 쓴 문장 안의 수치가 데이터와 어긋나는 일이
// 없게 하려는 것이다(이 사이트는 이미 한 번 그 일로 틀린 문장을 내보냈다).
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return INSIGHT_SLUGS.map((slug) => ({ slug }));
}

type Computed = Awaited<ReturnType<typeof compute>>;

async function compute() {
  const db = await loadMasterDb();
  const rs = db.restaurants;
  return {
    db,
    split: reviewerSplit(rs),
    spend: spendByArea(rs),
    fvs: foodVsService(rs),
    plat: platformGap(rs),
    districts: new Set(Object.keys(db.district_counts).map((k) => k.split("/")[1])),
  };
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

function meta(slug: InsightSlug, c: Computed): { title: string; h1: string; description: string } {
  if (slug === "google-vs-wongnai") {
    const p = c.plat;
    const n = p.googleHigher.length + p.localHigher.length;
    return {
      title: `Google vs. Wongnai: ${n} Bangkok restaurants that split`,
      h1: `Where Google and Thai diners disagree: ${n} Bangkok restaurants rated very differently`,
      description: `Across ${p.compared} restaurants rated on both Google and Wongnai (Thailand's own platform), Google averages ${p.googleAvg.toFixed(2)}★ and Wongnai ${p.localAvg.toFixed(2)}★. Here are the ${n} that diverge by 0.6★ or more.`,
    };
  }
  if (slug === "thai-vs-foreign-reviewers") {
    const { compared, indistinct } = c.split;
    const flagged = compared - indistinct;
    return {
      title: `Thai vs. foreign reviewers: ${compared} places compared`,
      h1: `Do Thai and foreign diners rate Bangkok restaurants differently? We checked ${compared}`,
      description: `On Google, Thai-language and foreign-language reviewers give nearly the same ratings: ${indistinct} of ${compared} restaurants show no real difference. These ${flagged} are the exceptions.`,
    };
  }
  if (slug === "what-a-meal-costs") {
    const lo = c.spend[c.spend.length - 1];
    const hi = c.spend[0];
    return {
      title: `Meal costs in ${c.spend.length} Bangkok & Pattaya areas`,
      h1: `What a meal costs in ${c.spend.length} Bangkok & Pattaya neighbourhoods, per the diners who paid`,
      description: `Median reported spend per person runs from ฿${lo.median} in ${lo.area} to ฿${hi.median} in ${hi.area}. Counted from the price bands diners tag on their Google reviews.`,
    };
  }
  const { foodAhead, serviceAhead, compared } = c.fvs;
  return {
    title: `${foodAhead.length} restaurants where food outscores service`,
    h1: `${foodAhead.length} Bangkok restaurants where the food outscores the service`,
    description: `Across ${compared} restaurants, the food rating is clearly ahead of the service rating in ${foodAhead.length}; the reverse holds in ${serviceAhead.length}. Compared review by review.`,
  };
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  if (!(INSIGHT_SLUGS as readonly string[]).includes(slug)) return { title: "Not found" };
  const m = meta(slug as InsightSlug, await compute());
  return {
    title: { absolute: `${m.title} | SNS Stopper` },
    description: m.description,
    alternates: { canonical: `/insights/${slug}` },
    openGraph: { title: m.title, description: m.description, url: `/insights/${slug}`, type: "article", siteName: "SNS Stopper" },
    twitter: { card: "summary", title: m.title, description: m.description },
  };
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)]">
      <table className="w-full text-sm">
        <thead className="text-left text-[var(--muted)]">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-t border-[var(--border)]">
              {cells.map((c, j) => (
                <td key={j} className="px-3 py-2 align-top tabular-nums">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="my-6 rounded-xl border border-[var(--border)] bg-[var(--accent-light)] px-5 py-4 text-[15px] leading-relaxed">
      {children}
    </div>
  );
}

function Method({ children }: { children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-xl font-bold mb-3">How we counted</h2>
      <div className="space-y-3 text-sm text-[var(--muted)] leading-relaxed max-w-3xl">{children}</div>
    </section>
  );
}

function venueLink(id: string, name: string) {
  return (
    <Link prefetch={false} href={`/restaurant/${id}`} className="font-medium hover:text-[var(--accent)]">
      {name}
    </Link>
  );
}

function Story({ slug, c }: { slug: InsightSlug; c: Computed }) {
  if (slug === "google-vs-wongnai") {
    const p = c.plat;
    const n = p.googleHigher.length + p.localHigher.length;
    const head = ["Restaurant", "Area", "Google", "Wongnai", "Gap"];
    const row = (x: (typeof p.googleHigher)[number]) => [
      venueLink(x.r.id, x.r.name),
      areaOf(x.r) ?? "—",
      `${x.google.toFixed(1)}★ (${x.googleN.toLocaleString("en-US")})`,
      `${x.local.toFixed(1)}★ (${x.localN.toLocaleString("en-US")})`,
      `${x.gap > 0 ? "+" : ""}${x.gap.toFixed(1)}`,
    ];
    const SHOWN = 80;
    return (
      <>
        <p className="text-lg text-[var(--muted)] max-w-3xl">
          Google is where visitors check a restaurant. Wongnai is where Thai diners rate it. For{" "}
          {p.compared} Bangkok and Pattaya restaurants rated on both, we put the two scores side by side.
        </p>
        <Callout>
          <strong>
            Google averages {p.googleAvg.toFixed(2)}★, Wongnai {p.localAvg.toFixed(2)}★ — Google is the
            higher of the two for {pct(p.googleHigherShare)} of restaurants.
          </strong>{" "}
          {n} restaurants diverge by 0.6★ or more, and {p.googleHigher.length} of them are the ones Google
          scores higher.
        </Callout>
        <p className="text-sm text-[var(--muted)] max-w-3xl">
          This is not a tourists-versus-locals effect. On Google itself the reviewers are mostly Thai-language
          writers (see{" "}
          <Link prefetch={false} href="/insights/thai-vs-foreign-reviewers" className="underline hover:text-[var(--accent)]">
            Thai vs. foreign reviewers
          </Link>
          ), and the two groups rate alike. The gap follows the platform, not the passport.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-3">
          Google scores these higher ({p.googleHigher.length})
        </h2>
        <Table head={head} rows={p.googleHigher.slice(0, SHOWN).map(row)} />
        {p.googleHigher.length > SHOWN && (
          <p className="text-sm text-[var(--muted)] mt-2">
            Showing the {SHOWN} widest gaps of {p.googleHigher.length}.
          </p>
        )}

        {p.localHigher.length > 0 && (
          <>
            <h2 className="text-xl font-bold mt-10 mb-3">
              Wongnai scores these higher ({p.localHigher.length})
            </h2>
            <Table head={head} rows={p.localHigher.map(row)} />
          </>
        )}

        <Method>
          <p>
            We matched each restaurant on Google to its Wongnai page by phone number or by name within
            150 metres of the same coordinates, and dropped any pair where the two places were further
            apart than that. Chains share one head-office number, so a phone match alone once paired
            branches 20 km apart; the distance check removed those. The figure in brackets is the number
            of ratings behind each score.
          </p>
          <p>
            A restaurant is compared only if both platforms have at least {PLATFORM_MIN_N} ratings. It is
            listed only if the scores differ by at least {PLATFORM_GAP_MIN}★ and the difference passes a
            z-test at z ≥ {PLATFORM_Z}. Both platforms publish averages without the spread, so the test
            assumes a rating spread of {PLATFORM_SD}; across our own review data the median spread is
            about 1.0, so this errs on the side of listing fewer restaurants. We expect well under one
            false flag among the {n} shown.
          </p>
          <p>
            The two platforms have different users, different prompts and different habits, so a gap does
            not say which score is right. It says the two crowds see the place differently. Only
            restaurants we could match across both platforms are included.
          </p>
        </Method>
      </>
    );
  }

  if (slug === "thai-vs-foreign-reviewers") {
    const s = c.split;
    const flagged = s.foreignHigher.length + s.thaiHigher.length;
    const head = ["Restaurant", "Area", "Thai-language reviews", "Foreign-language reviews", "Gap"];
    const row = (x: (typeof s.foreignHigher)[number]) => [
      venueLink(x.r.id, x.r.name),
      areaOf(x.r) ?? "—",
      `${x.thAvg.toFixed(1)}★ (n=${x.thN})`,
      `${x.foreignAvg.toFixed(1)}★ (n=${x.foreignN})`,
      `${x.gap > 0 ? "+" : ""}${x.gap.toFixed(1)}`,
    ];
    return (
      <>
        <p className="text-lg text-[var(--muted)] max-w-3xl">
          The usual advice is that visitors score generously and locals are harder to please. We split
          Google reviews by the language each one was written in and compared the two groups,
          restaurant by restaurant.
        </p>
        <Callout>
          <strong>Mostly, they agree.</strong> Of {s.compared} restaurants with enough reviews in both
          groups, {s.indistinct} ({pct(s.indistinct / s.compared)}) show no real difference. Averaged across
          all of them the gap is {Math.abs(s.meanGap).toFixed(2)}★. Only {flagged} split clearly —{" "}
          {s.foreignHigher.length} where foreign-language reviewers are kinder, {s.thaiHigher.length} where
          Thai-language reviewers are.
        </Callout>
        <p className="text-sm text-[var(--muted)] max-w-3xl">
          Google reviewers here are mostly Thai-language writers: across {s.textVenues.toLocaleString("en-US")}{" "}
          restaurants with 20+ text reviews, the median share written in a language other than Thai is{" "}
          {pct(s.medianForeignShare)}, and {s.mostlyThai.toLocaleString("en-US")} are at least 90% Thai.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-3">
          Foreign-language reviewers rate these higher ({s.foreignHigher.length})
        </h2>
        <Table head={head} rows={s.foreignHigher.map(row)} />

        <h2 className="text-xl font-bold mt-10 mb-3">
          Thai-language reviewers rate these higher ({s.thaiHigher.length})
        </h2>
        <Table head={head} rows={s.thaiHigher.map(row)} />

        <Method>
          <p>
            Each Google review carries the language it was written in. We counted reviews with text,
            grouped them as Thai or not-Thai, and averaged the star rating in each group. A restaurant
            is compared only if both groups have at least {LANG_MIN_SIDE} reviews with text. Reviews
            that are only a star rating have no text, so no language, and are left out.
          </p>
          <p>
            A restaurant is listed only if the two averages differ by at least {LANG_GAP_MIN}★ <em>and</em> the
            difference passes a Welch test at z ≥ {LANG_GAP_Z}. The second bar matters: with eight
            reviews a side, a 0.7★ gap appears by luck all the time. We run this test on{" "}
            {s.compared} restaurants at once, so the usual 5% bar would flag roughly 40 of them by
            chance alone. At z ≥ {LANG_GAP_Z} we expect two or three false flags among the {flagged} shown.
          </p>
          <p>
            A gap shows that two groups disagree, not that either is right. These figures cover the
            restaurants whose full review data we hold, not every restaurant in the city.
          </p>
        </Method>
      </>
    );
  }

  if (slug === "what-a-meal-costs") {
    const rows = c.spend;
    const total = rows.reduce((a, x) => a + x.venues, 0);
    const lo = rows[rows.length - 1];
    const hi = rows[0];
    return (
      <>
        <p className="text-lg text-[var(--muted)] max-w-3xl">
          Google shows a restaurant as ฿ or ฿฿. Diners can also tag the price band they actually paid per
          person. We collected those tags and took the median for each neighbourhood.
        </p>
        <Callout>
          <strong>
            ฿{hi.median} in {hi.area}, ฿{lo.median} in {lo.area}.
          </strong>{" "}
          Across {rows.length} neighbourhoods and {total.toLocaleString("en-US")} restaurants, the median
          reported spend runs {Math.round(hi.median / lo.median)} times higher at the top than the bottom.
        </Callout>

        <Table
          head={["Neighbourhood", "City", "Restaurants", "Median per person", "Middle half of restaurants"]}
          rows={rows.map((x) => [
            c.districts.has(x.area) ? (
              <Link prefetch={false} key={x.area} href={`/d/${slugify(x.area)}`} className="font-medium hover:text-[var(--accent)]">
                {x.area}
              </Link>
            ) : (
              x.area
            ),
            x.city,
            x.venues,
            `฿${x.median.toLocaleString("en-US")}`,
            `฿${x.q1.toLocaleString("en-US")} – ${x.q3.toLocaleString("en-US")}`,
          ])}
        />

        <Method>
          <p>
            For each restaurant we took every diner who tagged a price band (for example ฿200–400) and
            used the median of the band midpoints, requiring at least 5 such diners. For each
            neighbourhood we then took the median across its restaurants and show the middle half as a
            range. A neighbourhood appears only with at least {AREA_MIN_VENUES} restaurants — the
            median of three places describes those three places, not the area.
          </p>
          <p>
            Open-ended bands such as ฿1,000+ have no midpoint and are skipped, so the top end is
            understated. The figures describe what diners say they paid at the restaurants whose
            full review data we hold; they are not a price survey, and they are not a menu.
          </p>
        </Method>
      </>
    );
  }

  const f = c.fvs;
  const rowF = (x: (typeof f.foodAhead)[number]) => [
    venueLink(x.r.id, x.r.name),
    areaOf(x.r) ?? "—",
    `${x.food.toFixed(1)}★`,
    `${x.service.toFixed(1)}★`,
    `${x.d > 0 ? "+" : ""}${x.d.toFixed(1)}`,
    x.n,
  ];
  const head = ["Restaurant", "Area", "Food", "Service", "Food − service", "Reviews compared"];
  return (
    <>
      <p className="text-lg text-[var(--muted)] max-w-3xl">
        Diners can rate food, service and atmosphere separately. A restaurant&apos;s overall score hides which
        of the three is dragging it down. We compared food and service inside the same review, so the
        same diner is being measured twice.
      </p>
      <Callout>
        <strong>
          The food clearly outscores the service in {f.foodAhead.length} of {f.compared.toLocaleString("en-US")}{" "}
          restaurants. The reverse holds in {f.serviceAhead.length}.
        </strong>{" "}
        The imbalance runs one way: where the two scores part ways, it is almost always the service
        that trails. We can see that in the ratings; we cannot see why from them.
      </Callout>

      <h2 className="text-xl font-bold mt-10 mb-3">Food ahead of service ({f.foodAhead.length})</h2>
      <Table head={head} rows={f.foodAhead.map(rowF)} />

      {f.serviceAhead.length > 0 && (
        <>
          <h2 className="text-xl font-bold mt-10 mb-3">Service ahead of food ({f.serviceAhead.length})</h2>
          <Table head={head} rows={f.serviceAhead.map(rowF)} />
        </>
      )}

      <Method>
        <p>
          Only some Google reviewers fill in the optional food / service / atmosphere ratings. For each
          restaurant we took the reviews that rated both food and service, subtracted service from food
          within each review, and averaged that difference. A restaurant needs at least {FS_MIN_PAIRS}{" "}
          such reviews.
        </p>
        <p>
          It is listed only if the average difference is at least {FS_GAP_MIN}★ and passes a paired test at
          z ≥ {FS_Z}. We test {f.compared.toLocaleString("en-US")} restaurants at once, so a normal 5% bar would
          flag well over a hundred by chance; at z ≥ {FS_Z} we expect about two false flags.
        </p>
      </Method>
    </>
  );
}

const TITLES: Record<InsightSlug, string> = {
  "google-vs-wongnai": "Google vs. Wongnai",
  "thai-vs-foreign-reviewers": "Thai vs. foreign reviewers",
  "what-a-meal-costs": "What a meal costs",
  "food-vs-service": "Food vs. service",
};

export default async function InsightPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(INSIGHT_SLUGS as readonly string[]).includes(slug)) notFound();
  const c = await compute();
  const s = slug as InsightSlug;
  const m = meta(s, c);

  const listed =
    s === "google-vs-wongnai"
      ? [...c.plat.googleHigher.slice(0, 80), ...c.plat.localHigher].map((x) => x.r)
      : s === "thai-vs-foreign-reviewers"
      ? [...c.split.foreignHigher, ...c.split.thaiHigher].map((x) => x.r)
      : s === "food-vs-service"
        ? [...c.fvs.foodAhead, ...c.fvs.serviceAhead].map((x) => x.r)
        : [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-28 sm:pb-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Data reads", url: "/insights" },
          { name: TITLES[s], url: `/insights/${s}` },
        ]}
      />
      {listed.length > 0 && (
        <ItemListJsonLd name={m.h1} items={listed.map((r) => ({ name: r.name, url: `/restaurant/${r.id}` }))} />
      )}

      <nav className="text-sm text-[var(--muted)] mb-4">
        <Link prefetch={false} href="/" className="hover:text-[var(--fg)]">Home</Link>
        <span className="mx-2">›</span>
        <Link prefetch={false} href="/insights" className="hover:text-[var(--fg)]">Data reads</Link>
        <span className="mx-2">›</span>
        <span className="text-[var(--fg)]">{TITLES[s]}</span>
      </nav>

      <header className="mb-6">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">{m.h1}</h1>
        <GenericShareButton title={m.h1} text={m.description} url={`/insights/${s}`} />
      </header>

      <Story slug={s} c={c} />

      <section className="mt-12">
        <h2 className="text-xl font-bold mb-3">More data reads</h2>
        <div className="flex flex-wrap gap-2">
          {INSIGHT_SLUGS.filter((x) => x !== s).map((x) => (
            <Link prefetch={false}
              key={x}
              href={`/insights/${x}`}
              className="px-3 py-1.5 rounded-full border border-[var(--border)] text-sm font-medium hover:border-[var(--accent)] hover:text-[var(--accent)] transition"
            >
              {TITLES[x]}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
