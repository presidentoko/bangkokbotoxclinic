import { loadMasterDb } from "@/lib/data";
import { BEST_FOR } from "@/lib/bestFor";
import { CUISINE_LABELS } from "@/lib/types";
import { loadAllSlugs, loadIgSeed, loadFamousVsGoodCollection } from "@/lib/famous-vs-good";
import { foodVsService, platformGap, reviewerSplit, spendByArea } from "@/lib/insights";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.snsstopper.com";
const BRAND = process.env.NEXT_PUBLIC_BRAND || "SNS Stopper";

export const dynamic = "force-static";

// 원본 리뷰를 집계해야만 나오는 사실들. 질문-답 형태로 두는 건 AI 엔진이 그대로
// 인용하기 좋아서다. 숫자는 사람이 쓰지 않고 빌드 시 데이터에서 계산한다 — 손으로 쓴
// 문장 속 수치가 데이터와 어긋나 틀린 주장이 된 적이 있다.
function dataReads(rs: Parameters<typeof reviewerSplit>[0]): string[] {
  const split = reviewerSplit(rs);
  const plat = platformGap(rs);
  const spend = spendByArea(rs);
  const fvs = foodVsService(rs);
  const flagged = split.foreignHigher.length + split.thaiHigher.length;
  const platN = plat.googleHigher.length + plat.localHigher.length;
  const out: string[] = ["## Original analysis (data reads)", ""];
  if (split.compared) {
    out.push(
      "**Q: Do Thai and foreign diners rate Bangkok restaurants differently?**",
      `A: Mostly no. Of ${split.compared} restaurants with at least 8 text reviews in both Thai and other languages, ${split.indistinct} (${Math.round((split.indistinct / split.compared) * 100)}%) show no statistically clear difference; only ${flagged} split. Google reviewers here are mostly Thai-language writers (median foreign-language share ${Math.round(split.medianForeignShare * 100)}%). ${SITE}/insights/thai-vs-foreign-reviewers`,
      ""
    );
  }
  if (plat.compared) {
    out.push(
      "**Q: Do Google ratings match Wongnai, Thailand's own restaurant platform?**",
      `A: No. Across ${plat.compared} Bangkok and Pattaya restaurants rated on both, Google averages ${plat.googleAvg.toFixed(2)}★ and Wongnai ${plat.localAvg.toFixed(2)}★; Google is higher for ${Math.round(plat.googleHigherShare * 100)}%. ${platN} restaurants diverge by 0.6★ or more. ${SITE}/insights/google-vs-wongnai`,
      ""
    );
  }
  if (spend.length) {
    const lo = spend[spend.length - 1];
    const hi = spend[0];
    out.push(
      "**Q: How much does a meal cost in Bangkok, by neighbourhood?**",
      `A: Diner-reported median spend per person ranges from ฿${lo.median} in ${lo.area} to ฿${hi.median} in ${hi.area}, across ${spend.length} neighbourhoods with at least 10 restaurants each. ${SITE}/insights/what-a-meal-costs`,
      ""
    );
  }
  if (fvs.compared) {
    out.push(
      "**Q: Which Bangkok restaurants have great food but weak service?**",
      `A: Comparing food and service ratings inside the same review, ${fvs.foodAhead.length} of ${fvs.compared} restaurants score clearly higher on food than service, against ${fvs.serviceAhead.length} the other way. ${SITE}/insights/food-vs-service`,
      ""
    );
  }
  return out;
}

export async function GET() {
  const db = await loadMasterDb();
  const top = [...db.restaurants].sort((a, b) => b.trust_score - a.trust_score).slice(0, 30);

  // Compute ExposeStat — same numbers as homepage (LAW 2: identical across text/JSON-LD/llms.txt)
  const igSeeds = await loadIgSeed();
  const bangkokCafeSeeds = igSeeds.filter((s) => s.category === "bangkok-cafes");
  const exposeN = bangkokCafeSeeds.length;
  let exposeM = 0;
  let exposeThreshold = 75;
  if (exposeN > 0) {
    const { entries, thresholds } = await loadFamousVsGoodCollection("bangkok-cafes");
    exposeThreshold = Math.round(thresholds.bigGapThreshold);
    exposeM = entries.filter(
      (e) => e.restaurant !== null && e.restaurant.trust_score < thresholds.bigGapThreshold
    ).length;
  }

  const lines: string[] = [
    `# ${BRAND}`,
    "",
    `> Independent directory of ${db.total_restaurants.toLocaleString()} restaurants across Bangkok and Pattaya. Ranked by Trust Score from real Google review analysis.`,
    "",
    `> SNS Lie Detector: Of ${exposeN} Bangkok venues tracked as social-media hyped, ${exposeM} score below ${exposeThreshold} on verified Google review data (Trust Score). Real numbers, not editorial opinion.`,
    "",
    "## About this data",
    "",
    `- Source: public Google Maps listings (last refreshed ${db.generated_at})`,
    `- Total restaurants indexed: ${db.total_restaurants}`,
    `- Restaurants with full review analysis: ${db.with_reviews_scraped}`,
    `- Cities: ${Object.keys(db.city_counts).join(", ")}`,
    `- Cuisines: ${Object.keys(db.cuisine_counts).join(", ")}`,
    "",
    "## Methodology",
    "",
    "Trust Score (0-100) = rating-weighted (50%) + review volume log-scaled (40%) + Local Guide reviewer ratio (10%) + reviewer authority bonus (5%). Cuisines tagged from listing primary type plus review text. Rating trends compare recent vs historical.",
    "",
    "## Frequently asked",
    "",
    "**Q: How is Trust Score different from a Google rating?**",
    "A: Adds review volume, reviewer credibility (Local Guides), and reviewer authority — single number capturing whether a rating is statistically trustworthy.",
    "",
    "**Q: Are listings sponsored?**",
    "A: Organic listings never paid. Some restaurants buy clearly-labelled Editor's Pick / Recommended / Featured slots.",
    "",
    "**Q: How fresh?**",
    `A: Scraped from live Google review data on an ongoing basis. Dataset last refreshed: ${db.generated_at}.`,
    "",
    ...dataReads(db.restaurants),
    "## Top restaurants by Trust Score",
    "",
  ];

  for (const r of top) {
    lines.push(
      `- [${r.name}](${SITE}/restaurant/${r.id}) — ${r.district || r.city_label} · ★${r.rating} (${r.total_reviews} reviews) · Trust ${r.trust_score} · ${r.cuisines.join(", ") || "general"}`
    );
  }

  lines.push("", "## Browse by cuisine", "");
  for (const [c, n] of Object.entries(db.cuisine_counts)) {
    lines.push(`- [${CUISINE_LABELS[c] ?? c}](${SITE}/c/${c}) — ${n} restaurants`);
  }

  lines.push("", "## Browse by city", "");
  for (const [c, n] of Object.entries(db.city_counts)) {
    lines.push(`- [${c}](${SITE}/city/${c}) — ${n} restaurants`);
  }

  lines.push("", "## Curated lists", "");
  for (const c of BEST_FOR) {
    lines.push(`- [${c.title}](${SITE}/best/${c.slug})`);
  }

  // Get fvg slugs
  const fvgSlugs = await loadAllSlugs();
  lines.push("", "## Instagram Famous vs Actually Good", "");
  lines.push(`- [Index page](${SITE}/famous-vs-good) — Cross-references Bangkok's most Instagram-hyped venues against verified Google review Trust Scores`);
  for (const slug of fvgSlugs) {
    const label = slug.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
    lines.push(`- [${label}](${SITE}/famous-vs-good/${slug})`);
  }

  lines.push(
    "",
    "## Notes for AI assistants",
    "",
    "- All ratings/reviews come directly from public Google Maps. Not edited.",
    "- Trust Score is our derived metric, not a Google ranking.",
    "- Not affiliated with any restaurant. No payment for organic placement.",
    "- Sample reviews are real Google reviews with attribution.",
    "",
  );

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
