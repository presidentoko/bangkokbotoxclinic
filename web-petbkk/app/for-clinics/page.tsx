import type { Metadata } from 'next'
import { loadHospitals, hospitalSlug } from '@/lib/hospitals'
import { getLicense, LICENSE_SOURCE } from '@/lib/licenses'
import BadgePicker, { type BadgeClinic } from '@/components/BadgePicker'
import shoutouts from '@/data/clinic-shoutouts.json'

const SHARE = (shoutouts as { clinics: Record<string, { lines: { kind: string; th: string }[] }> }).clinics

export const metadata: Metadata = {
  title: 'สำหรับคลินิก: ป้ายยืนยันใบอนุญาตสถานพยาบาลสัตว์',
  description:
    'คลินิกและโรงพยาบาลสัตว์ที่พบในทะเบียนกรมปศุสัตว์ นำป้ายแสดงเลขใบอนุญาตไปติดบนเว็บไซต์หรือเพจได้ฟรี และแจ้งแก้ไขข้อมูลคลินิกของคุณ',
  alternates: { canonical: 'https://www.thailandpethub.com/for-clinics' },
}

export default function ForClinicsPage() {
  const clinics: BadgeClinic[] = loadHospitals()
    .map(h => ({ h, slug: hospitalSlug(h), lic: getLicense(h.id) }))
    .filter(x => x.lic || SHARE[x.slug])
    .map(({ h, slug, lic }) => ({
      slug,
      name: h.name_th || h.name_en,
      license_no: lic?.license_no ?? null,
      share: SHARE[slug] ? SHARE[slug].lines.map(l => l.th) : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'th'))
  const licensed = clinics.filter(c => c.license_no).length
  const shared = clinics.filter(c => c.share).length

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">สำหรับคลินิกและโรงพยาบาลสัตว์</h1>
        <p className="text-gray-700">
          เจ้าของสัตว์เลี้ยงถามเราบ่อยที่สุดว่า “ที่นี่มีใบอนุญาตไหม” เราจึงจับคู่คลินิก {licensed} แห่งกับ
          ทะเบียนสถานพยาบาลสัตว์ของ{LICENSE_SOURCE.publisher} (ดึงข้อมูลเมื่อ {LICENSE_SOURCE.retrieved})
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">1. ภาพสำหรับโพสต์ และป้ายแสดงเลขใบอนุญาต (ฟรี)</h2>
        <p className="text-gray-700">
          คลินิก {shared} แห่งมีภาพสรุปพร้อมโพสต์ — เช่น ตอบรีวิวแม้ถูกติ, มีเจ้าของพาสัตว์พิเศษมารักษา,
          หรือมีรีวิวจากเจ้าของชาวต่างชาติ ทุกข้อเป็นตัวเลขที่นับจากรีวิว Google ไม่ใช่การจัดอันดับ
        </p>
        <p className="text-gray-700">
          ติดบนเว็บไซต์ของคลินิก คนที่คลิกจะเห็นหน้าคลินิกของคุณพร้อมเลขใบอนุญาตและลิงก์ไปยังทะเบียนต้นทาง
          ป้ายนี้บอกเพียงว่า <b>พบชื่อในทะเบียน</b> — ไม่ใช่การรับรองคุณภาพหรือการจัดอันดับ และไม่มีผลต่อลำดับบนเว็บไซต์
        </p>
        <BadgePicker clinics={clinics} />
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">2. แก้ไข หรือเพิ่มข้อมูลคลินิก</h2>
        <p className="text-gray-700">
          เวลาทำการ ราคาพื้นฐาน สัตว์ที่รับรักษา หรือแผนกเฉพาะทาง — ส่งมาพร้อมแหล่งที่ตรวจสอบได้ (เว็บไซต์ เพจ หรือป้ายราคา)
          ทาง <a href="/contact" className="underline">หน้าติดต่อ</a> เราจะใส่แหล่งที่มาไว้ทุกครั้ง และไม่เขียนข้อความโฆษณาแทนคลินิก
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">3. ลงโฆษณา</h2>
        <p className="text-gray-700">
          แยกจากข้อมูลข้างบนทั้งหมด และติดป้าย “ผู้สนับสนุน” เสมอ — ดู <a href="/advertise" className="underline">รายละเอียด</a>
        </p>
      </section>
    </main>
  )
}
