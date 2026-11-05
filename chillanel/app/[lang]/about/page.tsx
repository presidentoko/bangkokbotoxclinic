import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tFor } from "@/lib/i18n";
import { isLang, SITE, hreflangAlternates, ogLocale } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = tFor(lang);
  return {
    title: `${t.about.title} — ${SITE.name}`,
    description: t.about.body,
    alternates: {
      canonical: `/${lang}/about`,
      languages: hreflangAlternates((l) => `/${l}/about`),
    },
    openGraph: { url: `${SITE.origin}/${lang}/about`, siteName: SITE.name, locale: ogLocale(lang), type: "website", images: [`${SITE.origin}/opengraph-image`] },
  };
}

// 운영자 공개는 이름만 (2026-11-05). 번역은 이 페이지 안에 둔다 — 사전(lib/i18n.ts)은 언어별 한 덩어리라 건드리지 않는다.
const OPERATOR: Record<string, { title: string; body: string }> = {
  en: {
    title: "Who runs this site",
    body: "Yunmin Shin, founder. Korean-born, based in Bangkok. chillanel is not owned by, or affiliated with, any massage or spa venue. We make money from advertising: venues can advertise here, every ad is labelled, and advertising never changes a place's Trust Score.",
  },
  th: {
    title: "ใครเป็นผู้ดำเนินงานเว็บไซต์นี้",
    body: "Yunmin Shin ผู้ก่อตั้ง เกิดในเกาหลี อาศัยอยู่ในกรุงเทพฯ chillanel ไม่ได้เป็นเจ้าของและไม่เกี่ยวข้องกับร้านนวดหรือสปาใด ๆ เรามีรายได้จากโฆษณา ร้านสามารถลงโฆษณาที่นี่ได้ โฆษณาทุกชิ้นมีป้ายระบุ และโฆษณาไม่เปลี่ยนคะแนน Trust Score ของร้าน",
  },
  ko: {
    title: "운영자",
    body: "Yunmin Shin, 창업자. 한국 출신, 방콕 거주. chillanel은 어떤 마사지·스파 업소도 소유하거나 제휴하지 않습니다. 수익은 광고에서 나옵니다. 업소가 광고를 올릴 수 있고, 모든 광고에는 광고 표시가 붙으며, 광고는 장소의 Trust Score를 바꾸지 않습니다.",
  },
};

export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = tFor(lang);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Breadcrumbs items={[{ name: t.nav.home, href: `/${lang}` }, { name: t.about.title, href: `/${lang}/about` }]} />
      <h1 className="text-3xl sm:text-4xl font-black mb-6 tracking-tight">{t.about.title}</h1>
      <p className="text-muted leading-relaxed text-lg">{t.about.body}</p>
      <h2 className="text-xl font-bold mt-10 mb-3">{t.about.trustScoreTitle}</h2>
      <p className="text-muted leading-relaxed">{t.about.trustScoreBody}</p>
      <h2 className="text-xl font-bold mt-10 mb-3">{(OPERATOR[lang] ?? OPERATOR.en).title}</h2>
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/about-owner-sm.jpg" alt="Yunmin Shin" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
        <p className="text-muted leading-relaxed">{(OPERATOR[lang] ?? OPERATOR.en).body}</p>
      </div>
    </div>
  );
}
