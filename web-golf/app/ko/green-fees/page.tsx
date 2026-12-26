// 태국 골프장 그린피 한국어 비교표 — 방콕·파타야·후아힌·치앙마이.
// 숫자는 전부 예약 사이트(Golfdigg·ThaiGolfBooking)가 공개한 금액 그대로이고 추정·평균·환산이 없다.
// 공개되지 않은 값(시즌별 요금, 외국인 요금, 일부 캐디피·카트비)은 "확인 중"으로 둔다.
import { loadMasterDb } from "@/lib/data";
import { koFeeAreas, koFeeCompare, koCoursePath, hasKoPage, baht, koDate } from "@/lib/koCourse";
import { BreadcrumbJsonLd, ItemListJsonLd, WebPageJsonLd } from "@/components/JsonLd";
import { UpdatedDate } from "@/components/Badges";
import { ymd } from "@/lib/dataDate";
import { officialFee, type OfficialFee } from "@/lib/officialFees";
import type { Metadata } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.thailandgolfguide.com";

export async function generateMetadata(): Promise<Metadata> {
  const title = { absolute: "태국 골프장 그린피 비교표 2026 — 방콕·파타야·후아힌·치앙마이 | Thailand Golf Guide" };
  const description = "방콕·파타야·후아힌·치앙마이 골프장의 평일·주말 그린피, 캐디피, 카트비를 한 표에. 항목마다 출처와 확인일을 적었고 공개되지 않은 값은 '확인 중'으로 뒀습니다.";
  return {
    title,
    description,
    alternates: {
      canonical: "/ko/green-fees",
      languages: { "ko-KR": "/ko/green-fees", "en-US": "/price-compare", "x-default": "/price-compare" },
    },
    openGraph: { title: title.absolute, description, locale: "ko_KR", url: `${SITE}/ko/green-fees` },
  };
}

const PENDING = <span className="text-[var(--muted)]">확인 중</span>;
function Official({ f }: { f?: OfficialFee }) {
  if (!f) return PENDING;
  return (
    <span className="block text-xs text-left leading-snug">
      {f.value}{" "}
      <a href={f.sourceUrl} rel="nofollow noopener" target="_blank" className="underline text-[var(--muted)]">공식 출처 · {f.checkedDate}</a>
    </span>
  );
}

export default async function KoGreenFeesIndex() {
  const db = await loadMasterDb();
  const areas = koFeeCompare(db.restaurants).filter((a) => a.rows.length > 0);
  const detailSlugs = new Set(koFeeAreas(db.restaurants).map((x) => x.slug));
  const allRows = areas.flatMap((a) => a.rows);
  const dataDate = ymd(allRows.map((r) => r.scrapedAt ?? "").sort().at(-1) || null);
  const latest = koDate(allRows.map((r) => r.scrapedAt ?? "").sort().at(-1) || null);

  return (
    <div lang="ko" className="max-w-6xl mx-auto px-4 py-10">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/ko" className="hover:text-[var(--fg)]">한국어 홈</a>
        <span className="mx-2">›</span>
        <span>그린피 비교표</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">태국 골프장 그린피 비교표</h1>
        <p className="text-base text-[var(--muted)] max-w-3xl">
          방콕·파타야·후아힌·치앙마이 골프장 {allRows.length}곳의 1인 그린피, 캐디피, 카트비를 평일 최저가 순으로 정리했습니다.
          숫자는 예약 사이트가 자기 페이지에 공개한 금액 그대로이고, 줄마다 출처 사이트와 확인일을 적었습니다.
          공개되지 않은 값은 지어내지 않고 <strong>확인 중</strong>으로 뒀습니다. <UpdatedDate date={dataDate} lang="ko" />
        </p>
        <ul className="flex flex-wrap gap-2 mt-4 text-sm">
          {areas.map((a) => (
            <li key={a.slug}>
              <a href={`#${a.slug}`} className="inline-block px-3 py-1 rounded-full border border-[var(--border)] hover:border-emerald-500">
                {a.name} {a.rows.length}곳
              </a>
            </li>
          ))}
        </ul>
        {latest && <p className="text-xs text-[var(--muted)] mt-3">가격 수집 {latest}. 예약 전에 최종 금액을 다시 확인하세요.</p>}
      </header>

      {areas.map((a) => (
        <section key={a.slug} id={a.slug} className="mb-12 scroll-mt-20">
          <div className="flex items-baseline justify-between flex-wrap gap-2 mb-3">
            <h2 className="text-2xl font-bold">{a.name} 골프장 그린피</h2>
            {detailSlugs.has(a.slug) && (
              <a href={`/ko/green-fees/${a.slug}`} className="text-sm font-bold text-emerald-700 hover:underline">
                {a.name} 상세 비교 →
              </a>
            )}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[var(--border)]">
            <table className="w-full text-sm">
              <thead className="text-[var(--muted)]">
                <tr>
                  <th className="text-left p-3">골프장</th>
                  <th className="text-right p-3">평일</th>
                  <th className="text-right p-3">주말</th>
                  <th className="text-right p-3">캐디피</th>
                  <th className="text-right p-3">카트비</th>
                  <th className="text-left p-3">시즌별·외국인 요금</th>
                  <th className="text-left p-3">출처 · 확인일</th>
                </tr>
              </thead>
              <tbody>
                {a.rows.map((r) => {
                  const basis = r.offers.find((o) => o.weekday !== null && o.weekday === r.weekday) ?? r.offers[0];
                  return (
                    <tr key={r.course.id} className="border-t border-[var(--border)]">
                      <td className="p-3">
                        {hasKoPage(r.course) ? (
                          <a href={koCoursePath(r.course.id)} className="font-medium hover:text-emerald-700 hover:underline">{r.course.name}</a>
                        ) : (
                          <span className="font-medium">{r.course.name}</span>
                        )}
                      </td>
                      <td className="p-3 text-right font-bold">{r.weekday === null ? PENDING : baht(r.weekday)}</td>
                      <td className="p-3 text-right font-bold">{r.weekend === null ? PENDING : baht(r.weekend)}</td>
                      <td className="p-3 text-right">{r.caddy !== null ? baht(r.caddy) : <Official f={officialFee(r.course.name, "캐디피")} />}</td>
                      <td className="p-3 text-right">{r.cart !== null ? baht(r.cart) : <Official f={officialFee(r.course.name, "카트비")} />}</td>
                      <td className="p-3">
                        {(["시즌별 요금", "외국인 요금"] as const).map((k) => {
                          const f = officialFee(r.course.name, k);
                          return <div key={k} className="mb-1 last:mb-0"><span className="text-xs text-[var(--muted)]">{k}: </span>{f ? <Official f={f} /> : PENDING}</div>;
                        })}
                      </td>
                      <td className="p-3 text-xs text-[var(--muted)]">
                        {r.offers.map((o) => (
                          <span key={o.provider} className="block">
                            <a href={o.url} rel="nofollow sponsored noopener" target="_blank" className="underline hover:text-[var(--fg)]">{o.providerLabel}</a>
                            {" · "}{ymd(o.scrapedAt)}
                          </span>
                        ))}
                        {basis && r.offers.length > 1 && <span className="block">최저가: {basis.providerLabel}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-[var(--border)] p-5 mb-10 text-sm leading-relaxed">
        <h2 className="text-lg font-bold mb-2">이 표 보는 법</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>평일·주말 금액은 해당 골프장을 올린 예약 사이트 중 가장 낮은 값이고, 캐디피·카트비는 평일 최저가를 낸 사이트가 밝힌 값입니다. 사이트마다 항목이 달라서 섞지 않았습니다.</li>
          <li>금액은 태국 바트(฿)이고 환율 환산은 하지 않았습니다. 캐디 팁은 별도입니다.</li>
          <li><strong>공식 출처</strong> 표시가 붙은 값은 골프장 공식 홈페이지에서 확인일에 직접 읽은 값입니다(예약 사이트 값과 섞지 않았습니다). 공식 요금표를 찾지 못했거나 공개되지 않은 칸은 <strong>확인 중</strong>으로 두고, 확인되는 대로 채웁니다.</li>
          <li>그린피에 캐디·카트가 포함되는지는 골프장마다 다르므로 예약 사이트 상세에서 포함 내역을 확인하세요.</li>
        </ul>
      </section>

      <WebPageJsonLd url="/ko/green-fees" name="태국 골프장 그린피 비교표" dateModified={dataDate} lang="ko" />
      <ItemListJsonLd
        name="태국 골프장 그린피 비교표"
        items={areas.map((a) => ({ name: `${a.name} 골프장 그린피`, url: `/ko/green-fees#${a.slug}` }))}
      />
      <BreadcrumbJsonLd items={[
        { name: "한국어 홈", url: "/ko" },
        { name: "그린피 비교표", url: "/ko/green-fees" },
      ]} />
    </div>
  );
}
