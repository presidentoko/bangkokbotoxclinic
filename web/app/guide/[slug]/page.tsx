import { notFound } from "next/navigation";
import { GUIDES, findGuide, proceduresForGuide, guidesForFocus } from "@/lib/guides";
import { BreadcrumbJsonLd, FaqJsonLd, HowToJsonLd } from "@/components/JsonLd";
import { AffiliateInline } from "@/components/AffiliateSlot";
import { loadMasterDb, topByTrust } from "@/lib/data";
import { ClinicCard } from "@/components/ClinicCard";
import { applySiteFilter, getSiteConfig, getSiteUrl, FOCUS_VALID } from "@/lib/site";
import type { Metadata } from "next";

const SITE = getSiteUrl();

// 봇 쓰레기 param(/d/wp-login.php 등)의 온디맨드 렌더+캐시 write 차단
// (Hobby ISR Writes 한도 누수, 2026-07-11 감사). GSP가 링크 공간 전체 커버.
export const dynamicParams = false;

export async function generateStaticParams() {
  // focus 태그 있는 가이드(예: 덴탈)는 그 사이트에서만 — 안 그러면 보톡스
  // 도메인에 덴탈 가이드가 색인되는 크로스도메인 중복 콘텐츠 발생
  // (2026-07-17 감사). 태그 없는 general 가이드는 guidesForFocus 가 항상 포함.
  const cfg = getSiteConfig();
  return guidesForFocus(cfg.focus).map((g) => ({ slug: g.slug }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const cfg = getSiteConfig();
  const { slug } = await params;
  const g = findGuide(slug);
  if (!g) return { title: "Guide not found" };
  return {
    title: g.metaTitle,
    description: g.metaDescription,
    alternates: { canonical: `/guide/${slug}` },
    openGraph: {
      // 2026-09-02: 페이지가 openGraph 를 정의하면 루트 layout 의 siteName 이
      // 통째로 사라진다(Next 는 객체 단위 교체). 실측: og:site_name 태그 부재.
      siteName: cfg.brand,
      type: "article",
      title: g.title,
      description: g.metaDescription,
      publishedTime: g.updated,
      modifiedTime: g.updated,
    },
  };
}

export default async function GuidePage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const g = findGuide(slug);
  if (!g) notFound();

  const cfg = getSiteConfig();
  const db = await loadMasterDb();
  const focused = applySiteFilter(db.clinics, cfg);
  const featured = topByTrust(focused, 3);
  // related 도 이 사이트 focus 안 가이드만 — generateStaticParams 가 focus 밖 가이드를
  // 만들지 않으므로(dynamicParams=false) 걸러내지 않으면 404 링크가 된다(GSC 12/28).
  const allowedSlugs = new Set(guidesForFocus(cfg.focus).map((x) => x.slug));
  const related = (g.related ?? []).map((s) => findGuide(s)).filter((r) => r && allowedSlugs.has(r.slug));

  const PROC_LABELS: Record<string, string> = {
    implants:  "Dental Implants",
    veneers:   "Dental Veneers",
    whitening: "Teeth Whitening",
    botox:     "Botox",
    filler:    "Dermal Fillers",
    hifu:      "HIFU Skin Lifting",
    hair:      "Hair Transplant",
  };
  // 2026-08-14 감사: /city/[city]/[procedure] 는 이 사이트 focus 안 시술만
  // 프리렌더한다(dynamicParams=false, 그쪽 generateStaticParams 참조). 가이드가
  // focus 밖 시술 태그를 달고 있으면(예: botox 사이트의 korean-medical-tourism
  // 가이드가 hair 태그) 존재하지 않는 /city/bangkok/hair-transplant 로 링크돼
  // 404 였다 — 같은 FOCUS_VALID 기준으로 거른다. 키가 서로 다른 표기임에 주의:
  // procedure 키 "hair-transplant"(하이픈) ↔ category "hair_transplant"(언더스코어).
  const PROC_CATEGORY: Record<string, string> = {
    implants: "dental", veneers: "dental", whitening: "dental",
    botox: "botox", filler: "filler", hifu: "hifu",
    "hair-transplant": "hair_transplant",
  };
  const guideFocusValid = FOCUS_VALID[cfg.focus];
  const procedureLinks = proceduresForGuide(g)
    .filter((proc) => !guideFocusValid || guideFocusValid.has(PROC_CATEGORY[proc] ?? proc))
    .map((proc) => ({
      href: `/city/bangkok/${proc}`,
      label: `${PROC_LABELS[proc] ?? proc} clinics in Bangkok`,
    }));

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.metaDescription,
    datePublished: g.updated,
    dateModified: g.updated,
    publisher: { "@type": "Organization", name: cfg.brand, url: SITE },
    author: { "@type": "Organization", name: `${cfg.brand} Editorial` },
    mainEntityOfPage: `${SITE}/guide/${g.slug}`,
  };

  return (
    <article className="max-w-3xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <a href="/guide" className="hover:text-[var(--fg)]">Guides</a>
        <span className="mx-2">›</span>
        <span>{g.title.replace(/ \(\d{4}\)$/, "")}</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3 text-balance">
          {g.title}
        </h1>
        <p className="text-base text-[var(--muted)] leading-relaxed">{g.intro}</p>
        <p className="text-xs text-[var(--muted)] mt-3 italic">
          Updated {g.updated} · Editorial · Independent of any clinic
        </p>
      </header>

      <div className="prose prose-sm max-w-none mt-8 space-y-8">
        {g.sections.map((s, i) => (
          <section key={i}>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-3 mt-2">{s.heading}</h2>
            <p className="text-base leading-relaxed text-[var(--fg)] whitespace-pre-line">{s.body}</p>
          </section>
        ))}
      </div>

      <AffiliateInline />

      {g.faqs.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold mb-4">Frequently asked</h2>
          <div className="space-y-3">
            {g.faqs.map((f, i) => (
              <details key={i} className="bg-white border border-[var(--border)] rounded-lg p-4 group">
                <summary className="font-medium cursor-pointer flex items-center justify-between gap-3">
                  <span>{f.q}</span>
                  <span className="text-[var(--muted)] group-open:rotate-180 transition">⌄</span>
                </summary>
                <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed whitespace-pre-line">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Top-Trust clinics right now</h2>
          <p className="text-sm text-[var(--muted)] mb-4">
            Highest Trust Score clinics — based on real Google review analysis.
          </p>
          <div className="grid gap-3">
            {featured.slice(0, 3).map((c, i) => (
              <ClinicCard key={c.id} clinic={c} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-12 border-t border-[var(--border)] pt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)] mb-4">
            Related guides
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {related.map((r) => r && (
              <a
                key={r.slug}
                href={`/guide/${r.slug}`}
                className="block p-4 border border-[var(--border)] rounded-xl bg-white hover:border-[var(--accent)] transition"
              >
                <div className="font-medium leading-tight">{r.title.replace(/ — .*$/, "")}</div>
                <p className="text-xs text-[var(--muted)] mt-1">{r.metaDescription.slice(0, 100)}…</p>
              </a>
            ))}
          </div>
        </section>
      )}

          {procedureLinks.length > 0 && (
            <section className="mt-8 p-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl">
              <h2 className="text-base font-semibold mb-3">Browse clinics</h2>
              <div className="space-y-2">
                {procedureLinks.map((pl) => (
                  <a
                    key={pl.href}
                    href={pl.href}
                    className="flex items-center gap-2 text-sm text-[var(--accent)] hover:underline"
                  >
                    <span className="text-[var(--muted)] text-xs">→</span>
                    {pl.label}
                  </a>
                ))}
              </div>
            </section>
          )}

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: "Guides", url: "/guide" },
        { name: g.title, url: `/guide/${g.slug}` },
      ]} />
      <FaqJsonLd faqs={g.faqs} />
      {/* HowTo schema — 가이드 sections 의 heading이 "Step N —" 또는 숫자로 시작하면
          step-by-step guide로 인식. 현재 verifying-clinic-before-booking이 7단계라 매치. */}
      {g.sections.length >= 3 && /^(step|단계|01|1\.|^\d+\s*[—-])/i.test(g.sections[0].heading) && (
        <HowToJsonLd
          name={g.title}
          description={g.metaDescription}
          url={`/guide/${g.slug}`}
          steps={g.sections.map((s) => ({
            name: s.heading.replace(/^(step\s*\d+\s*[—-]?\s*|단계\s*\d+\s*[—-]?\s*|^\d+\.?\s*[—-]?\s*)/i, "").trim(),
            text: s.body.length > 500 ? s.body.slice(0, 497) + "..." : s.body,
          }))}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema).replace(/</g, "\\u003c") }}
      />
    </article>
  );
}
