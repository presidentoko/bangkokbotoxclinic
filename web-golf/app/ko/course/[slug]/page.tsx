// 한국어 골프장 상세. 대상과 원칙은 lib/koCourse.ts 머리말 참고.
import { notFound } from "next/navigation";
import { loadMasterDb, getRestaurantById } from "@/lib/data";
import { courseSlug, courseIdForSlug, coursePath } from "@/lib/courseSlug";
import {
  hasKoPage, koCoursePath, koAreaSlug, koAreaName, koFeeRow, koFeeAreas, hasPublishedFee,
  baht, koDate,
} from "@/lib/koCourse";
import { courseFacts } from "@/lib/providers";
import { BreadcrumbJsonLd, WebPageJsonLd } from "@/components/JsonLd";
import { UpdatedDate } from "@/components/Badges";
import { courseDataIso, ymd, fitTitle, fitDescription } from "@/lib/dataDate";
import type { Metadata } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.thailandgolfguide.com";

export const dynamicParams = false;

export async function generateStaticParams() {
  const db = await loadMasterDb();
  return db.restaurants.filter(hasKoPage).map((c) => ({ slug: courseSlug(c.id) }));
}

async function load(slug: string) {
  const db = await loadMasterDb();
  const id = courseIdForSlug(slug) ?? slug;
  const c = getRestaurantById(db.restaurants, id);
  if (!c || !hasKoPage(c)) return null;
  return { db, c };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const got = await load(slug);
  if (!got) return {};
  const { c } = got;
  const area = koAreaName(koAreaSlug(c));
  const fee = koFeeRow(c);
  const feeText = fee.weekday !== null
    ? `평일 그린피 ${baht(fee.weekday)}부터`
    : fee.weekend !== null ? `주말 그린피 ${baht(fee.weekend)}부터` : null;
  const title = fitTitle([`${c.name} 그린피·후기 — ${area} 골프장`, `${c.name} 그린피·후기`, c.name]);
  const description = fitDescription([
    `${area} ${c.name}`,
    feeText,
    c.rating ? `구글 평점 ★${c.rating} (리뷰 ${c.total_reviews.toLocaleString("en-US")}개)` : null,
    "예약 사이트별 그린피·캐디피·카트비를 나란히 비교합니다.",
  ].filter(Boolean).join(" · "));
  const ogTitle = typeof title === "string" ? title : title.absolute;
  return {
    title,
    description,
    alternates: {
      canonical: koCoursePath(c.id),
      languages: { "ko-KR": koCoursePath(c.id), "en-US": coursePath(c.id), "x-default": coursePath(c.id) },
    },
    openGraph: { title: ogTitle, description, locale: "ko_KR", url: `${SITE}${koCoursePath(c.id)}` },
  };
}

function Stars({ n }: { n: number }) {
  const full = Math.max(0, Math.min(5, Math.round(n)));
  return (
    <span aria-label={`별점 ${n}점`}>
      {"★".repeat(full)}
      <span className="text-[var(--border)]">{"★".repeat(5 - full)}</span>
    </span>
  );
}

export default async function KoCoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const got = await load(slug);
  if (!got) notFound();
  const { db, c } = got;

  const areaSlug = koAreaSlug(c);
  const area = koAreaName(areaSlug);
  const fee = koFeeRow(c);
  const facts = courseFacts(c.id);
  const checked = koDate(fee.scrapedAt);
  const priced = hasPublishedFee(c.id);
  const hub = koFeeAreas(db.restaurants).find((a) => a.slug === areaSlug);
  const dataDate = ymd(courseDataIso(db.generated_at, c.id));
  // 한 문장 답 — 이미 가진 값만. 없는 칸은 문장에서 뺀다.
  const answer =
    `${[area, c.district].filter(Boolean).join(" ")}에 있는 골프장 ${c.name}` +
    (c.rating && c.total_reviews
      ? ` — 구글 리뷰 ${c.total_reviews.toLocaleString("en-US")}개 기준 평점 ${c.rating.toFixed(1)}`
      : "") +
    (c.trust_score > 0 ? `${c.rating && c.total_reviews ? "," : " —"} Trust Score ${c.trust_score}` : "") +
    ".";
  const neighbours = (hub?.rows ?? []).filter((r) => r.course.id !== c.id).slice(0, 8);
  const koReviews = c.sample_reviews_ko ?? [];
  const lb = c.language_breakdown;
  const otherLang = (lb?.en ?? 0) + (lb?.th ?? 0) + (lb?.ja ?? 0) + (lb?.other ?? 0);
  const inclusions = [...new Set(fee.offers.flatMap((o) => o.inclusions))].slice(0, 5);

  const factRows = [
    facts?.holes ? ["홀", `${facts.holes}홀`] : null,
    facts?.par ? ["파", `파 ${facts.par}`] : null,
    facts?.length_yd ? ["전장", `${facts.length_yd.toLocaleString("en-US")}야드`] : null,
    facts?.designer ? ["설계", facts.designer] : null,
    facts?.opening_hours ? ["운영 시간", facts.opening_hours] : null,
  ].filter((x): x is [string, string] => x !== null);

  return (
    <div lang="ko" className="max-w-4xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/ko" className="hover:text-[var(--fg)]">한국어 홈</a>
        {hub && (
          <>
            <span className="mx-2">›</span>
            <a href={`/ko/green-fees/${areaSlug}`} className="hover:text-[var(--fg)]">{area} 그린피 비교</a>
          </>
        )}
        <span className="mx-2">›</span>
        <span>{c.name}</span>
      </nav>

      <header className="mb-6">
        <p className="text-sm text-emerald-700 font-semibold mb-1">
          {area}{c.district ? ` · ${c.district}` : ""}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">{c.name} 그린피·후기</h1>
        <p className="mb-1">
          {answer} <UpdatedDate date={dataDate} lang="ko" />
        </p>
        <p className="text-[var(--muted)]">
          {c.rating
            ? <>구글 평점 <Stars n={c.rating} /> {c.rating} · 리뷰 {c.total_reviews.toLocaleString("en-US")}개</>
            : "구글 평점 없음"}
          {" · "}
          <a href={coursePath(c.id)} className="underline hover:text-[var(--fg)]" hrefLang="en">English</a>
        </p>
      </header>

      {priced ? (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-1">예약 사이트별 그린피</h2>
          <p className="text-sm text-[var(--muted)] mb-3">
            1인 기준, 각 예약 사이트가 공개한 금액 그대로입니다. 추정하거나 환산한 숫자는 없고,
            대시(—)는 그 사이트가 금액을 밝히지 않았다는 뜻입니다.
            {checked ? ` ${checked} 확인.` : ""} 예약 전에 최종 금액을 다시 확인하세요.
          </p>
          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full text-sm">
              <thead className="text-[var(--muted)]">
                <tr>
                  <th className="text-left p-3">예약 사이트</th>
                  <th className="text-right p-3">평일</th>
                  <th className="text-right p-3">주말</th>
                  <th className="text-right p-3">캐디피</th>
                  <th className="text-right p-3">카트비</th>
                  <th className="p-3"><span className="sr-only">예약</span></th>
                </tr>
              </thead>
              <tbody>
                {fee.offers.map((o) => (
                  <tr key={o.provider} className="border-t border-[var(--border)]">
                    <td className="p-3 font-semibold">{o.providerLabel}</td>
                    <td className="p-3 text-right font-bold">{baht(o.weekday)}</td>
                    <td className="p-3 text-right font-bold">{baht(o.weekend)}</td>
                    <td className="p-3 text-right">{baht(o.caddy)}</td>
                    <td className="p-3 text-right">{baht(o.cart)}</td>
                    <td className="p-3 text-right">
                      <a
                        href={o.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow sponsored"
                        className="inline-block bg-emerald-700 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-emerald-800 whitespace-nowrap"
                      >
                        예약하기
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {inclusions.length > 0 && (
            <p className="text-xs text-[var(--muted)] mt-2">포함 사항(예약 사이트 원문): {inclusions.join(" / ")}</p>
          )}
          <p className="text-xs text-[var(--muted)] mt-2">캐디 팁은 그린피·캐디피와 별도로 캐디에게 직접 줍니다.</p>
        </section>
      ) : (
        <section className="mb-8 p-4 rounded-xl border border-[var(--border)] text-sm text-[var(--muted)]">
          우리가 확인하는 예약 사이트에는 {c.name}의 온라인 그린피가 없습니다. 골프장에 직접 문의하세요
          {c.phone ? <> — 전화 <a href={`tel:${c.phone.replace(/\s+/g, "")}`} className="underline">{c.phone}</a></> : null}.
        </section>
      )}

      {factRows.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-3">코스 정보</h2>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {factRows.map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-[var(--border)]">
                <dt className="text-xs text-[var(--muted)]">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-[var(--muted)] mt-2">예약 사이트에 게시된 코스 정보입니다.</p>
        </section>
      )}

      {koReviews.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-1">한국 골퍼 후기</h2>
          <p className="text-sm text-[var(--muted)] mb-3">구글 지도에 한국어로 남겨진 리뷰를 원문 그대로 옮겼습니다.</p>
          <div className="space-y-3">
            {koReviews.map((rv, i) => (
              <blockquote key={i} lang="ko" className="p-4 rounded-xl border border-[var(--border)]">
                <div className="text-sm text-amber-500 mb-1"><Stars n={rv.rating} /></div>
                <p className="text-sm leading-relaxed whitespace-pre-line">{rv.text}</p>
                {rv.author && <footer className="text-xs text-[var(--muted)] mt-2">— {rv.author}</footer>}
              </blockquote>
            ))}
          </div>
        </section>
      )}
      {otherLang > 0 && (
        <p className="text-sm text-[var(--muted)] mb-8">
          영어·태국어 등 다른 언어 리뷰는{" "}
          <a href={coursePath(c.id)} className="underline" hrefLang="en">영어 페이지</a>에서 원문으로 볼 수 있습니다.
        </p>
      )}

      {neighbours.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-1">{area} 다른 골프장 그린피</h2>
          <p className="text-sm text-[var(--muted)] mb-3">
            평일 최저가 순.{" "}
            <a href={`/ko/green-fees/${areaSlug}`} className="underline">{area} 전체 비교 보기 →</a>
          </p>
          <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {neighbours.map((r) => (
              <li key={r.course.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <a href={koCoursePath(r.course.id)} className="font-medium hover:text-emerald-700 hover:underline">
                  {r.course.name}
                </a>
                <span className="whitespace-nowrap text-[var(--muted)]">
                  평일 <b className="text-[var(--fg)]">{baht(r.weekday)}</b> · 주말 <b className="text-[var(--fg)]">{baht(r.weekend)}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <WebPageJsonLd url={koCoursePath(c.id)} name={`${c.name} 그린피·후기`} dateModified={dataDate} lang="ko" />
      <BreadcrumbJsonLd items={[
        { name: "한국어 홈", url: "/ko" },
        ...(hub ? [{ name: `${area} 그린피 비교`, url: `/ko/green-fees/${areaSlug}` }] : []),
        { name: c.name, url: koCoursePath(c.id) },
      ]} />
    </div>
  );
}
