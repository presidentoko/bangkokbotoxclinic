import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { localeOgImage } from "@/lib/i18n";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd } from "@/lib/schema";

const BASE = "https://bangkokfillers.com";
const URL_ = `${BASE}/th/guide/acne-dark-spots`;
export const revalidate = false;
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: "th" }];
}

const AAD = "https://www.aad.org/public/everyday-care/skin-care-secrets/routine/fade-dark-spots";
const DERMNET = "https://dermnetnz.org/topics/postinflammatory-hyperpigmentation";

const TITLE = "รอยดำจากสิว กี่วันหาย? ระยะเวลาและวิธีดูแล";
const DESC = "รอยดำมักใช้เวลาเป็นเดือน ไม่ใช่เป็นวัน สรุปข้อมูลจากสมาคมแพทย์ผิวหนังอเมริกัน (AAD) และ DermNet เรื่องระยะเวลา กันแดด ส่วนผสม และเมื่อไรควรพบแพทย์";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESC,
    alternates: { canonical: URL_ },
    openGraph: { title: TITLE, description: DESC, url: URL_, images: [localeOgImage("th")] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [localeOgImage("th").url] },
  };
}

const FAQ = [
  {
    q: "รอยดำจากสิว กี่วันหาย?",
    a: "ไม่มีจำนวนวันที่แน่นอน AAD ระบุว่ารอยที่เข้มกว่าสีผิวเดิมไม่กี่เฉดมักจางลงภายใน 6 ถึง 12 เดือน ส่วนรอยที่สีอยู่ลึกอาจใช้เวลาหลายปี",
  },
  {
    q: "ทำไมต้องทากันแดด?",
    a: "AAD ระบุว่าการดูแลรอยดำที่ได้ผลเริ่มจากกันแดด แนะนำ SPF 30 ขึ้นไป ปกป้องแบบ broad-spectrum กันน้ำ และชนิดมีสีที่มีไอรอนออกไซด์ ทาซ้ำทุก 2 ชั่วโมงและหลังว่ายน้ำหรือเหงื่อออก ส่วน DermNet แนะนำ SPF 50+ ทุกวัน",
  },
  {
    q: "ส่วนผสมอะไรที่แพทย์ผิวหนังกล่าวถึง?",
    a: "AAD กล่าวถึง azelaic acid, glycolic acid, kojic acid, วิตามินซี และกลุ่มเรตินอยด์ (บางชนิดเป็นยา) DermNet กล่าวถึง niacinamide และ arbutin ด้วย การที่มีชื่ออยู่ในรายการไม่ได้รับรองว่าผลิตภัณฑ์ใดจะได้ผลกับทุกคน",
  },
  {
    q: "เมื่อไรควรพบแพทย์ผิวหนัง?",
    a: "เมื่อดูแลเองแล้วไม่ได้ผลตามที่ต้องการ AAD ระบุว่ารอยบางชนิดอาจต้องใช้ยาที่แพทย์สั่ง หากตั้งครรภ์ ให้นมบุตร หรือกำลังรักษาสิวอยู่ ควรถามแพทย์หรือเภสัชกรก่อนใช้ส่วนผสมใหม่",
  },
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "th") notFound();
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222]">รอยดำจากสิว กี่วันหาย</h1>
        <p className="text-base text-neutral-600 max-w-prose">
          คำตอบสั้น ๆ คือมักนับเป็นเดือน ไม่ใช่วัน หน้านี้สรุปจากแหล่งข้อมูลด้านผิวหนังที่ระบุไว้ท้ายหน้า ไม่ใช่การวินิจฉัยหรือคำแนะนำเฉพาะบุคคล
        </p>
      </header>

      <section className="space-y-3">
        {FAQ.map(({ q, a }) => (
          <div key={q} className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 space-y-1.5">
            <h2 className="font-semibold text-base text-[#2b2222]">{q}</h2>
            <p className="text-sm text-neutral-600">{a}</p>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-serif-display text-xl font-semibold text-[#2b2222]">ข้อควรระวัง</h2>
        <p className="text-sm text-neutral-600 max-w-prose">
          AAD เตือนว่าห้ามใช้น้ำยาฟอกขาวทาผิว และผลิตภัณฑ์นำเข้าบางชนิดอาจมีสเตียรอยด์หรือปรอทโดยไม่แจ้งบนฉลาก ควรทดสอบการแพ้ก่อนใช้ผลิตภัณฑ์ใหม่กับใบหน้า
        </p>
      </section>

      <p className="text-sm text-neutral-600 flex flex-wrap gap-3">
        <Link href="/th/sunscreen" className="underline">กันแดดทาหน้า</Link>
        <Link href="/th/whitening" className="underline">สกินแคร์ลดฝ้า/หน้าใส</Link>
        <Link href="/th/ingredient/niacinamide" className="underline">ไนอาซินาไมด์</Link>
        <Link href="/th/acne" className="underline">สกินแคร์ลดสิว</Link>
      </p>

      <p className="text-xs text-neutral-500">
        แหล่งข้อมูล (ตรวจเมื่อ 9 ธันวาคม 2026):{" "}
        <a href={AAD} className="underline" rel="noopener">American Academy of Dermatology</a>
        {" · "}
        <a href={DERMNET} className="underline" rel="noopener">DermNet: Postinflammatory hyperpigmentation</a>
      </p>

      <JsonLd data={faqLd(FAQ)} />
      <JsonLd data={breadcrumbLd([{ name: "BangkokFillers", url: `${BASE}/th` }, { name: "รอยดำจากสิว", url: URL_ }])} />
    </article>
  );
}
