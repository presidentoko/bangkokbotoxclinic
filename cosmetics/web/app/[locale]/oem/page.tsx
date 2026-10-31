import type { Metadata } from "next";
import Link from "next/link";
import { STATIC_LOCALES, localeAlternates, type Locale } from "@/lib/i18n";
import { OemRequestForm } from "@/components/OemRequestForm";
import { VERTICALS } from "@/lib/oem-config";

const BASE = "https://bangkokfillers.com";

export function generateStaticParams() {
  return STATIC_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = locale as Locale;
  const title =
    loc === "th"
      ? "สร้างแบรนด์ตัวเอง — เทียบใบเสนอราคาโรงงาน OEM ไทย ฟรี"
      : "Start Your Own Brand — Compare Thai OEM Factory Quotes, Free";
  const description =
    loc === "th"
      ? "กรอกคำขอผลิตครั้งเดียว เราส่งให้โรงงานที่ตรงเงื่อนไขของคุณ แล้วรวมใบเสนอราคามาเทียบให้ ไม่มีค่าใช้จ่ายสำหรับผู้สร้างแบรนด์"
      : "Fill in one production brief. We send it to the factories that fit, then bring the quotes back side by side. Free for brand owners.";
  return {
    title,
    description,
    alternates: {
      canonical: `${BASE}/${loc}/oem`,
      languages: localeAlternates((l) => `${BASE}/${l}/oem`),
    },
  };
}

function Card({ head, children }: { head: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 shadow-sm shadow-rose-100">
      <p className="font-semibold text-neutral-800">{head}</p>
      <div className="mt-1.5 space-y-1 text-sm text-neutral-600 leading-relaxed">{children}</div>
    </div>
  );
}

export default async function Oem({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: localeRaw } = await params;
  const locale = localeRaw as Locale;
  const th = locale === "th";

  const steps = th
    ? [
        "กรอกคำขอผลิต (ประมาณ 3 นาที, เลือกจากตัวเลือกทั้งหมด)",
        "เราส่งคำขอให้โรงงานที่ตรงเงื่อนไข — โรงงานไม่เห็นใบเสนอราคาของกันและกัน",
        "เรารวมใบเสนอราคามาให้คุณเทียบในหน้าเดียว",
        "คุณเลือกโรงงาน แล้วเราแลกข้อมูลติดต่อให้",
      ]
    : [
        "Fill in the brief (about 3 minutes, all multiple choice)",
        "We send it to the factories that fit — no factory sees another's quote",
        "We bring the quotes back on one page so you can compare",
        "You pick a factory, and we exchange contact details",
      ];

  return (
    <article className="prose max-w-2xl space-y-8">
      <header className="border-b border-neutral-100 pb-6">
        <h1 className="font-serif-display text-3xl font-semibold text-neutral-900">
          {th ? "สร้างแบรนด์ของตัวเอง" : "Start your own brand"}
        </h1>
        <p className="mt-2 text-base text-neutral-600 leading-relaxed">
          {th
            ? "กรอกคำขอผลิตครั้งเดียว เราส่งให้โรงงานที่ตรงเงื่อนไขของคุณ แล้วรวมใบเสนอราคามาเทียบให้ — ไม่มีค่าใช้จ่ายสำหรับผู้สร้างแบรนด์"
            : "Fill in one production brief. We send it to the factories that fit your requirements and bring the quotes back side by side — free for brand owners."}
        </p>
      </header>

      {/* ── 무엇인지 ── */}
      <section className="not-prose space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-800 mb-2">
          {th ? "ทำงานยังไง" : "How it works"}
        </h2>
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-2xl border border-[#efe1db] bg-white px-5 py-3 shadow-sm shadow-rose-100">
              <span className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-rose-50 text-xs font-bold text-rose-500">
                {i + 1}
              </span>
              <span className="text-sm text-neutral-700 leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* ── 묻기 전에 정해야 할 것. 가격표가 아닌 이유는 아래 고지에 적었다. ── */}
      <section className="not-prose space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-800 mb-1">
          {th ? "ก่อนขอใบเสนอราคา — 4 เรื่องที่ต้องตัดสินใจก่อน" : "Before you ask — four things to settle first"}
        </h2>
        <p className="text-sm text-neutral-500 mb-3">
          {th
            ? "สี่ข้อนี้เปลี่ยนราคาต่อชิ้นมากที่สุด และเป็นสี่ข้อที่โรงงานจะถามกลับทันที"
            : "These four move the per-unit price the most, and they are the four a factory asks back immediately."}
        </p>
        <div className="space-y-3">
          <Card head={th ? "จำนวนขั้นต่ำ (MOQ)" : "Minimum order quantity"}>
            <p>
              {th
                ? "โรงงานผลิตเครื่องสำอางในไทยส่วนใหญ่เริ่มที่ 1,000–3,000 ชิ้น ถ้าล็อตแรกของคุณคือ 500 ชิ้น ตัวเลือกจะแคบลงมาก และ “รับไหม” คือคำถามแรกที่ต้องถาม ไม่ใช่คำถามสุดท้าย"
                : "Most Thai cosmetic OEM factories start at 1,000–3,000 units. If your first batch is 500, your options narrow sharply — and “will you take it?” is the first question to ask, not the last."}
            </p>
          </Card>
          <Card head={th ? "จดแจ้ง อย." : "Thai FDA (อย.) notification"}>
            <p>
              {th
                ? "เครื่องสำอางต้องมีเลขที่จดแจ้งก่อนขาย บางโรงงานทำให้ บางโรงงานไม่ทำ ถามให้ชัดว่ารวมอยู่ในราคาหรือคิดเพิ่ม และใช้เวลากี่วัน"
                : "Cosmetics need a notification number before they can be sold. Some factories handle it, some don't. Ask whether it is included or charged separately, and how many days it takes."}
            </p>
          </Card>
          <Card head={th ? "ฮาลาล และใบรับรองอื่น" : "Halal and other certificates"}>
            <p>
              {th
                ? "ถ้าจะขายกลุ่มมุสลิม โรงงานต้องมีใบรับรองฮาลาลเอง ไม่ใช่แค่ “สูตรฮาลาลได้” — ขอสำเนาใบรับรอง เช่นเดียวกับ GMP และ ISO 22716"
                : "To sell to a Muslim market the factory itself must hold a halal certificate, not merely say the formula “can be halal” — ask for a copy, same with GMP and ISO 22716."}
            </p>
          </Card>
          <Card head={th ? "บรรจุภัณฑ์" : "Packaging"}>
            <p>
              {th
                ? "ใช้ขวดมาตรฐานของโรงงานถูกและเร็วที่สุด ขวดสั่งทำเองเพิ่มทั้งราคาและเวลา และมักมี MOQ ของตัวเองแยกจากเนื้อผลิตภัณฑ์"
                : "The factory's stock bottle is the cheapest and fastest. A custom bottle adds cost and time, and usually carries its own MOQ separate from the formula."}
            </p>
          </Card>
        </div>
      </section>

      {/* ── 폼 ── */}
      <section className="not-prose space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-800 mb-2">
          {th ? "คำขอผลิต" : "Production brief"}
        </h2>
        <OemRequestForm locale={locale} source={`/${locale}/oem`} />
      </section>

      {/* ── 카테고리 허브 ── */}
      <section className="not-prose space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-800 mb-2">
          {th ? "ดูตามประเภทสินค้า" : "By product type"}
        </h2>
        <div className="flex flex-wrap gap-2">
          {VERTICALS.map((v) => (
            <Link
              key={v.slug}
              href={`/${locale}/oem/${v.slug}`}
              className="rounded-full border border-[#efe1db] bg-white px-4 py-2 text-sm text-neutral-700 hover:border-rose-200 hover:text-rose-600"
            >
              {th ? v.th.h1 : v.en.h1}
            </Link>
          ))}
        </div>
      </section>

      {/* ── 솔직한 고지. 견적 데이터가 0 건인데 가격 가이드를 쓰면, 이 사이트가
             한 번 한 사고(없는 숫자를 발행)를 되풀이하는 것이 된다. ── */}
      <footer className="not-prose border-t border-neutral-100 pt-5 space-y-2">
        <p className="text-xs text-neutral-500 leading-relaxed">
          {th
            ? "บริการนี้เพิ่งเริ่ม เรายังไม่เผยแพร่ตารางราคากลาง เพราะเรายังไม่มีใบเสนอราคาจริงมากพอที่จะสรุปเป็นตัวเลข ตัวเลขที่เดาขึ้นมาแย่กว่าไม่มีตัวเลข เมื่อเก็บได้มากพอแล้วเราจะเผยแพร่เป็นสถิติแบบไม่ระบุชื่อโรงงาน"
            : "This service is new, and we are not publishing a price table yet: we do not have enough real quotes to summarise into numbers, and an invented number is worse than none. Once we have collected enough, we will publish them as statistics with no factory named."}
        </p>
        <p className="text-xs text-neutral-500 leading-relaxed">
          {th
            ? "BangkokFillers เป็นแพลตฟอร์มตัวกลาง คุณภาพสินค้าและการจดแจ้ง อย. เป็นความรับผิดชอบของโรงงานและเจ้าของแบรนด์"
            : "BangkokFillers is an intermediary. Product quality and FDA notification remain the responsibility of the factory and the brand owner."}
        </p>
        <p className="text-xs text-neutral-400">
          {th ? "ดูเพิ่ม: " : "See also: "}
          <Link href={`/${locale}/methodology`} className="underline hover:text-rose-500">
            {th ? "วิธีให้คะแนนของเรา" : "how we score products"}
          </Link>
          {" · "}
          <Link href={`/${locale}/privacy`} className="underline hover:text-rose-500">
            {th ? "ความเป็นส่วนตัว" : "privacy"}
          </Link>
        </p>
      </footer>
    </article>
  );
}
