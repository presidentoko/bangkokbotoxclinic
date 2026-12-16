import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, SITE, ogLocale } from "@/lib/site";
import { getAllPlaces } from "@/lib/data";
import { isRelevantCategory } from "@/lib/categories";
import { isIndexablePlace } from "@/lib/indexing";
import { distanceKm } from "@/lib/geo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Faq } from "@/components/Faq";

// 2026-12-17: GSC 검색어 'massage near suvarnabhumi airport' / 'foot massage bangkok airport'
// (검색어기회_2026-12-04 #6·#7) 에 맞는 페이지가 없었다. 우리 수집 데이터의 좌표로
// 공항 터미널에서 직선거리를 계산해 보여줄 뿐, 영업시간·픽업·가격 등 데이터에 없는 말은 하지 않는다.
// 영어 전용 (th/ko 번역본은 만들지 않음 → generateStaticParams 가 en 만).
const AIRPORT = { lat: 13.69, lng: 100.7501 }; // Suvarnabhumi Airport (BKK) 터미널 부근
const RADIUS_KM = 8;
const MIN_REVIEWS = 50;

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ lang: "en" }];
}

function nearby() {
  return getAllPlaces()
    .map(({ place }) => place)
    .filter(
      (p) =>
        p.lat != null &&
        p.lng != null &&
        p.rating != null &&
        p.reviewCount >= MIN_REVIEWS &&
        isRelevantCategory(p.primaryType) &&
        isIndexablePlace(p),
    )
    .map((p) => ({ p, km: distanceKm(AIRPORT, { lat: p.lat as number, lng: p.lng as number }) }))
    .filter((x) => x.km <= RADIUS_KM)
    .sort((a, b) => a.km - b.km);
}

const TITLE = "Massage near Suvarnabhumi Airport (BKK): places within 8 km, by distance & rating";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== "en") return {};
  const list = nearby();
  const description = `${list.length} massage and spa places within ${RADIUS_KM} km of Suvarnabhumi Airport (BKK), sorted by straight-line distance, with Google rating and review count for each. Only places with ${MIN_REVIEWS}+ reviews.`;
  return {
    title: `${TITLE} — ${SITE.name}`,
    description,
    alternates: { canonical: `/en/near/suvarnabhumi-airport` },
    openGraph: {
      url: `${SITE.origin}/en/near/suvarnabhumi-airport`,
      siteName: SITE.name,
      locale: ogLocale("en"),
      type: "website",
      images: [`${SITE.origin}/opengraph-image`],
    },
  };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang) || lang !== "en") notFound();
  const list = nearby();
  if (list.length === 0) notFound();
  const within4 = list.filter((x) => x.km <= 4);
  const top = [...list].sort((a, b) => (b.p.rating! - a.p.rating!) || b.p.reviewCount - a.p.reviewCount)[0];
  const closest = list[0];

  const faq = [
    {
      q: "Where can I get a massage near Suvarnabhumi Airport?",
      a: `In our data, ${list.length} massage and spa places with ${MIN_REVIEWS}+ Google reviews sit within ${RADIUS_KM} km (straight line) of the airport; ${within4.length} are within 4 km. The closest is ${closest.p.name}, about ${closest.km.toFixed(1)} km away (rated ${closest.p.rating} from ${closest.p.reviewCount.toLocaleString()} reviews).`,
    },
    {
      q: "Which massage place near the airport is rated highest?",
      a: `Among these ${list.length} places, ${top.p.name} has the highest Google rating (${top.p.rating}, ${top.p.reviewCount.toLocaleString()} reviews), about ${list.find((x) => x.p.id === top.p.id)!.km.toFixed(1)} km from the airport. Ratings and review counts are the Google Maps figures we collected, not our own scores.`,
    },
    {
      q: "How are the distances measured?",
      a: "Distances are straight-line (as the crow flies) from the Suvarnabhumi terminal area to each place's Google Maps coordinates. Travel time by road is longer and depends on traffic, so check the route before you go.",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-12 sm:py-14">
      <Breadcrumbs
        items={[
          { name: "Home", href: `/en` },
          { name: "Suvarnabhumi Airport massage", href: `/en/near/suvarnabhumi-airport` },
        ]}
      />
      <h1 className="font-display italic font-semibold text-3xl sm:text-4xl tracking-tight mb-4">{TITLE}</h1>
      <p className="text-muted leading-relaxed max-w-2xl mb-8">
        {list.length} massage and spa places with {MIN_REVIEWS}+ Google reviews lie within {RADIUS_KM} km of
        Suvarnabhumi Airport (BKK). The list below is sorted from the closest, using straight-line distance from the
        terminal area. Rating and review count are Google Maps figures; open each place to read what its reviewers
        mention.
      </p>
      <div className="overflow-x-auto mb-10">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-border">
              <th className="py-2 pr-3">Place</th>
              <th className="py-2 pr-3">Distance</th>
              <th className="py-2 pr-3">Rating</th>
              <th className="py-2 pr-3">Reviews</th>
              <th className="py-2">Address</th>
            </tr>
          </thead>
          <tbody>
            {list.map(({ p, km }) => (
              <tr key={p.id} className="border-b border-border align-top">
                <td className="py-2 pr-3 font-semibold">
                  <Link href={`/en/place/${p.id}`} className="text-accent hover:underline">
                    {p.name}
                  </Link>
                </td>
                <td className="py-2 pr-3 whitespace-nowrap">{km.toFixed(1)} km</td>
                <td className="py-2 pr-3">{p.rating}</td>
                <td className="py-2 pr-3">{p.reviewCount.toLocaleString()}</td>
                <td className="py-2 text-muted">{p.address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Faq title="Massage near the airport: quick answers" items={faq} />
    </div>
  );
}
