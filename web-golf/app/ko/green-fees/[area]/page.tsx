// 지역별 골프장 그린피 비교(한국어). "파타야 골프장 그린피 비교"를 한국어로 검색하면
// 여행사 상품 페이지만 나온다 — 코스별 실제 그린피를 한 표에 놓는 페이지.
// 표의 숫자는 전부 예약 사이트가 공개한 금액이고(lib/providers), 없으면 대시다.
import { notFound } from "next/navigation";
import { loadMasterDb } from "@/lib/data";
import { koFeeAreas, koCoursePath, baht, koDate } from "@/lib/koCourse";
import { BreadcrumbJsonLd, ItemListJsonLd, WebPageJsonLd } from "@/components/JsonLd";
import { UpdatedDate } from "@/components/Badges";
import { ymd, fitTitle, fitDescription } from "@/lib/dataDate";
import type { Metadata } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.thailandgolfguide.com";

export const dynamicParams = false;

export async function generateStaticParams() {
  const db = await loadMasterDb();
  return koFeeAreas(db.restaurants).map((a) => ({ area: a.slug }));
}

async function load(slug: string) {
  const db = await loadMasterDb();
  return koFeeAreas(db.restaurants).find((a) => a.slug === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const { area } = await params;
  const a = await load(area);
  if (!a) return {};
  const cheapest = a.rows.find((r) => r.weekday !== null);
  const title = fitTitle([`${a.name} 골프장 그린피 비교 — ${a.rows.length}곳 실제 가격`, `${a.name} 골프장 그린피 비교`]);
  const ogTitle = typeof title === "string" ? title : title.absolute;
  const description = fitDescription(`${a.name} 골프장 ${a.rows.length}곳의 평일·주말 그린피, 캐디피, 카트비를 예약 사이트 공개가 그대로 비교합니다.`
    + (cheapest ? ` 평일 최저 ${baht(cheapest.weekday)} (${cheapest.course.name}).` : ""));
  return {
    title,
    description,
    alternates: {
      canonical: `/ko/green-fees/${a.slug}`,
      languages: { "ko-KR": `/ko/green-fees/${a.slug}`, "en-US": `/green-fees/${a.slug}`, "x-default": `/green-fees/${a.slug}` },
    },
    openGraph: { title: ogTitle, description, locale: "ko_KR", url: `${SITE}/ko/green-fees/${a.slug}` },
  };
}

export default async function KoGreenFeesPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  const a = await load(area);
  if (!a) notFound();

  const withWeekday = a.rows.filter((r) => r.weekday !== null);
  const latest = koDate(a.rows.map((r) => r.scrapedAt ?? "").sort().at(-1) || null);
  const dataDate = ymd(a.rows.map((r) => r.scrapedAt ?? "").sort().at(-1) || null);
  const premiums = a.rows
    .filter((r) => r.weekday !== null && r.weekend !== null && r.weekday > 0)
    .map((r) => (r.weekend! - r.weekday!) / r.weekday!)
    .sort((x, y) => x - y);
  const medianPremium = premiums.length >= 3 ? Math.round(premiums[Math.floor(premiums.length / 2)] * 100) : null;

  return (
    <div lang="ko" className="max-w-5xl mx-auto px-4 py-10">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/ko" className="hover:text-[var(--fg)]">한국어 홈</a>
        <span className="mx-2">›</span>
        <a href="/ko/green-fees" className="hover:text-[var(--fg)]">그린피 비교표</a>
        <span className="mx-2">›</span>
        <span>{a.name} 그린피 비교</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">{a.name} 골프장 그린피 비교</h1>
        <p className="text-base text-[var(--muted)] max-w-2xl">
          {a.name} 골프장 {a.rows.length}곳의 1인 그린피를 평일 최저가 순으로 정리했습니다. 숫자는 전부 예약
          사이트가 공개한 금액 그대로이고, 대시(—)는 그 금액이 공개되지 않았다는 뜻입니다.
          {medianPremium !== null && medianPremium > 0
            ? ` 평일과 주말 가격이 둘 다 나온 곳만 보면 주말이 중간값 기준 ${medianPremium}% 비쌉니다.`
            : ""}{" "}
          <UpdatedDate date={dataDate} lang="ko" />
        </p>
        {latest && <p className="text-xs text-[var(--muted)] mt-2">{latest} 확인. 예약 전에 최종 금액을 다시 확인하세요.</p>}
      </header>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] mb-6">
        <table className="w-full text-sm">
          <thead className="text-[var(--muted)]">
            <tr>
              <th className="text-left p-3">골프장</th>
              <th className="text-right p-3">평일</th>
              <th className="text-right p-3">주말</th>
              <th className="text-right p-3">캐디피</th>
              <th className="text-right p-3">카트비</th>
              <th className="text-right p-3">평점</th>
            </tr>
          </thead>
          <tbody>
            {a.rows.map((r) => (
              <tr key={r.course.id} className="border-t border-[var(--border)]">
                <td className="p-3">
                  <a href={koCoursePath(r.course.id)} className="font-medium hover:text-emerald-700 hover:underline">
                    {r.course.name}
                  </a>
                  {r.offers.length > 1 && (
                    <span className="block text-[11px] text-[var(--muted)]">예약 사이트 {r.offers.length}곳 비교</span>
                  )}
                </td>
                <td className="p-3 text-right font-bold">{baht(r.weekday)}</td>
                <td className="p-3 text-right font-bold">{baht(r.weekend)}</td>
                <td className="p-3 text-right">{baht(r.caddy)}</td>
                <td className="p-3 text-right">{baht(r.cart)}</td>
                <td className="p-3 text-right text-[var(--muted)]">{r.course.rating ? `★${r.course.rating}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--muted)] mb-10">
        평일·주말은 예약 사이트들 중 가장 낮은 금액이고, 캐디피·카트비는 평일 최저가를 낸 사이트가 밝힌 금액입니다.
        캐디 팁은 별도입니다. 골프장별 예약 사이트 비교는 각 골프장 페이지에 있습니다.
      </p>

      <WebPageJsonLd url={`/ko/green-fees/${a.slug}`} name={`${a.name} 골프장 그린피 비교`} dateModified={dataDate} lang="ko" />
      <ItemListJsonLd
        name={`${a.name} 골프장 그린피 비교`}
        items={withWeekday.slice(0, 20).map((r) => ({ name: r.course.name, url: koCoursePath(r.course.id) }))}
      />
      <BreadcrumbJsonLd items={[
        { name: "한국어 홈", url: "/ko" },
        { name: "그린피 비교표", url: "/ko/green-fees" },
        { name: `${a.name} 그린피 비교`, url: `/ko/green-fees/${a.slug}` },
      ]} />
    </div>
  );
}
