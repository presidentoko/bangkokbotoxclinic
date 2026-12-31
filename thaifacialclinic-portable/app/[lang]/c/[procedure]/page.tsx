import type { Metadata } from "next";
import { PROC_MAP } from "@/lib/procedures";
import { notFound } from "next/navigation";
import Link from "next/link";
import { loadClinics } from "@/lib/data";
import { SITE, SUPPORTED_LANGS } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import Header from "@/components/Header";
import { hairPriceHint } from "@/lib/hairPrices";
import ClinicCard from "@/components/ClinicCard";
import { findGuide, PROC_TO_GUIDES } from "@/lib/guides";
import { PROCEDURE_FAQS } from "@/lib/faq";

export const dynamic = "force-static";
export const dynamicParams = false;


// 2026-09-30: 태국어 제목.
//
// GSC 상위 쿼리 5개 중 2개가 태국어인데(คลินิคปลูกผม fue 3,004 노출,
// คลินิกปลูกผม 2,492) 제목이 영어라 태국어 검색자가 영어 제목을 본다.
// 어휘는 지어내지 않았다 — "ปลูกผม"(모발이식)는 GSC 쿼리 자체에서 왔고,
// "คลินิก"·"รีวิวจริง" 는 lib/i18n.ts 에 이미 있는 번역이다.
// FUE/DHI/FUT/PRP/SMP 는 태국어 문맥에서도 영문 약어 그대로 쓴다.
const PROC_TH: Record<string, string> = {
  "fue": "ปลูกผม FUE",
  "dhi": "ปลูกผม DHI",
  "fut": "ปลูกผม FUT",
  "prp": "PRP รักษาผมร่วง",
  "smp": "SMP สักหนังศีรษะ",
  "stem-cell": "สเต็มเซลล์รักษาผมร่วง",
  "eyebrow": "ปลูกคิ้ว",
  "beard": "ปลูกหนวดเครา",
  "scalp-care": "ดูแลหนังศีรษะ",
};

export function generateStaticParams() {
  return SUPPORTED_LANGS.flatMap((lang) =>
    Object.keys(PROC_MAP).map((procedure) => ({ lang, procedure }))
  );
}

export async function generateMetadata({ params }: { params: Promise<{ lang: Lang; procedure: string }> }): Promise<Metadata> {
  const { lang, procedure } = await params;
  const proc = PROC_MAP[procedure];
  if (!proc) return {};
  const url = `${SITE.origin}/${lang}/c/${procedure}/`;
  // th 만 자기 canonical 을 갖는다. 태국어 쿼리에 실측 수요가 있고(노출 5,496)
  // 제목·설명이 실제로 태국어라서다. ar/zh/ko 는 본문·제목이 영어 그대로라
  // 계속 en 으로 통합한다 — 번역 없는 로케일을 색인시키면 중복만 늘어난다.
  const ownCanonical = lang === "en" || lang === "th";
  const canonicalUrl = ownCanonical ? url : `${SITE.origin}/en/c/${procedure}/`;
  const { clinics: allClinics } = loadClinics();
  const count = allClinics.filter((c) =>
    c.procedures.some((p) => proc.match.test(p)) || proc.match.test(c.category) || proc.match.test(c.name)
  ).length;
  const thName = PROC_TH[procedure];
  const isTh = lang === "th" && !!thName;
  const title = isTh
    ? `${thName} ในไทย — เปรียบเทียบ ${count} คลินิกจากรีวิวจริง`
    // 2026-12-31: 레이아웃 template 이 브랜드를 붙여 90자+로 잘렸다 → absolute, 60자 안. 몰티즈 통과(12/30).
    : `${proc.name} Thailand — ${count} Clinics Compared by Reviews`;
  const description = isTh
    ? `เปรียบเทียบคลินิก${thName} ${count} แห่งในกรุงเทพฯ และทั่วไทย จัดอันดับด้วยคะแนนความน่าเชื่อถือจากรีวิว Google จริงของแต่ละคลินิก`
    : `Compare ${count} clinics offering ${proc.name} in Bangkok and Thailand, ranked by Trust Score from Google reviews. Results vary by person; ask the clinic.`;
  return {
    title: isTh ? title : { absolute: title },
    description,
    // 2026-12-29 애드센스 준비: 클리닉 3곳 미만 시술 페이지(빈 목록)는 noindex — city 페이지·사이트맵과 같은 기준.
    ...(count < 3 ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
      // 두 로케일이 각자 색인되므로 서로를 가리키는 클러스터가 필요하다.
      ...(ownCanonical
        ? {
            languages: {
              en: `${SITE.origin}/en/c/${procedure}/`,
              th: `${SITE.origin}/th/c/${procedure}/`,
              "x-default": `${SITE.origin}/en/c/${procedure}/`,
            },
          }
        : {}),
    },
    openGraph: {
      // 2026-09-02: siteName 은 페이지마다 다시 넣어야 한다. Next 메타데이터는
      // openGraph 를 객체 단위로 교체하므로, 루트 layout 에 siteName 이 있어도
      // 페이지가 openGraph 를 정의하는 순간 통째로 사라진다. 실측: 라이브
      // og:site_name 태그가 아예 없었다.
      siteName: SITE.name,
      title: isTh ? `${thName} กรุงเทพฯ — ${count} คลินิก` : `${proc.name} in Bangkok — ${count} Clinics`,
      description: `${count} clinics${hairPriceHint(procedure, lang) ? ` · ${hairPriceHint(procedure, lang)}` : ""} · Trust Score ranked from real patient reviews.`,
      url,
    },
  };
}

export default async function ProcedurePage({
  params,
}: {
  params: Promise<{ lang: Lang; procedure: string }>;
}) {
  const { lang, procedure } = await params;
  const proc = PROC_MAP[procedure];
  if (!proc) notFound();
  const { clinics } = loadClinics();
  const list = clinics.filter((c) =>
    c.procedures.some((p) => proc.match.test(p)) || proc.match.test(c.category) || proc.match.test(c.name)
  );

  // Sort by trust desc
  const sorted = [...list].sort((a, b) => b.trust_score - a.trust_score);

  const relatedGuides = (PROC_TO_GUIDES[procedure] ?? [])
    .map((slug) => findGuide(slug))
    .filter((g): g is NonNullable<typeof g> => g !== undefined);

  const faqs = PROCEDURE_FAQS[procedure] ?? [];
  const pageUrl = `${SITE.origin}/${lang}/c/${procedure}/`;

  const faqSchema = faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  } : null;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.origin}/${lang}/` },
      { "@type": "ListItem", position: 2, name: proc.name, item: pageUrl },
    ],
  };

  const itemListSchema = sorted.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${proc.name} Clinics in Bangkok`,
    description: `Top-ranked ${proc.name} clinics in Bangkok by Trust Score`,
    numberOfItems: sorted.length,
    itemListElement: sorted.slice(0, 20).map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "MedicalBusiness",
        name: c.name,
        url: `${SITE.origin}/${lang}/clinic/${c.slug}/`,
      },
    })),
  } : null;

  return (
    <>
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      {itemListSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />}
      <div className="mx-auto max-w-6xl px-4 pb-20">
        <Header lang={lang} />
        <main className="space-y-10">
          <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-900 to-navy-950 px-6 py-10 text-white sm:px-10 sm:py-14">
            <div className="absolute inset-0 opacity-30 bg-grid" aria-hidden />
            <div className="blob -top-20 -right-20 h-72 w-72 bg-gold-500/30" aria-hidden />
            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-gold-300">
                <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
                {sorted.length} hair transplant clinics
              </div>
              <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tighter-display sm:text-5xl lg:text-6xl">
                {proc.name}<br />
                <span className="text-gold-300">in Bangkok</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-100 sm:text-lg">
                {sorted.length} clinics · Sorted by Trust Score from each clinic&apos;s own Google reviews.
              </p>
            </div>
          </header>

          {lang === "en" && sorted.length >= 3 && (
            <section id="answer" className="rounded-2xl border p-6 sm:p-8" style={{ borderColor: "rgb(var(--border))" }}>
              <h2 className="font-display text-2xl font-bold tracking-tighter-display">
                Which {proc.name} clinics have the strongest Google reviews?
              </h2>
              <p className="mt-3 text-sm leading-relaxed">
                Of the {sorted.length} clinics listed here, the highest Trust Scores are{" "}
                {sorted.slice(0, 3).map((c, i) => (
                  <span key={c.id}>
                    {i > 0 ? (i === 2 ? ", and " : ", ") : ""}
                    <Link href={`/${lang}/clinic/${c.slug}/`} className="font-semibold underline">{c.name}</Link>
                    {" "}({c.trust_score}{c.rating != null && c.review_count != null ? `, ★${c.rating} from ${c.review_count} Google reviews` : ""})
                  </span>
                ))}
                . Trust Score (0–100) combines each clinic&apos;s own Google rating with how many reviews back it up. It is an independent ranking, not an endorsement or a guarantee of results; read recent reviews and ask the clinic for a written quote.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b" style={{ borderColor: "rgb(var(--border))" }}>
                      <th className="py-2 pr-3 font-semibold">Clinic</th>
                      <th className="py-2 pr-3 font-semibold">Trust</th>
                      <th className="py-2 pr-3 font-semibold">Google rating</th>
                      <th className="py-2 font-semibold">Reviews</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.slice(0, 5).map((c) => (
                      <tr key={c.id} className="border-b" style={{ borderColor: "rgb(var(--border))" }}>
                        <td className="py-2 pr-3"><Link href={`/${lang}/clinic/${c.slug}/`} className="underline">{c.name}</Link></td>
                        <td className="py-2 pr-3">{c.trust_score}</td>
                        <td className="py-2 pr-3">{c.rating != null ? `★${c.rating}` : "—"}</td>
                        <td className="py-2">{c.review_count ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs muted">Source: each clinic&apos;s public Google rating and review count as collected for this site; counts change over time.</p>
            </section>
          )}

          {sorted.length === 0 ? (
            <div className="rounded-2xl border border-dashed py-20 text-center" style={{ borderColor: "rgb(var(--border))" }}>
              <p className="text-base font-semibold">No clinics matched</p>
              <p className="mt-1 text-sm muted">Try a different procedure.</p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {sorted.map((c) => <ClinicCard key={c.id} c={c} lang={lang} />)}
            </div>
          )}

          {relatedGuides.length > 0 && (
            <section>
              <h2 className="font-display text-2xl font-bold tracking-tighter-display mb-4">{proc.name} guides</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {relatedGuides.map((g) => (
                  <Link key={g.slug} href={`/${lang}/guide/${g.slug}/`} className="card card-hover p-4">
                    <div className="font-display text-base font-bold leading-tight">📖 {g.title}</div>
                    <div className="mt-1 text-xs muted line-clamp-2">{g.intro}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {faqs.length > 0 && (
            <section id="faq" className="rounded-2xl border p-6 sm:p-8" style={{ borderColor: "rgb(var(--border))" }}>
              <h2 className="font-display text-2xl font-bold tracking-tighter-display mb-6">Frequently asked about {proc.name}</h2>
              <dl className="space-y-6">
                {faqs.map((f) => (
                  <div key={f.q}>
                    <dt className="font-semibold text-[rgb(var(--fg))]">{f.q}</dt>
                    <dd className="mt-2 text-sm leading-relaxed muted">{f.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </main>
      </div>
    </>
  );
}
