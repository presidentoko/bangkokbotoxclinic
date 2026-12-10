import type { Metadata } from 'next'
import { loadAllHospitals, isPublishedHospital, hospitalSlug } from '@/lib/hospitals'

const URL = 'https://www.thailandpethub.com/cat-boarding'
const TITLE = 'ฝากเลี้ยงแมว ราคาเท่าไร? รายชื่อโรงแรมแมวพร้อมเบอร์โทร'
const DESC = 'รายชื่อสถานที่รับฝากเลี้ยงแมวในกรุงเทพฯ เชียงใหม่ พัทยา และภูเก็ต พร้อมเบอร์โทรไว้สอบถามราคา และสิ่งที่ควรถามก่อนฝาก'

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { images: ['/opengraph-image'], title: TITLE, description: DESC, url: URL },
}

// Hand-picked: only places whose own listed name says they board cats (hotel / รับฝาก).
const IDS = new Set([
  'casa-de-cat-pet-hotel', 'pet-space-clinic-คลนกรกษาสตวเพทสเปซและฝากเลยง', 'kofuku-cat-hotel-sukhumvit-39',
  'แมวสบาย-cat-house-โรงแรมแมว', 'gatoperro-อาบนำตดขน-และ-โรงแรมแมว', 'โรงแรมแมวรบฝากเลยงแมว-cat-paw-inn',
  'โรงแรมแมวกตโต', 'โรงแรมแมว-chachu-cat-hotel', 'บานโจสขใจรกษาสตวโรงแรมแมวแฮปปแคท',
  'สขามากรม-โรงแรมแมว-si-kha-pet-grooming-cat-hotel', 'รบฝากแมวเชยงใหม-อาบนำตดขนแมว-by-cat-castle-โรงแรมแมว',
  'petopia-โรงแรมรบฝากแมว-อาบนำตดขนแมวเชยงใหม', 'mimon-grooming-and-hotel-for-cat-มมอนอาบนำตดขนแมว-โรงแรมแมว-เชยงใหม',
  'mamoru-pet-wellness-hotel-มาโมร-รกษาสตวและโรงแรมแมว', 'bokk-maow-pet-hotel', 'mao-mao-cat-hotel',
  'โรงแรมหมาแมว-hooui-pet-hotel', 'โรงแรมแมว-แคท-สเตชน-cat-station-hotel', 'โรงแรมแมวนองแสนด-sandycathotel',
])

const CITIES = [
  ['bangkok', 'กรุงเทพฯ'], ['chiangmai', 'เชียงใหม่'], ['pattaya', 'พัทยา'], ['phuket', 'ภูเก็ต'],
] as const

const QUESTIONS = [
  'ค่าฝากต่อคืนเท่าไร คิดต่อตัวหรือต่อห้อง และมีค่าอะไรเพิ่ม',
  'ต้องแสดงสมุดวัคซีนอะไรบ้าง และต้องถ่ายพยาธิ/กำจัดเห็บหมัดก่อนไหม',
  'แมวแยกห้องหรืออยู่รวมกับแมวบ้านอื่น',
  'ถ้าแมวป่วยหรือไม่กินอาหาร จะพาไปโรงพยาบาลไหน ใครออกค่าใช้จ่าย',
  'นำอาหาร ทราย และของใช้ของแมวไปเองได้ไหม',
  'ส่งรูปหรือวิดีโออัปเดตวันละกี่ครั้ง',
]

export default function CatBoardingPage() {
  // loadAllHospitals: the vet directory excludes pet hotels, which is exactly what this page lists.
  const places = loadAllHospitals().filter(h => IDS.has(h.id))
  return (
    <main className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-gray-900 mb-3">ฝากเลี้ยงแมว ราคาและสถานที่รับฝาก</h1>
      <p className="text-gray-600 text-sm leading-relaxed mb-6">
        เรายังไม่มีราคาที่ยืนยันได้จากสถานที่เหล่านี้ จึงไม่ใส่ตัวเลขประมาณ
        โทรสอบถามราคาจากเบอร์ด้านล่าง และใช้คำถามชุดนี้เปรียบเทียบก่อนตัดสินใจ
      </p>

      <section className="bg-white rounded-2xl border shadow-sm p-5 mb-6">
        <h2 className="font-black text-gray-900 text-base mb-3">ถามให้ครบก่อนฝาก</h2>
        <ul className="space-y-1.5 list-disc pl-5 text-sm text-gray-700">
          {QUESTIONS.map(q => <li key={q}>{q}</li>)}
        </ul>
      </section>

      {CITIES.map(([key, label]) => {
        const list = places.filter(h => h.city === key).sort((a, b) => (b.google_review_count ?? 0) - (a.google_review_count ?? 0))
        if (!list.length) return null
        return (
          <section key={key} className="bg-white rounded-2xl border shadow-sm p-5 mb-4">
            <h2 className="font-black text-gray-900 text-base mb-3">รับฝากแมว{label} ({list.length} แห่ง)</h2>
            <ul className="space-y-3">
              {list.map(h => (
                <li key={h.id} className="border-b border-gray-50 pb-3 last:border-0 text-sm">
                  {isPublishedHospital(h)
                    ? <a href={`/hospital/${hospitalSlug(h)}`} className="font-semibold text-gray-800 hover:text-orange-600">{h.name_th}</a>
                    : <p className="font-semibold text-gray-800">{h.name_th}</p>}
                  <p className="text-xs text-gray-500 mt-0.5">{h.address}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {h.phone && <a href={`tel:${h.phone.replace(/\s/g, '')}`} className="text-orange-600 mr-3">โทร {h.phone}</a>}
                    {h.google_rating ? `Google ${h.google_rating} (${h.google_review_count} รีวิว)` : null}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <p className="text-xs text-gray-400 mb-6">
        รายชื่อเลือกจากสถานที่ที่ระบุในชื่อว่าเป็นโรงแรมแมวหรือรับฝากเลี้ยง ไม่ใช่การจัดอันดับคุณภาพและไม่ครบทุกแห่ง บางแห่งอาจเป็นคลินิกที่รับฝากสัตว์เลี้ยงทั่วไป กรุณาโทรถามก่อนว่ารับแมวหรือไม่
        คะแนนมาจาก Google ณ วันที่เก็บข้อมูล เรียงตามจำนวนรีวิว
      </p>
      <p className="text-sm mb-8"><a href="/not-eating" className="text-orange-600 underline">แมวไม่กินข้าวหลังกลับจากฝากเลี้ยง ควรทำอย่างไร</a></p>
    </main>
  )
}
