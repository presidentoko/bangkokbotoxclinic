import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { STATIC_LOCALES, localeAlternates, localeOgImage, type Locale } from "@/lib/i18n";
import { productSlug, generatedAt } from "@/lib/data";
import { faceSunscreens, onePerProduct, type Sunscreen } from "@/lib/sunscreen";
import { baht, scoreColor } from "@/lib/format";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd, itemListLd } from "@/lib/schema";

const BASE = "https://bangkokfillers.com";
// Static: the list only changes when master_db.json is rebuilt and redeployed.
export const revalidate = false;
export const dynamicParams = false;

export function generateStaticParams() {
  return STATIC_LOCALES.map((locale) => ({ locale }));
}

function dataDate(isTh: boolean): string {
  const d = new Date(generatedAt());
  return d.toLocaleDateString(isTh ? "th-TH" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = locale as Locale;
  if (!(STATIC_LOCALES as readonly string[]).includes(loc)) return {};
  const isTh = loc === "th";
  const n = faceSunscreens().length;
  const title = isTh
    ? `ครีมกันแดดทาหน้า ยี่ห้อไหนดี 2026 — กันแดดหน้า ${n} ตัว เทียบ SPF PA ราคา`
    : `Best Face Sunscreen in Thailand 2026 — ${n} Ranked`;
  const description = isTh
    ? `ครีมกันแดดทาหน้า ${n} ตัวที่ขายในไทย เทียบ SPF, PA, ราคา และคะแนนส่วนผสม แยกสำหรับผิวมัน/เป็นสิว แบบซองไม่เกิน 100 บาท และงบไม่เกิน 300 บาท ไม่มีการจ่ายเงินเพื่อขึ้นอันดับ`
    : `${n} face sunscreens sold in Thailand compared by SPF, PA, price and ingredient score — with picks for oily/acne skin, sachets under ฿100 and under ฿300. No paid rankings.`;
  const url = `${BASE}/${loc}/sunscreen`;
  return {
    title,
    description,
    alternates: { canonical: url, languages: localeAlternates((l) => `${BASE}/${l}/sunscreen`) },
    openGraph: { title, description, url, images: [localeOgImage(loc)] },
    twitter: { card: "summary_large_image", title, description, images: [localeOgImage(loc).url] },
  };
}

function Row({ s, idx, locale }: { s: Sunscreen; idx: number; locale: Locale }) {
  const p = s.p;
  const isTh = locale === "th";
  const perMl = s.ml ? p.price_thb / s.ml : null;
  const perMlText = perMl ? `฿${perMl < 10 ? perMl.toFixed(1) : Math.round(perMl)}/${isTh ? "มล." : "ml"}` : null;
  return (
    <Link
      href={`/${locale}/product/${productSlug(p)}`}
      className="grid grid-cols-[32px_1fr_56px] sm:grid-cols-[40px_1fr_90px_70px_70px] items-center gap-2 px-4 py-3 border-b last:border-b-0 border-[#f5ecec] hover:bg-rose-50/30 transition-colors group"
    >
      <span className="text-sm font-bold text-[#c9a86a]">{idx + 1}</span>
      <div className="min-w-0">
        <p className="text-xs text-rose-500 font-semibold">{p.brand}</p>
        <p className="text-sm font-semibold text-[#2b2222] leading-snug group-hover:text-rose-600 transition-colors line-clamp-2">
          {p.name}
        </p>
        {s.skincareWithSpf && (
          <p className="text-[11px] text-amber-700 mt-0.5">
            {isTh ? "ครีม/โลชั่นบำรุงที่มี SPF (ไม่ใช่กันแดดโดยเฉพาะ)" : "Moisturiser/lotion with SPF (not a dedicated sunscreen)"}
          </p>
        )}
        <p className="sm:hidden text-xs text-neutral-500 mt-0.5">
          {s.spfLabel}
          {s.pa ? ` ${s.pa}` : ""} · {baht(p.price_thb)}
          {perMlText ? ` (${perMlText})` : ""}
        </p>
      </div>
      <span className="hidden sm:block text-xs text-neutral-600 text-center">
        {s.spfLabel}
        {s.pa ? <><br />{s.pa}</> : null}
      </span>
      <span className="hidden sm:block text-sm text-neutral-600 text-center">
        {baht(p.price_thb)}
        {perMlText ? <><br /><span className="text-[11px] text-neutral-400">{perMlText}</span></> : null}
      </span>
      <span className={`text-sm font-bold text-center ${scoreColor(s.score)}`}>{s.score}</span>
    </Link>
  );
}

function Table({ title, note, items, locale }: { title: string; note?: string; items: Sunscreen[]; locale: Locale }) {
  const isTh = locale === "th";
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-serif-display text-xl font-semibold text-[#2b2222]">{title}</h2>
      {note ? <p className="text-sm text-neutral-600">{note}</p> : null}
      <div className="rounded-2xl border border-[#efe1db] overflow-hidden bg-white">
        <div className="grid grid-cols-[32px_1fr_56px] sm:grid-cols-[40px_1fr_90px_70px_70px] gap-2 border-b border-[#efe1db] bg-[#faf5f4] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#c9a86a]">
          <span>#</span>
          <span>{isTh ? "ผลิตภัณฑ์" : "Product"}</span>
          <span className="hidden sm:block text-center">SPF / PA</span>
          <span className="hidden sm:block text-center">{isTh ? "ราคา" : "Price"}</span>
          <span className="text-center">{isTh ? "คะแนน" : "Score"}</span>
        </div>
        {items.map((s, i) => (
          <Row key={s.p.product_id} s={s} idx={i} locale={locale} />
        ))}
      </div>
    </section>
  );
}

export default async function SunscreenPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  if (!(STATIC_LOCALES as readonly string[]).includes(locale)) notFound();
  const isTh = locale === "th";

  const all = faceSunscreens();
  if (all.length === 0) notFound();
  const unique = onePerProduct(all);
  const top = unique.slice(0, 30);
  const oily = unique.filter((s) => s.oilyAcne).slice(0, 10);
  const sachet = all.filter((s) => s.ml != null && s.ml <= 10 && s.p.price_thb <= 100).slice(0, 10);
  const under300 = unique.filter((s) => s.p.price_thb <= 300).slice(0, 10);
  const best = all[0];
  const date = dataDate(isTh);
  const url = `${BASE}/${locale}/sunscreen`;

  const faq = isTh
    ? [
        {
          q: "ครีมกันแดดทาหน้า ยี่ห้อไหนดี 2026?",
          a: `จากข้อมูลของเรา (${date}) อันดับ 1 คือ ${best.p.name} คะแนน ${best.score}/100 ราคา ${baht(best.p.price_thb)} — คะแนนมาจากส่วนผสม รีวิวผู้ซื้อ และความคุ้มค่า ไม่ใช่การทดสอบ SPF ในห้องแล็บ`,
        },
        {
          q: "SPF กับ PA ต่างกันอย่างไร?",
          a: "SPF บอกระดับการป้องกันรังสี UVB (ตัวการผิวไหม้แดด) ส่วน PA บอกระดับการป้องกันรังสี UVA (เกี่ยวกับผิวหมองคล้ำและริ้วรอยจากแดด) ตั้งแต่ PA+ ถึง PA++++ เครื่องหมาย + มากขึ้นหมายถึงป้องกัน UVA ได้มากขึ้น",
        },
        {
          q: "ต้องทาครีมกันแดดเท่าไหร่ถึงได้ค่า SPF ตามฉลาก?",
          a: "ค่า SPF บนฉลากวัดจากการทาปริมาณ 2 มิลลิกรัมต่อตารางเซนติเมตร ถ้าทาบางกว่านี้ การป้องกันจริงจะต่ำกว่าตัวเลขบนฉลาก และควรทาซ้ำทุก 2 ชั่วโมงเมื่ออยู่กลางแจ้ง หรือหลังเหงื่อออก/ว่ายน้ำ",
        },
        {
          q: "ครีมกันแดดสำหรับผิวมันเป็นสิว เลือกอย่างไร?",
          a: `ดูตารางผิวมัน/เป็นสิวด้านบน — คัดจากสินค้าที่ฉลากระบุว่าเพื่อผิวเป็นสิว/คุมมัน (เช่น acne, oil control, dry touch, matte) หรือที่ส่วนผสมเหมาะกับปัญหาสิว/ผิวมัน มีทั้งหมด ${all.filter((s) => s.oilyAcne).length} รายการ`,
        },
        {
          q: "รายการนี้จัดอันดับอย่างไร?",
          a: `รวมเฉพาะครีมกันแดดทาหน้าที่ฉลากระบุ SPF 30 ขึ้นไป (ไม่รวมกันแดดทาตัว คุชชั่น รองพื้น) ค่า SPF/PA มาจากชื่อสินค้าบนฉลากเท่านั้น คะแนนเป็นคะแนนเดียวกับหน้าสินค้า คำนวณจากส่วนผสม 45% รีวิวผู้ซื้อ 45% ความคุ้มค่า 10% ข้อมูลราคาอัปเดตล่าสุด ${date}`,
        },
      ]
    : [
        {
          q: "What is the best face sunscreen in Thailand in 2026?",
          a: `On our data (${date}) the top pick is ${best.p.name}, scoring ${best.score}/100 at ${baht(best.p.price_thb)}. The score combines ingredients, buyer reviews and value — it is not a lab SPF test.`,
        },
        {
          q: "What is the difference between SPF and PA?",
          a: "SPF rates protection against UVB (the rays that cause sunburn). PA rates protection against UVA (linked to tanning and sun-related ageing), from PA+ to PA++++ — more plus signs means more UVA protection.",
        },
        {
          q: "How much sunscreen do I need to get the SPF on the label?",
          a: "Label SPF is measured at 2 mg per square centimetre of skin. Applying less gives less protection than the number on the label. Reapply every 2 hours outdoors, and after sweating or swimming.",
        },
        {
          q: "Which sunscreen is good for oily, acne-prone skin?",
          a: `See the oily/acne table above — products whose label says they are for acne or oil control (acne, oil control, dry touch, matte) or whose ingredients score for acne/oily skin. ${all.filter((s) => s.oilyAcne).length} products qualify.`,
        },
        {
          q: "How is this list ranked?",
          a: `Only face sunscreens labelled SPF 30 or higher (no body sunscreens, cushions or foundations). SPF/PA are taken from the product label only. The score is the same one shown on each product page: ingredients 45%, buyer reviews 45%, value 10%. Prices last updated ${date}.`,
        },
      ];

  return (
    <article className="space-y-10">
      <nav className="text-xs text-[#8a7a76] flex flex-wrap gap-1 items-center">
        <Link href={`/${locale}`} className="hover:text-rose-500 transition-colors">
          {isTh ? "หน้าหลัก" : "Home"}
        </Link>
        <span>/</span>
        <span className="text-[#2b2222] font-medium">{isTh ? "ครีมกันแดด" : "Sunscreen"}</span>
      </nav>

      <header className="space-y-3">
        <p className="text-xs uppercase tracking-widest text-[#c9a86a] font-bold">☀️ {isTh ? "ครีมกันแดด" : "Sunscreen"}</p>
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222] leading-tight">
          {isTh ? "ครีมกันแดดทาหน้า ยี่ห้อไหนดี 2026" : "Best face sunscreen in Thailand 2026"}
        </h1>
        <p className="text-base text-neutral-600 max-w-prose leading-relaxed">
          {isTh
            ? `เทียบครีมกันแดดทาหน้า ${all.length} ตัวที่ขายในไทย ด้วย SPF/PA ตามฉลาก ราคา และคะแนนเดียวกับหน้าสินค้า (ส่วนผสม + รีวิวผู้ซื้อ + ความคุ้มค่า) ไม่มีแบรนด์ไหนจ่ายเงินเพื่อขึ้นอันดับ · ข้อมูล ${date}`
            : `${all.length} face sunscreens sold in Thailand, compared by label SPF/PA, price and the same score shown on each product page (ingredients + buyer reviews + value). No brand pays for placement · data ${date}`}
        </p>
        <div className="flex flex-wrap gap-2 text-sm">
          {oily.length > 0 && <a href="#oily" className="px-3 py-1.5 rounded-full border border-[#efe1db] bg-white text-[#8a7a76] hover:text-rose-500">{isTh ? "ผิวมัน/เป็นสิว" : "Oily / acne"}</a>}
          {sachet.length > 0 && <a href="#sachet" className="px-3 py-1.5 rounded-full border border-[#efe1db] bg-white text-[#8a7a76] hover:text-rose-500">{isTh ? "แบบซอง ≤ ฿100" : "Sachets ≤ ฿100"}</a>}
          {under300.length > 0 && <a href="#under-300" className="px-3 py-1.5 rounded-full border border-[#efe1db] bg-white text-[#8a7a76] hover:text-rose-500">{isTh ? "งบ ≤ ฿300" : "Under ฿300"}</a>}
        </div>
      </header>

      <Table
        title={isTh ? `${top.length} อันดับครีมกันแดดทาหน้า — เรียงตามคะแนน` : `Top ${top.length} face sunscreens — ranked by score`}
        items={top}
        locale={locale}
      />
      <div id="oily">
        <Table
          title={isTh ? "ครีมกันแดดสำหรับผิวมัน เป็นสิว" : "Sunscreen for oily, acne-prone skin"}
          note={isTh ? "ฉลากระบุเพื่อผิวเป็นสิว/คุมมัน หรือส่วนผสมได้คะแนนด้านสิว/ผิวมัน" : "Labelled for acne or oil control, or ingredients that score for acne/oily skin."}
          items={oily}
          locale={locale}
        />
      </div>
      <div id="sachet">
        <Table
          title={isTh ? "ครีมกันแดดแบบซอง/ขนาดพกพา ไม่เกิน 100 บาท" : "Sachet / travel-size sunscreens under ฿100"}
          note={isTh ? "ขนาดไม่เกิน 10 มล./กรัม เหมาะลองก่อนซื้อขวดใหญ่ (ราคาจากร้านออนไลน์ ณ วันที่ข้อมูล)" : "10 ml/g or less — a cheap way to test before buying a full bottle (online prices on the data date)."}
          items={sachet}
          locale={locale}
        />
      </div>
      <div id="under-300">
        <Table
          title={isTh ? "ครีมกันแดดทาหน้า งบไม่เกิน 300 บาท" : "Face sunscreen under ฿300"}
          items={under300}
          locale={locale}
        />
      </div>

      <section className="space-y-3">
        <h2 className="font-serif-display text-2xl font-semibold text-[#2b2222]">{isTh ? "คำถามที่พบบ่อย" : "Frequently asked"}</h2>
        {faq.map(({ q, a }) => (
          <div key={q} className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#2b2222]">{q}</h3>
            <p className="text-sm text-neutral-600 leading-snug">{a}</p>
          </div>
        ))}
      </section>

      <section className="text-sm text-neutral-600 space-x-3">
        <Link href={`/${locale}/whitening`} className="underline hover:text-rose-500">{isTh ? "สกินแคร์ลดฝ้า/หน้าใส" : "Brightening skincare"}</Link>
        <Link href={`/${locale}/acne`} className="underline hover:text-rose-500">{isTh ? "สกินแคร์ลดสิว" : "Acne skincare"}</Link>
        <Link href={`/${locale}/oilcontrol`} className="underline hover:text-rose-500">{isTh ? "สกินแคร์คุมมัน" : "Oil control"}</Link>
        {isTh && <Link href="/th/guide/acne-dark-spots" className="underline hover:text-rose-500">รอยดำจากสิว กี่วันหาย</Link>}
        {!isTh && <Link href="/en/guide/thai-skincare-must-buy" className="underline hover:text-rose-500">Thai skincare must-buys</Link>}
        <Link href={`/${locale}/methodology`} className="underline hover:text-rose-500">{isTh ? "วิธีให้คะแนน" : "How we score"}</Link>
      </section>

      <JsonLd data={faqLd(faq)} />
      <JsonLd data={itemListLd(url, top.map((s) => s.p), (p) => `${BASE}/${locale}/product/${productSlug(p)}`)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "BangkokFillers", url: `${BASE}/${locale}` },
          { name: isTh ? "ครีมกันแดด" : "Sunscreen", url },
        ])}
      />
    </article>
  );
}
