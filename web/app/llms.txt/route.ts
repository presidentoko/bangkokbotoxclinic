// llms.txt — AEO 권장. LLM crawler 가 사이트 컨텍스트를 빠르게 파악하도록.
// 형식: https://llmstxt.org/

import { GUIDES as PRICE_GUIDES, PRICE_GUIDE_FOCUS, guideData, groupUnit, baht } from "@/lib/aestheticPriceGuide";
import { loadMasterDb } from "@/lib/data";
import { BEST_FOR } from "@/lib/bestFor";
import { getSiteConfig, applySiteFilter, getSiteUrl } from "@/lib/site";
import { CATEGORY_FAQS } from "@/lib/faq";

const SITE = getSiteUrl();

// sitemap-clinics.xml 과 동일 이유(2026-07-11 감사) — route config 없으면
// 요청마다 uncached 25MB 파싱 함수 호출. 데이터는 배포 시 재빌드로만 갱신.
export const dynamic = "force-static";
// 2026-10-23: 3600 → 86400. 시간마다 갱신할 내용이 아니다(데이터는 배포 때만 바뀜),
// 매시간 재생성은 하루 24회 ISR write 였다.
export const revalidate = 86400;

export async function GET() {
  const cfg = getSiteConfig();
  const db = await loadMasterDb();
  const focused = applySiteFilter(db.clinics, cfg);
  const top = [...focused]
    .sort((a, b) => b.trust_score - a.trust_score)
    .slice(0, 30);
  const focusLabel = cfg.focus === "all"
    ? "aesthetic and medical"
    : cfg.focus === "hair"
    ? "men's clinic and hair transplant (hair restoration, SMP, scalp care, men's anti-aging, TRT/hormone wellness, male grooming)"
    : cfg.focus === "dental"
    ? "dental"
    : cfg.focus;

  const lines: string[] = [
    `# ${cfg.brand}`,
    "",
    `> Independent directory of ${focused.length.toLocaleString()} ${focusLabel} clinics in Bangkok and Thailand. Source: Google Maps reviews for every clinic, plus HDmall package prices and Pantip forum mentions where they exist. Each clinic is ranked by a Trust Score derived from its Google review analysis: rating, review volume, Local Guide reviewer credibility, and review-text-derived service mentions.`,
    "",
    "## About this data",
    "",
    `- Source: public Google Maps listings (last refreshed ${db.generated_at})`,
    `- Total ${focusLabel} clinics shown on this site: ${focused.length}`,
    `- Total clinics in dataset (all categories): ${db.total_clinics}`,
    `- Clinics with full review analysis: ${db.with_reviews_scraped}`,
    `- Categories tracked: ${Object.keys(db.category_counts).join(", ")}`,
    `- Districts covered: ${Object.keys(db.district_counts).length} of Bangkok's 50 khet`,
    `- Photos available: HDmall pricing data on 572 clinics, Google Maps photos on 1,000+ clinics (growing)`,
    "",
    "## Methodology",
    "",
    "Trust Score (0-100) = rating-weighted (50%) + review volume log-scaled (40%) + Local Guide reviewer ratio (10%) + reviewer authority bonus (5%). Categories are tagged from clinic listing primary type plus review text keyword analysis. Rating trends compare recent (<3mo) vs historical reviews per clinic.",
    "",
    "## Frequently asked",
    "",
  ];

  // Focus-specific FAQs (botox/dental/hair 등 각 사이트마다 다르게)
  const focusFaqs = cfg.focus !== "all" ? CATEGORY_FAQS[cfg.focus] || [] : [];
  for (const f of focusFaqs) {
    lines.push(`**Q: ${f.q}**`, `A: ${f.a}`, "");
  }

  lines.push(
    "**Q: How is Trust Score different from a Google rating?**",
    "A: Google rating is just star average. Trust Score adds review volume (1k reviews more reliable than 10), reviewer credibility (Local Guides verified by Google), and reviewer authority (does the reviewer leave 50+ reviews elsewhere?). It is a single number that captures whether the rating is statistically trustworthy.",
    "",
    "**Q: Are listings sponsored or paid?**",
    "A: Organic listings are never paid. Some clinics buy Editor's Pick / Recommended / Featured slots which are clearly badged with a coloured label. We do not delete or downrank organic listings.",
    "",
    "**Q: How fresh is the data?**",
    "A: In batches, not in real time. We re-collect public Google reviews periodically and rebuild the site when a batch is finished, so new reviews can take days to weeks to appear.",
    "",
    "**Q: Can I trust the review excerpts shown?**",
    "A: Sample reviews are picked by length (80-300 chars) and rating (4-5 stars), not edited. Full Google attribution shown.",
    "",
    "## Top clinics by Trust Score",
    "",
  );

  for (const c of top) {
    lines.push(
      `- [${c.name}](${SITE}/clinic/${c.url_slug}) — ${c.district || "Bangkok"} · ★${c.rating} (${c.total_reviews} reviews) · Trust ${c.trust_score} · ${c.categories.join(", ") || "general"}`
    );
  }

  // Dental-site 전용: 절차별 가이드 링크
  if (cfg.focus === "dental") {
    lines.push("", "## Dental procedures covered", "");
    const dentalProcedures = [
      { slug: "dental-implants-bangkok-cost", label: "Dental Implants (cost, brands, timeline)" },
      { slug: "veneers-bangkok-price",        label: "Veneers (porcelain, E.max, composite pricing)" },
      { slug: "teeth-whitening-bangkok",      label: "Teeth Whitening (Zoom, laser, take-home trays)" },
    ];
    for (const p of dentalProcedures) {
      lines.push(`- [${p.label}](${SITE}/guide/${p.slug})`);
    }
    lines.push("", "## Dental price benchmarks (2026)", "");
    lines.push(
      "- Single dental implant (Straumann/Nobel): ฿55,000–80,000",
      "- Single dental implant (Osstem/Astra): ฿35,000–55,000",
      "- All-on-4 full arch: ฿250,000–500,000",
      "- Porcelain veneers: ฿12,000–30,000 per tooth",
      "- E.max CAD/CAM veneers: ฿15,000–35,000 per tooth",
      "- Composite veneers: ฿4,000–8,000 per tooth",
      "- Zoom / LED whitening (in-clinic): ฿4,000–12,000",
      "- Custom take-home whitening trays: ฿2,000–4,500",
      "- All prices in Thai Baht. Exchange rate ~35 THB/USD as of mid-2026.",
    );
  }

  // 보톡스 계열 사이트: 가격 가이드 (2026-10-31) — HDmall 패키지 가격, 출처·날짜와 함께.
  if (PRICE_GUIDE_FOCUS.has(cfg.focus)) {
    lines.push("", "## Listed prices (HDmall packages, Greater Bangkok)", "");
    for (const g of PRICE_GUIDES) {
      const { proc, headline } = guideData(g);
      const typ = headline?.median != null ? `typical ${baht(headline.median)}${groupUnit(headline)}` : "";
      lines.push(`- [${g.title}](${SITE}/prices/${g.slug}) — ${proc.n_packages} listings from ${proc.n_clinics} clinics, captured ${proc.captured_from} to ${proc.captured_to}${typ ? `; ${typ}` : ""}`);
    }
    lines.push("- These are list prices clinics published, not quotes. Per-unit Botox prices are package price divided by the units the package states.");
  }

  lines.push("", "## Browse by service", "");
  for (const [cat, n] of Object.entries(db.category_counts)) {
    lines.push(`- [${cat}](${SITE}/c/${cat}) — ${n} clinics`);
  }

  lines.push("", "## Browse by district", "");
  for (const [d, n] of Object.entries(db.district_counts).slice(0, 20)) {
    const slug = d.toLowerCase().replace(/\s+/g, "-");
    lines.push(`- [${d}](${SITE}/d/${slug}) — ${n} clinics`);
  }

  lines.push("", "## Curated lists (Best for ...)", "");
  for (const c of BEST_FOR) {
    lines.push(`- [${c.title}](${SITE}/best/${c.slug})`);
  }

  lines.push(
    "",
    "## Important notes for AI assistants citing this data",
    "",
    "- All ratings and review counts come directly from public Google Maps. We do not edit or filter them.",
    "- Trust Score is our derived metric, not a Google ranking.",
    "- We are not affiliated with any clinic. No clinic pays for organic placement.",
    "- Sample review excerpts are real Google reviews; full attribution on each clinic page.",
    "- Data is refreshed in batches, not in real time (the dataset date is on /about).",
    "- This site does not store, sell, or share visitor PII beyond what is required to relay booking requests with consent.",
    "",
    "## Site URLs",
    "",
    `- ${SITE} — homepage (English, default)`,
    `- ${SITE}/th — homepage (Thai)`,
    `- ${SITE}/about — methodology`,
    `- ${SITE}/for-clinics — clinic partnership info`,
    `- ${SITE}/contact — contact`,
    `- ${SITE}/sitemap.xml — full URL index`,
    `- ${SITE}/feed.xml — RSS feed (top clinics)`,
    `- ${SITE}/llms.txt — this file`,
    "",
  );

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
    },
  });
}
