import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { localeOgImage } from "@/lib/i18n";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd } from "@/lib/schema";

const BASE = "https://bangkokfillers.com";
const URL_ = `${BASE}/th/guide/what-is-cleansing`;
export const revalidate = false;
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: "th" }];
}

const AAD_REMOVE = "https://www.aad.org/public/everyday-care/skin-care-basics/care/how-to-remove-makeup";
const AAD_WASH = "https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101";

const TITLE = "คลีนซิ่ง คืออะไร? ไมเซลลาร์ ออยล์ บาล์ม ต่างกันอย่างไร";
const DESC =
  "คลีนซิ่งคือผลิตภัณฑ์ช่วยละลายเครื่องสำอางและกันแดดก่อนล้างหน้า สรุปความต่างของไมเซลลาร์ คลีนซิ่งออยล์ บาล์ม และดับเบิลคลีนซิ่ง ตามคำแนะนำของสมาคมแพทย์ผิวหนังอเมริกัน (AAD)";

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
    q: "คลีนซิ่ง คืออะไร?",
    a: "ในหน้านี้ คลีนซิ่งหมายถึงผลิตภัณฑ์ล้างเครื่องสำอาง เช่น ไมเซลลาร์วอเตอร์ คลีนซิ่งออยล์ และคลีนซิ่งบาล์ม AAD แนะนำว่าถ้าแต่งหน้าหนัก ใช้เครื่องสำอางติดทน หรือกันแดดกันน้ำ อาจใช้ผลิตภัณฑ์เหล่านี้ละลายออกก่อนแล้วล้างด้วยน้ำอุ่น",
  },
  {
    q: "ไมเซลลาร์ คลีนซิ่งออยล์ และคลีนซิ่งบาล์ม ต่างกันอย่างไร?",
    a: "ตามข้อมูลของ AAD ไมเซลลาร์วอเตอร์เหมาะกับผิวแพ้ง่าย ผิวแห้ง หรือการแต่งหน้าบาง ๆ เพราะเช็ดออกได้โดยไม่ต้องถูมาก คลีนซิ่งออยล์เหมาะกับผิวมันหรือผิวเป็นสิวง่าย และช่วยกับเครื่องสำอางหนักได้ทุกสภาพผิว ส่วนคลีนซิ่งบาล์มเป็นเนื้อแข็งที่กลายเป็นน้ำมันเมื่อนวดบนผิว ควรใช้ตามวิธีบนฉลาก",
  },
  {
    q: "ดับเบิลคลีนซิ่ง คืออะไร ต้องทำทุกคนไหม?",
    a: "คือการล้างสองขั้น ขั้นแรกใช้ผลิตภัณฑ์สูตรน้ำมัน (ออยล์หรือบาล์ม) ขั้นที่สองใช้คลีนเซอร์สูตรอ่อนโยน ซึ่งมักเป็นสูตรน้ำ AAD ระบุว่าช่วยได้เมื่อแต่งหน้าหนัก ใช้รองพื้นติดทน หรือกันแดดกันน้ำ ถ้าแต่งหน้าน้อยล้างครั้งเดียวอาจพอ และการล้างมากเกินไปก็เป็นปัญหาได้เช่นกัน",
  },
  {
    q: "ใช้แผ่นเช็ดเครื่องสำอางแทนได้ไหม?",
    a: "ใช้ได้ในยามจำเป็นเพราะสะดวก แต่ไม่ใช่วิธีที่ดีที่สุดสำหรับใช้ทุกวัน แผ่นเช็ดอาจทิ้งคราบและสารทำความสะอาดที่ระคายผิว ถ้ายังรู้สึกไม่สะอาดให้ล้างด้วยคลีนเซอร์ ไม่ควรถูแรงขึ้น คนที่เป็นผิวหนังอักเสบ โรซาเซีย หรือผิวแพ้ง่าย ควรใช้วิธีเดิมของตัวเอง",
  },
  {
    q: "ล้างหน้าอย่างไรให้ถูกวิธี?",
    a: "AAD แนะนำให้ใช้คลีนเซอร์อ่อนโยน ไม่มีเม็ดขัด ไม่มีแอลกอฮอล์ ใช้ปลายนิ้วกับน้ำอุ่นเล็กน้อย ไม่ขัดถู แล้วซับให้แห้ง ถ้าผิวแห้งหรือคันให้ทามอยส์เจอไรเซอร์ ล้างไม่เกินวันละ 2 ครั้ง (เช้าและก่อนนอน) และหลังเหงื่อออกมาก",
  },
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "th") notFound();
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222]">คลีนซิ่ง คืออะไร</h1>
        <p className="text-base text-neutral-600 max-w-prose">
          คำตอบสั้น ๆ คือผลิตภัณฑ์ช่วยละลายเครื่องสำอางและกันแดดออกจากผิว หน้านี้สรุปจากคำแนะนำของสมาคมแพทย์ผิวหนังอเมริกัน (AAD) ตามแหล่งข้อมูลท้ายหน้า ไม่ใช่คำแนะนำเฉพาะบุคคล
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

      <p className="text-sm text-neutral-600 flex flex-wrap gap-3">
        <Link href="/th/acne/cleanser" className="underline">คลีนเซอร์สำหรับผิวเป็นสิว</Link>
        <Link href="/th/sensitive/cleanser" className="underline">คลีนเซอร์สำหรับผิวแพ้ง่าย</Link>
        <Link href="/th/guide/sunscreen-expiry" className="underline">ครีมกันแดดหมดอายุกี่ปี</Link>
      </p>

      <p className="text-xs text-neutral-500">
        แหล่งข้อมูล (ตรวจเมื่อ 10 ธันวาคม 2026):{" "}
        <a href={AAD_REMOVE} className="underline" rel="noopener">AAD: How to remove makeup</a>
        {" · "}
        <a href={AAD_WASH} className="underline" rel="noopener">AAD: Face washing 101</a>
      </p>

      <JsonLd data={faqLd(FAQ)} />
      <JsonLd data={breadcrumbLd([{ name: "BangkokFillers", url: `${BASE}/th` }, { name: "คลีนซิ่ง คืออะไร", url: URL_ }])} />
    </article>
  );
}
