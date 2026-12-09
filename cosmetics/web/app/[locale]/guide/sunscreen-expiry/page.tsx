import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { localeOgImage } from "@/lib/i18n";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, breadcrumbLd } from "@/lib/schema";

const BASE = "https://bangkokfillers.com";
const URL_ = `${BASE}/th/guide/sunscreen-expiry`;
export const revalidate = false;
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: "th" }];
}

const FDA = "https://www.fda.gov/drugs/understanding-over-counter-medicines/sunscreen-how-help-protect-your-skin-sun";

const TITLE = "ครีมกันแดดหมดอายุกี่ปี? วิธีเช็กวันหมดอายุและเก็บให้ถูก";
const DESC =
  "ตามข้อมูลของ FDA สหรัฐฯ ครีมกันแดดที่ไม่มีวันหมดอายุบนฉลากควรถือว่าหมดอายุหลังซื้อ 3 ปี สรุปวิธีเช็กวันหมดอายุ การเก็บรักษา และเมื่อไรควรทิ้ง";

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
    q: "ครีมกันแดดหมดอายุกี่ปี?",
    a: "FDA สหรัฐฯ ระบุว่ายาที่ไม่ต้องใช้ใบสั่งแพทย์ต้องมีวันหมดอายุบนฉลาก ยกเว้นผู้ผลิตทดสอบความคงตัวแล้วพบว่าผลิตภัณฑ์คงสภาพได้อย่างน้อย 3 ปี ดังนั้นครีมกันแดดที่ไม่มีวันหมดอายุควรถือว่าหมดอายุหลังซื้อ 3 ปี",
  },
  {
    q: "ถ้าไม่มีวันหมดอายุบนหลอด ควรทำอย่างไร?",
    a: "FDA แนะนำว่าอย่าใช้ครีมกันแดดที่ไม่มีวันหมดอายุและซื้อมานานเกิน 3 ปี ถ้าไม่แน่ใจว่าซื้อมานานแค่ไหน FDA แนะนำให้ทิ้ง",
  },
  {
    q: "ครีมกันแดดหมดอายุแล้วยังใช้ได้ไหม?",
    a: "FDA แนะนำให้ทิ้งครีมกันแดดที่หมดอายุ เพราะอาจไม่ปลอดภัยและไม่ได้ผลเหมือนเดิมอีกต่อไป สมาคมแพทย์ผิวหนังอเมริกัน (AAD) ก็ระบุว่าคนที่แดดเผามักไม่ได้ทาซ้ำ ทาน้อยเกินไป หรือใช้ครีมกันแดดที่หมดอายุ",
  },
  {
    q: "เก็บครีมกันแดดอย่างไร?",
    a: "FDA แนะนำไม่ให้วางภาชนะครีมกันแดดไว้กลางแดดโดยตรง และฉลากต้องมีข้อความให้เก็บผลิตภัณฑ์ให้พ้นความร้อนสูงและแสงแดดโดยตรง ในประเทศร้อนอย่างไทย ควรเลี่ยงการทิ้งหลอดไว้ในรถหรือกลางแดด",
  },
];

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "th") notFound();
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-serif-display text-2xl sm:text-4xl font-semibold text-[#2b2222]">ครีมกันแดดหมดอายุกี่ปี</h1>
        <p className="text-base text-neutral-600 max-w-prose">
          คำตอบสั้น ๆ ตามข้อมูล FDA สหรัฐฯ คือถ้าไม่มีวันหมดอายุบนฉลาก ให้ถือว่าหมดอายุ 3 ปีหลังซื้อ หน้านี้สรุปจากแหล่งข้อมูลที่ระบุไว้ท้ายหน้า ไม่ใช่คำแนะนำเฉพาะบุคคล ผลิตภัณฑ์ในไทยควรดูวันหมดอายุตามฉลากของผู้ผลิตเป็นหลัก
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
        <Link href="/th/sunscreen" className="underline">กันแดดทาหน้า</Link>
        <Link href="/th/guide/acne-dark-spots" className="underline">รอยดำจากสิว กี่วันหาย</Link>
      </p>

      <p className="text-xs text-neutral-500">
        แหล่งข้อมูล (ตรวจเมื่อ 9 ธันวาคม 2026):{" "}
        <a href={FDA} className="underline" rel="noopener">FDA: Sunscreen: How to Help Protect Your Skin from the Sun</a>
        {" · "}
        <a href="https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen" className="underline" rel="noopener">AAD: How to apply sunscreen</a>
      </p>

      <JsonLd data={faqLd(FAQ)} />
      <JsonLd data={breadcrumbLd([{ name: "BangkokFillers", url: `${BASE}/th` }, { name: "ครีมกันแดดหมดอายุ", url: URL_ }])} />
    </article>
  );
}
