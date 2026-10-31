import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { STATIC_LOCALES, localeAlternates, type Locale } from "@/lib/i18n";
import { OemRequestForm } from "@/components/OemRequestForm";
import { VERTICALS } from "@/lib/oem-config";

const BASE = "https://bangkokfillers.com";

export const dynamicParams = false;

export function generateStaticParams() {
  return STATIC_LOCALES.flatMap((locale) =>
    VERTICALS.map((v) => ({ locale, vertical: v.slug })),
  );
}

const find = (slug: string) => VERTICALS.find((v) => v.slug === slug);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; vertical: string }>;
}): Promise<Metadata> {
  const { locale, vertical } = await params;
  const loc = locale as Locale;
  const v = find(vertical);
  if (!v) return {};
  const th = loc === "th";
  const head = th ? v.th.h1 : v.en.h1;
  const title = th ? `${head} — เทียบใบเสนอราคาโรงงาน ฟรี` : `${head} — Compare Factory Quotes, Free`;
  return {
    title,
    description: th
      ? `${head} กรอกคำขอครั้งเดียว เราส่งให้โรงงานที่ตรงเงื่อนไข แล้วรวมใบเสนอราคามาเทียบให้`
      : `${head}. One brief, sent to the factories that fit, with the quotes brought back side by side.`,
    alternates: {
      canonical: `${BASE}/${loc}/oem/${v.slug}`,
      languages: localeAlternates((l) => `${BASE}/${l}/oem/${v.slug}`),
    },
  };
}

export default async function Vertical({
  params,
}: {
  params: Promise<{ locale: string; vertical: string }>;
}) {
  const { locale: localeRaw, vertical } = await params;
  const locale = localeRaw as Locale;
  const v = find(vertical);
  if (!v) notFound();
  const th = locale === "th";
  const head = th ? v.th.h1 : v.en.h1;

  return (
    <article className="prose max-w-2xl space-y-8">
      <header className="border-b border-neutral-100 pb-6">
        <h1 className="font-serif-display text-3xl font-semibold text-neutral-900">{head}</h1>
        <p className="mt-2 text-base text-neutral-600 leading-relaxed">
          {th
            ? "กรอกคำขอครั้งเดียว เราส่งให้โรงงานที่ตรงเงื่อนไขของคุณ แล้วรวมใบเสนอราคามาเทียบให้ — ฟรีสำหรับผู้สร้างแบรนด์"
            : "One brief, sent to the factories that fit your requirements, with the quotes brought back side by side — free for brand owners."}
        </p>
      </header>

      <section className="not-prose space-y-3">
        <OemRequestForm
          locale={locale}
          source={`/${locale}/oem/${v.slug}`}
          presetCategory={v.category}
        />
      </section>

      {/* 형제 버티컬로 가는 링크. 성분 페이지 67 장이 서로 링크가 없어 각자 섬이
          되어 있던 전례가 있어서(평균 순위 70.0), 새 표면은 처음부터 묶는다. */}
      <section className="not-prose space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-800 mb-2">
          {th ? "ประเภทอื่น" : "Other product types"}
        </h2>
        <div className="flex flex-wrap gap-2">
          {VERTICALS.filter((o) => o.slug !== v.slug).map((o) => (
            <Link
              key={o.slug}
              href={`/${locale}/oem/${o.slug}`}
              className="rounded-full border border-[#efe1db] bg-white px-4 py-2 text-sm text-neutral-700 hover:border-rose-200 hover:text-rose-600"
            >
              {th ? o.th.h1 : o.en.h1}
            </Link>
          ))}
          <Link
            href={`/${locale}/oem`}
            className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700"
          >
            {th ? "ดูทั้งหมด + 4 เรื่องที่ต้องตัดสินใจก่อน" : "All types + what to settle first"}
          </Link>
        </div>
      </section>

      <footer className="not-prose border-t border-neutral-100 pt-5">
        <p className="text-xs text-neutral-500 leading-relaxed">
          {th
            ? "บริการนี้เพิ่งเริ่ม เรายังไม่เผยแพร่ตารางราคากลางเพราะยังไม่มีใบเสนอราคาจริงมากพอ — ดูเหตุผลและ 4 เรื่องที่ควรตัดสินใจก่อนที่หน้า /oem"
            : "This service is new; we are not publishing a price table until we have enough real quotes. The reasoning, and the four things to settle first, are on /oem."}
        </p>
      </footer>
    </article>
  );
}
