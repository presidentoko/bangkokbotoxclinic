import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/i18n";
import Header from "@/components/Header";

// 2026-12-10 "ผม ร่วง กี่ เส้น ต่อ วัน": 태국어만. 수치는 아래 SOURCES 3곳에 적힌 것만 (2026-12-10 확인).
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ lang: "th" }];
}

const URL = `${SITE.origin}/th/guide/hair-shedding/`;
const TITLE = "ผมร่วงกี่เส้นต่อวันถึงปกติ? ตัวเลขจากแหล่งข้อมูลการแพทย์";
const DESCRIPTION = "โดยทั่วไปผมร่วงวันละ 50–100 เส้นถือว่าปกติ ดูว่าอะไรทำให้ผมร่วงมากขึ้นชั่วคราว นานแค่ไหนจึงดีขึ้น และเมื่อไรควรพบแพทย์ พร้อมลิงก์แหล่งอ้างอิง";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
};

const SOURCES = [
  { name: "American Academy of Dermatology (AAD): Hair loss or shedding?", url: "https://www.aad.org/public/diseases/hair-loss/insider/shedding" },
  { name: "NHS (สหราชอาณาจักร): Hair loss", url: "https://www.nhs.uk/conditions/hair-loss/" },
  { name: "Cleveland Clinic: Telogen Effluvium", url: "https://my.clevelandclinic.org/health/diseases/24486-telogen-effluvium" },
];

const FAQS = [
  { q: "ผมร่วงกี่เส้นต่อวันถือว่าปกติ?", a: "AAD และ NHS ระบุว่าการร่วงวันละ 50–100 เส้นเป็นเรื่องปกติ ส่วน Cleveland Clinic ระบุว่าคนที่สุขภาพดีส่วนใหญ่ผมร่วงได้ถึงวันละ 100 เส้น" },
  { q: "หลังคลอดผมร่วงเยอะ ปกติไหม?", a: "AAD ระบุว่าคุณแม่อาจเห็นผมร่วงมากขึ้นประมาณ 2 เดือนหลังคลอด และมักร่วงมากที่สุดราว 4 เดือนหลังคลอด ถ้ากังวลควรปรึกษาแพทย์" },
  { q: "ผมร่วงจากความเครียดหรือหลังป่วย จะกลับมาไหม?", a: "AAD ระบุว่าเมื่อสิ่งกระตุ้นหายไป ผมมักกลับมาหนาตามปกติภายใน 6–9 เดือน แต่ถ้าสิ่งกระตุ้นยังอยู่ ผมอาจร่วงต่อเนื่องได้นาน" },
];

export default function HairSheddingPage() {
  const h2 = "font-display text-2xl font-bold tracking-tighter-display mb-3";
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <Header lang="th" />
      <main lang="th" className="space-y-8 pt-2 leading-relaxed">
        <header>
          <h1 className="font-display text-3xl font-bold leading-snug sm:text-4xl">ผมร่วงกี่เส้นต่อวันถึงปกติ?</h1>
          <p className="mt-4">
            โดยทั่วไป <strong>ผมร่วงวันละ 50–100 เส้นถือว่าปกติ</strong> (ข้อมูลจาก AAD และ NHS)
            หากร่วงมากกว่าเดิมอย่างชัดเจน อาจเป็นภาวะผมผลัดมากกว่าปกติ ที่เรียกว่า telogen effluvium
            ซึ่ง Cleveland Clinic ระบุว่าอาจร่วงได้ถึงวันละ 300 เส้น
          </p>
        </header>

        <section>
          <h2 className={h2}>ผมผลัดเยอะ กับ ผมร่วงจนไม่ขึ้นใหม่ ต่างกันอย่างไร</h2>
          <p>
            AAD แยกสองอย่างนี้ออกจากกัน การผลัดผมมากผิดปกติ (telogen effluvium) คือเส้นผมร่วงมากกว่าที่เคยในแต่ละวัน
            ส่วนผมร่วงแบบที่เรียกว่า anagen effluvium เกิดเมื่อมีบางอย่างหยุดไม่ให้เส้นผมงอก และผมจะไม่ขึ้นใหม่จนกว่าสาเหตุนั้นจะหยุด
            บางคนมีทั้งสองอย่างพร้อมกัน แพทย์ผิวหนังช่วยแยกได้
          </p>
        </section>

        <section>
          <h2 className={h2}>อะไรทำให้ผมร่วงมากขึ้นชั่วคราว</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>ไข้สูง หรือเพิ่งหายจากการเจ็บป่วย</li>
            <li>การคลอดบุตร</li>
            <li>การผ่าตัด</li>
            <li>ความเครียดมาก เช่น ดูแลคนป่วยในครอบครัว หย่าร้าง ตกงาน</li>
            <li>น้ำหนักลดมากหรือลดเร็ว (AAD ยกตัวอย่างการลดตั้งแต่ 20 ปอนด์ หรือราว 9 กก.)</li>
            <li>หยุดกินยาคุมกำเนิด</li>
            <li>ภาวะไทรอยด์ทำงานมากหรือน้อยเกินไป ขาดธาตุเหล็ก หรืออาหารที่มีโปรตีนไม่พอ</li>
            <li>ยาบางชนิด ถ้าสงสัยว่ายาเป็นสาเหตุ ให้ปรึกษาแพทย์ก่อน อย่าหยุดยาเอง</li>
          </ul>
        </section>

        <section>
          <h2 className={h2}>เริ่มร่วงเมื่อไร และนานแค่ไหน</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>มักสังเกตเห็นหลังเหตุกระตุ้นไปแล้ว 2–3 เดือน จึงควรย้อนดูว่าช่วงก่อนหน้านั้นเกิดอะไรขึ้น</li>
            <li>ชนิดเฉียบพลันเป็นไม่เกิน 6 เดือน ถ้านานกว่านั้นถือเป็นชนิดเรื้อรัง (Cleveland Clinic)</li>
            <li>เมื่อสิ่งกระตุ้นหายไป ผมมักกลับมาหนาตามปกติภายใน 6–9 เดือน (AAD)</li>
          </ul>
        </section>

        <section>
          <h2 className={h2}>เมื่อไรควรพบแพทย์</h2>
          <p>
            NHS แนะนำให้พบแพทย์ถ้ากังวลเรื่องผมร่วง และควรพบก่อนคิดจะไปใช้บริการคลินิกเส้นผมเชิงพาณิชย์
            AAD ระบุว่าแพทย์ผิวหนังบอกได้ว่าเป็นผมผลัดหรือผมร่วง และยิ่งเริ่มรักษาเร็วผลยิ่งดี
            ถ้ากำลังคิดเรื่องปลูกผม ควรให้แพทย์วินิจฉัยสาเหตุก่อน
          </p>
          <p className="mt-3">
            <Link href="/th/hair-transplant-cost/" className="underline">ดูราคาปลูกผมที่คลินิกในไทยประกาศไว้ →</Link>
          </p>
        </section>

        <section>
          <h2 className={h2}>คำถามที่พบบ่อย</h2>
          <div className="space-y-4">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="font-bold">{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="text-sm muted">
          <h2 className="font-bold mb-1">แหล่งอ้างอิง (ตรวจสอบเมื่อ 10 ธันวาคม 2569)</h2>
          <ul className="list-disc pl-5">
            {SOURCES.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noopener" className="underline">{s.name}</a></li>
            ))}
          </ul>
          <p className="mt-2">ข้อมูลทั่วไปเท่านั้น ไม่ใช่คำวินิจฉัยหรือคำแนะนำทางการแพทย์</p>
        </section>

        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }),
        }} />
      </main>
    </div>
  );
}
