import { notFound, permanentRedirect } from "next/navigation";
import { loadMasterDb, filterByDistrict } from "@/lib/data";
import { RestaurantCard } from "@/components/RestaurantCard";
import { CompactCourseList } from "@/components/CompactCourseList";
import { BreadcrumbJsonLd, ItemListJsonLd, WebPageJsonLd } from "@/components/JsonLd";
import { UpdatedDate } from "@/components/Badges";
import { ymd, fitTitle } from "@/lib/dataDate";
import { AffiliateInline, AdSlot } from "@/components/AffiliateSlot";
import { sortWithSponsored } from "@/lib/sponsored";
import { indexableDistricts, retiredDistricts, allDistricts } from "@/lib/crawlGate";
import type { Metadata } from "next";
import { coursePath } from "@/lib/courseSlug";

export const revalidate = 604800; // 7 days

// 카드로 렌더할 개수. 나머지는 경량 목록으로 링크만 유지한다.
const CARD_COUNT = 24;

// district_counts 의 모든 지역을 아래 generateStaticParams 가 열거한다 — sitemap 도 같은 소스.
// false = 봇/스캐너 probe(/d/wp-admin 류)가 즉시 404, on-demand 렌더도 ISR write 도 없음.
export const dynamicParams = false;

function districtFromSlug(slug: string, all: string[]): string | null {
  const target = slug.toLowerCase();
  return all.find((d) => d.toLowerCase().replace(/\s+/g, "-") === target) ?? null;
}

// sitemap 과 반드시 같은 게이트를 써야 한다 — 어긋나면 sitemap 이 404 를 가리키거나,
// 반대로 발행됐는데 아무도 모르는 페이지가 크롤 예산만 먹는다.
export async function generateStaticParams() {
  const db = await (await import("@/lib/data")).loadMasterDb();
  const districts = allDistricts(db.district_counts);
  return [
    ...indexableDistricts(db.restaurants, districts).map((d) => ({ district: d.slug })),
    // 게이트에 걸려 내려간 지역도 열거한다 — 렌더 대신 상위 도시로 308 하는 스텁으로 prerender 된다.
    ...retiredDistricts(db.restaurants, districts, Object.keys(db.city_counts)).map((d) => ({ district: d.slug })),
  ];
}

async function redirectIfRetired(slug: string): Promise<void> {
  const db = await loadMasterDb();
  const hit = retiredDistricts(db.restaurants, allDistricts(db.district_counts), Object.keys(db.city_counts))
    .find((d) => d.slug === slug);
  if (hit) permanentRedirect(hit.destination);
}

export async function generateMetadata(
  { params }: { params: Promise<{ district: string }> }
): Promise<Metadata> {
  const { district } = await params;
  await redirectIfRetired(district);
  const db = await loadMasterDb();
  const allDistricts = Array.from(new Set(
    Object.keys(db.district_counts).map((k) => k.split("/")[1])
  ));
  const districtName = districtFromSlug(district, allDistricts) ?? district;
  return {
    title: fitTitle([`Golf Courses in ${districtName}`, `${districtName} Golf`]),
    description: `Golf courses, driving ranges, and country clubs in ${districtName} with verified Google review analysis and Trust Scores.`,
    alternates: { canonical: `/d/${district}` },
  };
}

export default async function DistrictPage(
  { params }: { params: Promise<{ district: string }> }
) {
  const { district } = await params;
  await redirectIfRetired(district);
  const db = await loadMasterDb();
  const allDistricts = Array.from(new Set(
    Object.keys(db.district_counts).map((k) => k.split("/")[1])
  ));
  const districtName = districtFromSlug(district, allDistricts);
  if (!districtName) notFound();

  const filtered = sortWithSponsored(filterByDistrict(db.restaurants, districtName));

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>{districtName}</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
        Golf Courses in {districtName}
      </h1>
      <p className="text-[var(--muted)] mb-8">
        {filtered.length} courses across all types in {districtName}.{" "}
        <UpdatedDate date={ymd(db.generated_at)} />
      </p>

      <div className="grid gap-3">
        {filtered.slice(0, 10).map((r, i) => (
          <RestaurantCard key={r.id} r={r} rank={i + 1} />
        ))}
      </div>
      <AffiliateInline district={districtName} />
      <AdSlot slot="district-mid" />
      <div className="grid gap-3 mt-3">
        {filtered.slice(10, CARD_COUNT).map((r, i) => (
          <RestaurantCard key={r.id} r={r} rank={i + 11} />
        ))}
      </div>
      {filtered.length > CARD_COUNT && (
        <div className="mt-10">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)] mb-1">
            Every other course in {districtName}
          </h3>
          <p className="text-xs text-[var(--muted)] mb-2">
            {filtered.length - CARD_COUNT} more, same Trust Score ranking.
          </p>
          <CompactCourseList courses={filtered.slice(CARD_COUNT)} startRank={CARD_COUNT + 1} />
        </div>
      )}

      <WebPageJsonLd url={`/d/${district}`} name={`Golf Courses in ${districtName}`} dateModified={ymd(db.generated_at)} />
      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: districtName, url: `/d/${district}` },
      ]} />
      <ItemListJsonLd
        name={`Golf Courses in ${districtName}`}
        items={filtered.slice(0, 20).map((r) => ({ name: r.name, url: `${coursePath(r.id)}` }))}
      />
    </div>
  );
}
