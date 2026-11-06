import { Fragment } from "react";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { loadMasterDb, isListable } from "@/lib/data";
import { getSlugMap, getRestaurantBySlug, getAllRestaurantParams, restaurantUrl } from "@/lib/restaurants";
import { isThaiScript } from "@/lib/thaiName";
import { CUISINE_LABELS, CUISINE_ICONS } from "@/lib/types";
import { BreadcrumbJsonLd, RestaurantJsonLd } from "@/components/JsonLd";
import { TrustDonut } from "@/components/TrustBadge";
import { trustTierLong } from "@/lib/trust";
import { MapEmbed } from "@/components/MapEmbed";
import { RatingChart } from "@/components/RatingChart";
import { TopicCluster } from "@/components/TopicCluster";
import { LocalGuideBadge, SponsoredBadge, Freshness, RelativeRanking } from "@/components/Badges";
import { sponsoredTier } from "@/lib/sponsored";
import { AffiliateInline } from "@/components/AffiliateSlot";
import { ReportButton } from "@/components/ReportButton";
import { ShareButton } from "@/components/ShareButton";
import { SaveButton } from "@/components/SaveButton";
import { VersusVote } from "@/components/VersusVote";
import { BangkokTip } from "@/components/BangkokTip";
import { BangkokChallenge } from "@/components/BangkokChallenge";
import { VenueStamp } from "@/components/VenueStamp";
import { QuickFacts } from "@/components/QuickFacts";
import { VerdictCard } from "@/components/VerdictCard";
import { restaurantContext, restaurantVerdict } from "@/lib/verdict";
import { CardImage } from "@/components/CardImage";
import type { Metadata } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.thaigle.com";

// All 3,269 restaurants are already in the sitemap, so pre-render all of them
// — leaving 2,769 to render on-demand (dynamicParams=true) turned every
// sitemap-following crawler hit into a function invocation + ISR write
// against the 9.7MB master_db.json, plus a duplicate cost for the OG image.
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugMap = await getSlugMap();
  return getAllRestaurantParams(slugMap);
}

export async function generateMetadata(
  { params }: { params: Promise<{ city: string; district: string; slug: string }> }
): Promise<Metadata> {
  const { city, district, slug } = await params;
  const [db, slugMap] = await Promise.all([loadMasterDb(), getSlugMap()]);
  const r = getRestaurantBySlug(db.restaurants, slugMap, city, district, slug);
  if (!r) return { title: "Restaurant not found" };

  const cuisines = r.cuisines.map((c) => CUISINE_LABELS[c] ?? c).join(", ");
  const cityLabel = r.city_label || city.charAt(0).toUpperCase() + city.slice(1);
  const districtName = r.district || cityLabel;
  // The title leads with the venue name and "Reviews" because that is the
  // only query shape this template ranks for. GSC, 2026-06-20..09-16:
  // venue-name queries sit at positions 4-10 ("alif laila (al rayan)
  // reviews" 328 impressions at 4.2, "indiagate restaurant sukhumvit soi 47
  // reviews" 191 at 7.5), while cuisine+area queries ("vegetarian restaurant
  // bangkok") sit at 60+ with zero clicks. An earlier version bet on the
  // cuisine phrase; the data did not bear it out.
  //
  // It used to end "(Menu, Prices & Reviews)". No venue has menu data and 4%
  // have a price level, so the title promised two things 96% of pages do not
  // have — and page-one positions 3-10 converted 2,712 impressions into 3
  // clicks, a CTR far below what those positions normally earn.
  // 567 venues have no cuisine, where the old fallback "Restaurant" met the
  // literal " Restaurant in " and produced "Restaurant Restaurant in ...".
  // 937 have no district, where districtName falls back to cityLabel and gave
  // "Bangkok, Bangkok". 211 hit both. Building the phrase from the parts that
  // exist avoids all three without a special case per combination.
  const cuisineFragment = r.cuisines.length > 0 ? (CUISINE_LABELS[r.cuisines[0]] ?? r.cuisines[0]) : "";
  const kind = cuisineFragment ? `${cuisineFragment} Restaurant` : "Restaurant";
  const where = r.district && r.district !== cityLabel ? `${r.district}, ${cityLabel}` : cityLabel;
  // Five venues have no rating or review count; they get the descriptive form
  // rather than "★0 · 0 reviews".
  const hasRating = Boolean(r.rating) && r.total_reviews > 0;
  const reviewCount = r.total_reviews.toLocaleString();
  const title = hasRating
    ? `${r.name} Reviews — ★${r.rating} (${reviewCount}) · ${kind} in ${where}`
    : `${r.name} — ${kind} in ${where}`;
  const trustLabel = trustTierLong(r.trust_score);
  const verdict = restaurantVerdict(r, restaurantContext(db.restaurants, r.city));
  // Facts first. The snippet is truncated around 155 characters, and the old
  // order spent them on the verdict boilerplate ("Good scores and enough
  // reviews to trust them. Not a standout, not a mistake."), which is shared
  // by every venue in a tier, so the numbers unique to the venue were the
  // part that got cut.
  const description = hasRating
    ? `${r.name}, ${where}: ★${r.rating} from ${reviewCount} Google reviews, Trust Score ${r.trust_score}/100 (${trustLabel}). ${verdict.label} — ${verdict.summary}`
    : `${r.name} — ${kind} in ${where}. ${verdict.label} — ${verdict.summary}`;
  const canonical = restaurantUrl({ city, district, slug });

  return {
    title,
    description,
    alternates: { canonical },
    // 2026-11-06: the per-restaurant OG card route is gone. 3,269 cards x ~151 KB
    // were ~0.5 GB per full fetch, every deploy changed their URLs, and ~20
    // Cloudflare POPs re-pulled the whole set from Vercel - 10 GB of Fast
    // Origin Transfer on the new team within a day of the move. The site card
    // is named explicitly: a page-level `openGraph` replaces the parent's, so
    // relying on inheritance would leave these pages with no image at all.
    openGraph: {
      title, description, url: canonical, type: "article",
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
  };
}

export default async function RestaurantPage(
  { params }: { params: Promise<{ city: string; district: string; slug: string }> }
) {
  const { city, district, slug } = await params;
  const [db, slugMap] = await Promise.all([loadMasterDb(), getSlugMap()]);
  const r = getRestaurantBySlug(db.restaurants, slugMap, city, district, slug);
  if (!r) notFound();

  const tier = sponsoredTier(r.id);
  // 8, not 4. The stored set is now 8 deep (scripts/deepen_thaigle_reviews.py)
  // and review text is the only text on this page that is the venue's own —
  // median 487 characters before, 3,585 after. The cap matches what is stored,
  // so nothing is parsed into the build that never reaches a page.
  const samples = [...r.sample_reviews_en, ...r.sample_reviews_th].slice(0, 8);
  const cityLabel = r.city_label || city.charAt(0).toUpperCase() + city.slice(1);
  const districtLabel = r.district || cityLabel;
  const url = restaurantUrl({ city, district, slug });
  // Some scraped rows have price_level polluted with a review-photo alt-text
  // sentence or a raw address instead of a real price descriptor. Real
  // values ("Moderately priced", "$$") top out well under this; garbage
  // rows measured 66+ chars.
  const priceLevel = r.price_level && r.price_level.length < 40 ? r.price_level : undefined;

  // Trust breakdown
  const ratingPart = (r.rating / 5) * 50;
  const volumePart = Math.min(40, Math.log10(Math.max(1, r.total_reviews)) * 12);
  const lgRatio = r.scraped_review_count > 0 ? r.local_guide_count / r.scraped_review_count : 0;
  const lgPart = Math.min(10, lgRatio * 20);
  const authPart = Math.min(5, Math.log10(Math.max(1, r.avg_author_review_count)) * 2);
  const breakdown = [
    { label: "Rating", value: ratingPart, max: 50, color: "#16a34a" },
    { label: "Volume", value: volumePart, max: 40, color: "#dc2626" },
    { label: "Local Gd", value: lgPart, max: 10, color: "#7c3aed" },
    { label: "Authority", value: authPart, max: 5, color: "#0891b2" },
  ];

  // BangkokChallenge/BangkokTip/the dining poll were previously all stacked
  // together (plus BangkokKhaoTom + BangkokSimCardGuide, unrelated to
  // restaurants at all) on every one of 3,269 near-identical pages — a wall
  // of boilerplate that pushed the unique-to-boilerplate text ratio to
  // ~10%. Deterministically pick one engagement widget per venue instead.
  const widgetPick = [...r.id].reduce((s, c) => s + c.charCodeAt(0), 0) % 3;

  // Similar restaurants
  // District before city, and a district-only fallback.
  //
  // Matching on city alone and sorting globally meant all ~1,067 Bangkok Thai
  // restaurants linked to the same four venues — a star, not a mesh, so link
  // equity pooled in four pages and the other thousand got none. And 567
  // restaurants have no cuisine at all, so `similar` came back empty and the
  // section vanished, leaving those pages with three breadcrumbs and a quiz
  // link as their only way onward.
  const pool = db.restaurants.filter((x) => x.id !== r.id && isListable(x) && x.city === r.city);
  const sameCuisine = r.cuisines.length > 0
    ? pool.filter((x) => x.cuisines.some((c) => r.cuisines.includes(c)))
    : [];
  const sameDistrict = pool.filter((x) => r.district && x.district === r.district);
  // Each tier is sorted on its own and then concatenated. Sorting the
  // concatenation would re-rank everything by trust score and throw the tier
  // order away, which is the whole point of building them.
  const byTrust = (list: typeof pool) => [...list].sort((a, b) => b.trust_score - a.trust_score);
  const similar = [
    ...byTrust(sameCuisine.filter((x) => r.district && x.district === r.district)),
    ...byTrust(sameCuisine),
    ...byTrust(sameDistrict),
    ...byTrust(pool),
  ]
    .filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i)
    .slice(0, 4);

  const cohort = r.cuisines.length > 0
    ? db.restaurants.filter((x) => x.cuisines.some((c) => r.cuisines.includes(c)) && x.city === r.city)
    : db.restaurants.filter((x) => x.city === r.city);
  const sortedTrust = cohort.map((x) => x.trust_score).sort((a, b) => b - a);
  const idx = sortedTrust.indexOf(r.trust_score);
  const percentile = sortedTrust.length > 0 ? Math.round((idx / sortedTrust.length) * 100) : 100;

  // See the activity detail template for why this gate exists: a page with
  // no reviews and nothing to compare against is a thin page, and thin pages
  // wrapped in ads are judged at the account level. Restaurants carry no
  // photo field at all, so the substance here is reviews plus the comparison
  // set rather than imagery.
  // business_status was in the data all along and rendered nowhere: 137
  // venues that Google reports shut still showed a rating, a Trust Score and
  // a prominent "Directions" button, sending people to a closed door. The
  // card component already got this right; the page it links to did not.
  const closure = /^(Temporarily|Permanently) closed$|^Closed$/.test(r.business_status || "")
    ? r.business_status
    : null;
  const permanentlyClosed = /^Permanently/.test(r.business_status || "");
  const hero = r.photos?.[0];
  const hoursEntries = Object.entries(r.opening_hours ?? {});

  const showAds = samples.length >= 2 && similar.length >= 2;

  // The verdict — the answer someone who arrived from a video is here for.
  // Thresholds are relative to this venue's own city (see lib/verdict.ts).
  const verdict = restaurantVerdict(r, restaurantContext(db.restaurants, r.city));

  const cuisineLabel = r.cuisines.length > 0 ? (CUISINE_LABELS[r.cuisines[0]] ?? r.cuisines[0]) : "restaurant";
  const cuisines = r.cuisines.map((c) => CUISINE_LABELS[c] ?? c).join(", ");
  const aeoSummary = `${r.name} is a ${cuisineLabel.toLowerCase()} in ${districtLabel}, ${cityLabel} — Trust Score ${r.trust_score}/100 based on ${r.total_reviews} verified Google reviews (${Math.round(lgRatio * 100)}% real-reviewer ratio).`;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Thaigle", url: "/" },
          { name: "Restaurants", url: "/restaurants" },
          { name: cityLabel, url: `/restaurants/${city}` },
          { name: districtLabel, url: `/restaurants/${city}/${district}` },
          { name: r.name, url: url },
        ]}
      />
      <RestaurantJsonLd r={r} url={url} />

      <div className="max-w-3xl mx-auto px-4 py-8">
        <p className="sr-only">{aeoSummary}</p>

        {/* Breadcrumb — was JSON-LD-only, so every restaurant page passed
            zero crawlable link equity up to the district/city hubs. */}
        <nav className="text-sm text-[var(--muted)] mb-4 flex items-center gap-2 flex-wrap">
          <a href="/restaurants" className="hover:text-black">Restaurants</a>
          <span>›</span>
          <a href={`/restaurants/${city}`} className="hover:text-black">{cityLabel}</a>
          <span>›</span>
          <a href={`/restaurants/${city}/${district}`} className="hover:text-black">{districtLabel}</a>
          <span>›</span>
          <span className="text-[var(--fg)] truncate max-w-[200px]">{r.name}</span>
        </nav>

        {closure && (
          <div
            role="status"
            className={`mb-4 rounded-2xl border p-4 ${
              permanentlyClosed
                ? "border-red-300 bg-red-50 text-red-900"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="font-black text-sm mb-0.5">
              {permanentlyClosed ? "Permanently closed" : "Temporarily closed"}
            </div>
            <div className="text-xs leading-relaxed">
              Google reports this venue as {permanentlyClosed ? "permanently" : "temporarily"} closed
              {permanentlyClosed ? ". The details below are kept for reference." : ". Call before travelling."}{" "}
              <a href="/takedown" className="underline">Tell us if this is wrong</a>.
            </div>
          </div>
        )}

        {hero && (
          <div className="rounded-2xl overflow-hidden mb-5 h-52 md:h-72 bg-gray-100">
            <CardImage
              src={hero.url}
              alt={hero.alt || r.name}
              className="w-full h-full"
              fallbackIcon="🍽️"
              priority
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
        )}

        {tier && <SponsoredBadge id={r.id} />}
        <div className="flex items-start justify-between gap-3 mb-1 flex-wrap">
          <h1 className="text-2xl font-bold flex items-center gap-2 flex-wrap">
            {r.name}
            {isThaiScript(r.name) && (
              <span
                className="text-xs font-medium text-[var(--muted)] border border-[var(--border)] rounded-full px-2 py-0.5"
                title="No English name on file for this venue — use the map link to navigate"
              >
                Thai name — no English listing
              </span>
            )}
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <SaveButton item={{ id: r.id, name: r.name, type: "restaurant", url: `${url}` }} />
            <ShareButton
              title={`${r.name} — ★${r.rating} (Trust Score ${r.trust_score}) | Thaigle`}
              text={`Check out ${r.name} in ${districtLabel}, ${cityLabel} — ranked by real Google reviews`}
              url={`${SITE}${url}`}
              whatsapp
              line
              facebook
            />
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-[var(--muted)] mb-4 flex-wrap">
          <span>📍 {districtLabel}, {cityLabel}</span>
          {r.cuisines.slice(0, 2).map((c) => (
            /* Was a dead <span> on all 3,269 pages. The cuisine hub is the
               natural next page for someone reading a restaurant, and this
               is the only place on the template that names it. */
            <a
              key={c}
              href={`/restaurants/cuisine/${c}`}
              className="hover:text-orange-600 hover:underline"
            >
              <span aria-hidden>{CUISINE_ICONS[c] ?? "🍽️"}</span> {CUISINE_LABELS[c] ?? c}
            </a>
          ))}
          <Freshness generatedAt={db.generated_at} />
        </div>

        {/* Primary action row — previously the only next-action on this
            template was a small blue text link buried after the map. */}
        {(r.maps_url || r.phone || r.website) && (
          <div className="flex gap-2 mb-6 flex-wrap">
            {r.maps_url && (
              <a
                href={r.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 transition"
              >
                📍 Directions
              </a>
            )}
            {r.phone && (
              <a
                href={`tel:${r.phone}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border)] bg-white text-sm font-bold hover:border-orange-300 hover:text-orange-600 transition"
              >
                📞 Call
              </a>
            )}
            {r.website && (
              <a
                href={r.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border)] bg-white text-sm font-bold hover:border-orange-300 hover:text-orange-600 transition"
              >
                🌐 Website
              </a>
            )}
          </div>
        )}

        <VerdictCard verdict={verdict} name={r.name} generatedAt={db.generated_at} />

        <div className="flex gap-6 mb-6 flex-wrap">
          <TrustDonut score={r.trust_score} breakdown={breakdown} />
          <div>
            <div className="text-3xl font-bold">★ {r.rating}</div>
            <div className="text-sm text-[var(--muted)]">{r.total_reviews.toLocaleString()} reviews</div>
            <LocalGuideBadge r={r} />
            <RelativeRanking percentile={percentile} label={cuisineLabel} />
          </div>
        </div>

        {hoursEntries.length > 0 && (
          <section className="mb-5">
            <h2 className="font-black text-lg mb-3">Opening hours</h2>
            <div className="bg-white border border-[var(--border)] rounded-2xl p-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
                {hoursEntries.map(([day, hours]) => (
                  <Fragment key={day}>
                    <dt className="text-[var(--muted)]">{day}</dt>
                    <dd className="text-right font-medium">{hours}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
          </section>
        )}

        <QuickFacts priceRange={priceLevel} />
        <RatingChart trend={r.rating_trend} />
        <TopicCluster topics={r.mentioned_topics} />

        {samples.length > 0 && (
          <section className="mt-6">
            <h2 className="font-semibold mb-3">What Google Reviewers Say About {r.name}</h2>
            <div className="space-y-3">
              {samples.map((s, i) => (
                <div key={i} className="border rounded-lg p-3 text-sm">
                  <div className="text-[var(--muted)] mb-1">★ {s.rating} — {s.author}</div>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <AffiliateInline district={r.district || cityLabel} />

        <section className="mt-6 border border-[var(--border)] rounded-xl p-4 bg-white">
          <h2 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[var(--muted)]">About {r.name}</h2>
          <dl className="grid grid-cols-1 gap-2 text-sm">
            <div className="flex gap-2">
              <dt className="text-[var(--muted)] shrink-0 w-24">Location</dt>
              <dd>{r.address || `${districtLabel}, ${cityLabel}`}</dd>
            </div>
            {r.cuisines.length > 0 && (
              <div className="flex gap-2">
                <dt className="text-[var(--muted)] shrink-0 w-24">Cuisine</dt>
                <dd>{cuisines}</dd>
              </div>
            )}
            {priceLevel && (
              <div className="flex gap-2">
                <dt className="text-[var(--muted)] shrink-0 w-24">Price range</dt>
                <dd>{priceLevel}</dd>
              </div>
            )}
            <div className="flex gap-2">
              <dt className="text-[var(--muted)] shrink-0 w-24">Trust Score</dt>
              <dd>{r.trust_score}/100 — {trustTierLong(r.trust_score)}</dd>
            </div>
            {r.phone && (
              <div className="flex gap-2">
                <dt className="text-[var(--muted)] shrink-0 w-24">Phone</dt>
                <dd><a href={`tel:${r.phone}`} className="text-orange-600 hover:underline">{r.phone}</a></dd>
              </div>
            )}
            {r.website && (
              <div className="flex gap-2">
                <dt className="text-[var(--muted)] shrink-0 w-24">Website</dt>
                <dd><a href={r.website} target="_blank" rel="noopener noreferrer" className="text-orange-600 hover:underline truncate">{r.website.replace(/^https?:\/\//, "")}</a></dd>
              </div>
            )}
          </dl>
        </section>

        <section className="mt-4">
          <h2 className="sr-only">Map — {r.name}</h2>
          <MapEmbed lat={r.lat} lng={r.lng} name={r.name} />
        </section>
        <div className="mt-4">
          <VenueStamp venueId={r.id} venueName={r.name} />
          <ReportButton venueName={r.name} venueUrl={`${SITE}${restaurantUrl(slugMap[r.id] ?? { city, district, slug })}`} />
        </div>

        {showAds && <AdSlot name="detailMid" />}

        {/* Similar restaurants */}
        {similar.length > 0 && (
          <section className="mt-8">
            <h2 className="font-semibold mb-3 text-sm uppercase tracking-wide text-[var(--muted)]">
              More {cuisineLabel} restaurants in {cityLabel}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {similar.map((s) => {
                const entry = slugMap[s.id];
                if (!entry) return null;
                return (
                  <a key={s.id} href={restaurantUrl(entry)}
                    className="block p-3 border rounded-xl hover:border-orange-400 hover:bg-orange-50 transition group">
                    <div className="font-medium text-sm group-hover:text-orange-700 transition truncate">{s.name}</div>
                    <div className="text-xs text-[var(--muted)] mt-0.5">★{s.rating.toFixed(1)} · Trust {s.trust_score}</div>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {/* One engagement widget, deterministically picked per venue */}
        {widgetPick === 0 && <BangkokChallenge />}
        {widgetPick === 1 && <BangkokTip />}
        {widgetPick === 2 && (
          <div className="mt-4">
            <VersusVote
              question="When dining in Bangkok — what do you prefer?"
              a={{ id: "street-food", label: "Street food stalls", emoji: "🥢", desc: "Plastic stools, 50 baht, maximum flavour", url: "/restaurants/cuisine/street_food" }}
              b={{ id: "restaurant", label: "Sit-down restaurant", emoji: "🍽️", desc: "AC, menu, proper service — worth paying more", url: "/restaurants/cuisine/thai" }}
            />
          </div>
        )}

        {showAds && <AdSlot name="detailFoot" />}

        {/* Quiz CTA */}
        <div className="mt-4 p-4 rounded-2xl bg-orange-50 border border-orange-200 text-center">
          <div className="text-2xl mb-1">🎯</div>
          <div className="font-black mb-1">Not sure what to try next?</div>
          <div className="text-sm text-[var(--muted)] mb-3">Take our Bangkok traveler quiz for personalized picks.</div>
          <a href="/quiz" className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 transition">
            Take the quiz →
          </a>
        </div>
      </div>
    </>
  );
}
