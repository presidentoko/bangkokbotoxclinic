import type { Metadata } from "next";
import Link from "next/link";
import { STATIC_LOCALES, localeAlternates, type Locale } from "@/lib/i18n";
import { coverage } from "@/lib/scoreCoverage";
import { fdaCoverage } from "@/lib/fda";
import { HIGH_STAR, MANY_REVIEWS, MIN_REVIEWS, starBase, starVsIngredients } from "@/lib/review-trust";

const BASE = "https://bangkokfillers.com";
const SOURCE_URL = "https://www.posttoday.com/smart-sme/751614";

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
  const b = starBase();
  const title =
    loc === "th"
      ? `รีวิว 5 ดาวเชื่อได้ไหม — สกินแคร์ ${b.pctHigh}% ได้ ${HIGH_STAR} ดาวขึ้นไป`
      : `Can 5-star reviews be trusted? ${b.pctHigh}% of Thai skincare scores ${HIGH_STAR}+`;
  const description =
    loc === "th"
      ? `นับจากสกินแคร์ ${b.rated} ตัวที่มีรีวิว ${MIN_REVIEWS} ขึ้นไป พบว่า ${b.high} ตัวได้ ${HIGH_STAR} ดาวขึ้นไป ดาวอย่างเดียวจึงแยกสินค้าไม่ออก — วิธีเช็กรีวิวและสิ่งที่เราตรวจให้ได้ / ยังตรวจไม่ได้`
      : `Of ${b.rated} skincare products with ${MIN_REVIEWS}+ reviews, ${b.high} score ${HIGH_STAR}+. Stars alone cannot separate products — how to check reviews, and what we can and cannot verify.`;
  return {
    title,
    description,
    alternates: {
      canonical: `${BASE}/${loc}/review-trust`,
      languages: localeAlternates((l) => `${BASE}/${l}/review-trust`),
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-[#efe1db] bg-white px-4 py-4 text-center shadow-sm shadow-rose-100">
      <p className="text-3xl font-black tabular-nums text-[#2b2222] leading-none">{value}</p>
      <p className="mt-2 text-xs text-[#8a7a76] leading-snug">{label}</p>
    </div>
  );
}

const THAI_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateLabel(iso: string | null, th: boolean) {
  if (!iso) return th ? "ไม่ทราบวันที่" : "unknown date";
  const [y, m, d] = iso.split("-").map(Number);
  return th ? `${d} ${THAI_MONTHS[m - 1]} ${y}` : `${d} ${EN_MONTHS[m - 1]} ${y}`;
}

export default async function ReviewTrustPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: localeRaw } = await params;
  const locale = localeRaw as Locale;
  const th = locale === "th";

  // Counted from the catalogue at build time — see lib/review-trust.ts.
  const b = starBase();
  const s = starVsIngredients();
  const c = coverage();
  const fdaN = fdaCoverage();
  const n = (x: number) => x.toLocaleString("en-US");
  const asOf = dateLabel(b.asOfMain, th);

  const tips = [
    {
      tip: th ? "ดูรีวิว 1–3 ดาว ไม่ใช่แค่ 5 ดาว" : "Read the 1–3 star reviews, not just 5",
      status: "no" as const,
      body: th
        ? "ยังทำให้ไม่ได้: เรายังไม่มีเนื้อหารีวิวของ Konvy (มีเฉพาะดาวเฉลี่ยกับจำนวนรีวิว) ในหมวดที่มีรีวิว 20 ขึ้นไป แทบไม่มีสินค้าใดต่ำกว่า 4.5 ดาว จึงยิ่งต้องไปอ่านรีวิวต่ำสุดเอง"
        : "Not yet: we hold no Konvy review text, only the average and the count. Almost nothing with 20+ reviews scores below 4.5, so the low-star reviews are worth reading yourself.",
    },
    {
      tip: th ? "ระวังรีวิวที่พุ่งขึ้นในช่วงสั้น ๆ" : "Be wary of a sudden surge of reviews",
      status: "no" as const,
      body: th
        ? `ยังทำให้ไม่ได้: ข้อมูลของเราเป็นภาพ ณ วันที่ ${asOf} ครั้งเดียว ไม่มีประวัติว่ารีวิวเพิ่มเมื่อไร`
        : `Not yet: our data is a single snapshot taken around ${asOf}, with no history of when reviews arrived.`,
    },
    {
      tip: th ? "ตรวจรูปและข้อความซ้ำ" : "Check for duplicated photos and text",
      status: "no" as const,
      body: th ? "ยังทำให้ไม่ได้ ด้วยเหตุผลเดียวกับข้อแรก" : "Not yet, for the same reason as the first point.",
    },
    {
      tip: th ? "ระวังราคาถูกผิดปกติ" : "Beware of prices that are too low",
      status: "partly" as const,
      body: th
        ? `ทำให้บางส่วน: หน้าสินค้าแสดงราคาที่ Konvy พร้อมวันที่เก็บ เอาไว้เทียบ แต่ราคาส่วนใหญ่เก็บเมื่อ ${asOf} จึงเป็นราคาอ้างอิง ไม่ใช่ราคาวันนี้`
        : `Partly: each product page shows its Konvy price with the date it was collected, as a reference. Most were collected around ${asOf}, so it is a reference, not today's price.`,
    },
    {
      tip: th ? "ตรวจเลขจดแจ้ง อย. และส่วนผสม" : "Check the FDA notification number and ingredients",
      status: "yes" as const,
      body: th
        ? `ทำให้แล้ว: เทียบส่วนผสมจริงทุกตัวที่มีรายการส่วนผสม และจับคู่เลขจดแจ้ง อย. ได้ ${n(fdaN)} สินค้า (ดูในหน้าสินค้า) สินค้าที่ไม่มีเลขในหน้า = เราจับคู่ไม่ได้ ไม่ได้แปลว่าไม่ได้จดแจ้ง`
        : `Done: we read the real ingredient list wherever one exists, and matched an FDA notification number for ${n(fdaN)} products (on the product page). No number shown means we could not match it — not that it is unregistered.`,
    },
  ];
  const mark = { yes: "✓", partly: "△", no: "—" };

  return (
    <article className="prose max-w-2xl space-y-8">
      <header className="border-b border-neutral-100 pb-6">
        <h1 className="font-serif-display text-3xl font-semibold text-neutral-900">
          {th ? "รีวิว 5 ดาวเชื่อได้แค่ไหน" : "How far can 5-star reviews be trusted?"}
        </h1>
        <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
          {th
            ? `องค์กรผู้บริโภคเตือนเรื่องรีวิวปลอมและสินค้าปลอมบนแพลตฟอร์มออนไลน์ (รายงานโดย Post Today) เราเลยนับจากฐานข้อมูลสกินแคร์ ${n(c.products)} รายการของเราเองว่า ดาวรีวิวบอกอะไรได้บ้าง และบอกอะไรไม่ได้`
            : `Consumer groups are warning about fake reviews and counterfeit goods on online platforms (reported by Post Today). So we counted our own catalogue of ${n(c.products)} products to see what stars can and cannot tell you.`}
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-900">
          {th ? "1. ดาวสูงเกือบทุกตัว จึงแยกสินค้าไม่ออก" : "1. Almost everything scores high, so stars do not separate products"}
        </h2>
        <div className="grid grid-cols-3 gap-3">
          <Stat value={`${b.pctHigh}%`} label={th ? `ได้ ${HIGH_STAR} ดาวขึ้นไป` : `score ${HIGH_STAR}+`} />
          <Stat value={`${n(b.high)}/${n(b.rated)}`} label={th ? `สินค้าที่มีรีวิว ${MIN_REVIEWS}+ รายการ` : `products with ${MIN_REVIEWS}+ reviews`} />
          <Stat value={n(b.below45)} label={th ? "ต่ำกว่า 4.5 ดาว" : "score below 4.5"} />
        </div>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {th
            ? `นับจากสกินแคร์ที่อยู่ในอันดับของเรา ดาวเฉลี่ยของ Konvy เก็บเมื่อ ${asOf} เมื่อเกือบทุกตัวได้ดาวเท่ากัน ดาวจึงใช้เลือกไม่ได้ เราจึงให้ส่วนผสม 45% รีวิว 45% และความคุ้มค่า 10% แทนที่จะเชื่อดาวอย่างเดียว`
            : `Counted over the skincare in our rankings; Konvy's average star rating, collected ${asOf}. When nearly everything scores the same, the stars cannot be used to choose — which is why we weigh ingredients 45%, reviews 45% and value 10%.`}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-900">
          {th ? "2. ดาวสูง กับ ส่วนผสมที่ตรงปัญหา เป็นคนละเรื่อง" : "2. High stars and ingredients that fit the concern are different things"}
        </h2>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {th
            ? `สินค้าที่ได้ ${HIGH_STAR} ดาวขึ้นไปและมีรีวิว ${MANY_REVIEWS}+ รายการมี ${n(s.highlyRated)} ตัว:`
            : `${n(s.highlyRated)} products have ${HIGH_STAR}+ stars and ${MANY_REVIEWS}+ reviews:`}
        </p>
        <ul className="space-y-2 text-sm text-neutral-700 leading-relaxed list-disc pl-5">
          <li>
            {th
              ? `${n(s.noList)} ตัวไม่มีรายการส่วนผสมในข้อมูลของเรา จึงตรวจไม่ได้เลยว่าดาวสอดคล้องกับส่วนผสมหรือไม่`
              : `${n(s.noList)} have no ingredient list in our data, so we cannot check whether the stars match the ingredients.`}
          </li>
          <li>
            {th
              ? `${n(s.assessable)} ตัวมีรายการส่วนผสม ในนี้ ${n(s.noRelevantActive)} ตัวไม่พบสารออกฤทธิ์ที่เด่นชัดต่อปัญหาผิวใดเลย`
              : `${n(s.assessable)} have a list; ${n(s.noRelevantActive)} of those show no standout active for any skin concern.`}
          </li>
        </ul>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {th
            ? "กลุ่มหลังไม่ใช่ข้อบ่งชี้ว่าโกงรีวิว หลายตัวเป็นสำลี น้ำเช็ดเครื่องสำอาง หรือสินค้าที่ไม่ได้ขายด้วยสารออกฤทธิ์อยู่แล้ว เราแค่บอกว่าดาวของมันไม่ได้มาจากส่วนผสม"
            : "The latter is not a sign of fake reviews. Many are cotton pads, cleansing water or other products not sold on actives. We only say their stars do not come from ingredients."}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-900">
          {th ? "3. วิธีเช็กรีวิว 5 ข้อ และเราทำให้ได้แค่ไหน" : "3. Five ways to check reviews, and how many we do"}
        </h2>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {th ? "ข้อแนะนำ 5 ข้อมาจากรายงานของ " : "The five tips come from "}
          <a href={SOURCE_URL} rel="nofollow noopener" target="_blank" className="underline decoration-dotted hover:text-rose-500">
            Post Today
          </a>
          {th ? " ส่วนสถานะคือสิ่งที่เราทำให้ได้จริง ณ ตอนนี้" : "'s report; the status is what we actually do today."}
        </p>
        <div className="space-y-3">
          {tips.map((x) => (
            <Card key={x.tip} head={`${mark[x.status]} ${x.tip}`}>
              <p>{x.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif-display text-xl font-semibold text-neutral-900">
          {th ? "4. ข้อจำกัดของตัวเลขเหล่านี้" : "4. Limits of these numbers"}
        </h2>
        <ul className="space-y-2 text-sm text-neutral-700 leading-relaxed list-disc pl-5">
          <li>{th ? `ดาวและราคามาจาก Konvy แหล่งเดียว ส่วนใหญ่เก็บเมื่อ ${asOf} (ช่วงที่เก็บ ${dateLabel(b.asOfFrom, th)} ถึง ${dateLabel(b.asOfTo, th)})` : `Stars and prices come from Konvy alone, mostly collected ${asOf} (range ${dateLabel(b.asOfFrom, th)} to ${dateLabel(b.asOfTo, th)}).`}</li>
          <li>{th ? "เราไม่ได้บอกว่ารีวิวใดปลอม และไม่ได้กล่าวหาร้านหรือแบรนด์ใด เรามีแค่ตัวเลขดาวและรายการส่วนผสม" : "We do not say any review is fake and we accuse no shop or brand. We only have star numbers and ingredient lists."}</li>
          <li>{th ? "ไม่พบสินค้าใน Pantip ไม่ได้แปลว่าไม่ดี เราค้นได้เฉพาะบางกระทู้" : "Not being found on Pantip does not mean a product is bad; we only reach some threads."}</li>
          <li>{th ? "ตัวเลขทุกตัวในหน้านี้นับจากฐานข้อมูลตอนสร้างหน้า ไม่ได้พิมพ์ไว้ล่วงหน้า" : "Every figure on this page is counted from the catalogue when the page is built, not typed in."}</li>
        </ul>
      </section>

      <p className="text-sm text-neutral-600">
        <Link href={`/${locale}/methodology`} className="underline decoration-dotted hover:text-rose-500">
          {th ? "ดูวิธีให้คะแนนทั้งหมด" : "See the full scoring method"}
        </Link>
      </p>
    </article>
  );
}
