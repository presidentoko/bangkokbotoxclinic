import type { Metadata } from 'next'
import RelatedGuides from '@/components/RelatedGuides'

export const metadata: Metadata = {
  title: 'ทำหมันสุนัขและแมว — ประโยชน์ ราคาแต่ละที่ต่างกัน และการฟื้นตัว | ThailandPetHub',
  description: 'คู่มือทำหมันสัตว์เลี้ยงครบถ้วน ประโยชน์ของการทำหมัน อายุที่เหมาะสม แนวทางเปรียบเทียบราคา และการดูแลหลังผ่าตัด ทั้งสุนัขและแมวตัวผู้-ตัวเมีย',
  alternates: { canonical: 'https://www.thailandpethub.com/neutering' },
  keywords: ['ทำหมันสุนัข', 'ทำหมันแมว', 'ราคาทำหมัน', 'ทำหมันดีไหม', 'หมันสุนัขตัวเมีย'],
  openGraph: {
    images: ['/opengraph-image'],
    title: 'ทำหมันสุนัขและแมว — ประโยชน์ ราคาแต่ละที่ต่างกัน และการฟื้นตัว',
    description: 'คู่มือทำหมันสัตว์เลี้ยงครบถ้วน ประโยชน์ อายุที่เหมาะสม ราคา และการดูแลหลัง',
    url: 'https://www.thailandpethub.com/neutering',
  },
}

function NeuteringSchemaLd() {
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'ทำหมันสุนัขและแมวราคาเท่าไหร่?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'ราคาทำหมันแต่ละคลินิกไม่เท่ากัน ขึ้นกับเพศ ขนาด อายุ ค่ายาสลบ และการตรวจเลือดก่อนผ่าตัด ควรโทรสอบถามราคารวมจากคลินิกโดยตรง กรมปศุสัตว์ (กองสวัสดิภาพสัตว์และสัตวแพทย์บริการ) เปิดให้ลงทะเบียนจองคิวทำหมันออนไลน์ (ประกาศ 26 ธ.ค. 2568) ดูเงื่อนไขและค่าใช้จ่ายจากประกาศของกรมปศุสัตว์',
        },
      },
      {
        '@type': 'Question',
        name: 'ควรทำหมันเมื่ออายุเท่าไหร่?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'สุนัขพันธุ์เล็ก-กลาง: 6 เดือน, สุนัขพันธุ์ใหญ่: 9-12 เดือน แมว: 4-6 เดือน หรือก่อนเป็นสัด บางสัตวแพทย์แนะนำทำก่อนเป็นสัดครั้งแรกเพื่อลดความเสี่ยงมะเร็งเต้านม',
        },
      },
      {
        '@type': 'Question',
        name: 'ทำหมันแล้วสัตว์เลี้ยงจะอ้วนไหม?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'ทำหมันทำให้อัตราการเผาผลาญลดลงเล็กน้อย แต่ถ้าควบคุมอาหารและออกกำลังกายเหมาะสม สัตว์เลี้ยงจะไม่อ้วน แนะนำเปลี่ยนเป็นอาหารสูตร "หลังทำหมัน" ที่มีแคลอรีต่ำกว่า',
        },
      },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
}

const BENEFITS = [
  { icon: '🩺', title: 'ลดความเสี่ยงโรค', items: ['ป้องกันมะเร็งเต้านม (การทำหมันก่อนเป็นสัดช่วยลดความเสี่ยง ปรึกษาสัตวแพทย์เรื่องช่วงอายุที่เหมาะสม)', 'ป้องกันมดลูกอักเสบ (pyometra) ซึ่งอันตรายถึงชีวิต', 'ป้องกันมะเร็งอัณฑะในตัวผู้', 'ลดความเสี่ยงต่อมลูกหมากอักเสบ'] },
  { icon: '😌', title: 'พฤติกรรมดีขึ้น', items: ['ลดความก้าวร้าวที่มาจากฮอร์โมน', 'ลดการทำเครื่องหมายอาณาเขตด้วยปัสสาวะ', 'แมวตัวผู้ร้องน้อยลง เดินออกหาคู่น้อยลง', 'ลดความเสี่ยงอุบัติเหตุจากการออกไปหาคู่'] },
  { icon: '🌍', title: 'ลดปัญหาสัตว์จรจัด', items: ['ลดจำนวนลูกที่ไม่ต้องการ', 'ลดสัตว์จรจัดในระยะยาว', 'ช่วยให้สัตว์พักพิงมีทรัพยากรดูแลสัตว์มากขึ้น'] },
]


const AGE_GUIDE = [
  { animal: 'แมวตัวผู้', age: '4-6 เดือน', note: 'ก่อนเริ่มทำเครื่องหมายกลิ่น' },
  { animal: 'แมวตัวเมีย', age: '4-6 เดือน', note: 'ก่อนเป็นสัดครั้งแรก' },
  { animal: 'สุนัขตัวผู้ (พันธุ์เล็ก-กลาง)', age: '6 เดือน', note: 'หลังฟันแท้ขึ้นครบ' },
  { animal: 'สุนัขตัวผู้ (พันธุ์ใหญ่)', age: '9-12 เดือน', note: 'รอให้โตเต็มที่ก่อน' },
  { animal: 'สุนัขตัวเมีย (พันธุ์เล็ก-กลาง)', age: '6 เดือน', note: 'ก่อนเป็นสัดครั้งแรก ถ้าทำได้' },
  { animal: 'สุนัขตัวเมีย (พันธุ์ใหญ่)', age: '9-18 เดือน', note: 'ปรึกษาสัตวแพทย์' },
]

export default function NeuteringPage() {
  return (
    <main className="max-w-3xl mx-auto">
      <NeuteringSchemaLd />

      <nav className="text-xs text-gray-400 mb-4">
        <a href="/" className="hover:text-orange-600">หน้าหลัก</a>
        <span className="mx-1.5">›</span>
        <span className="text-gray-600">ทำหมันสัตว์เลี้ยง</span>
      </nav>

      <h1 className="text-3xl font-black text-gray-900 mb-3">✂️ ทำหมันสุนัขและแมว</h1>
      <p className="text-gray-600 text-sm leading-relaxed mb-8 max-w-2xl">
        การทำหมัน (spay/neuter) เป็นหนึ่งในสิ่งที่ดีที่สุดที่คุณทำให้สัตว์เลี้ยงได้
        ช่วยยืดอายุ ป้องกันโรคร้ายแรง และลดพฤติกรรมที่ไม่พึงประสงค์
      </p>

      {/* Benefits */}
      <div className="space-y-4 mb-6">
        {BENEFITS.map(b => (
          <section key={b.title} className="bg-white rounded-2xl border shadow-sm p-5">
            <h2 className="font-black text-gray-900 text-base mb-3 flex items-center gap-2">
              {b.icon} {b.title}
            </h2>
            <ul className="space-y-1.5">
              {b.items.map(item => (
                <li key={item} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-green-500 font-bold mt-0.5 flex-shrink-0">✓</span>{item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Age guide */}
      <section className="bg-white rounded-2xl border shadow-sm p-6 mb-6">
        <h2 className="font-black text-gray-900 text-lg mb-4">📅 อายุที่เหมาะสม</h2>
        <div className="space-y-0">
          {AGE_GUIDE.map((a, i) => (
            <div key={i} className="flex items-start gap-3 py-2.5 border-b border-gray-50 last:border-0">
              <div className="flex-1">
                <p className="text-sm font-semibold text-gray-800">{a.animal}</p>
                <p className="text-xs text-gray-400 mt-0.5">{a.note}</p>
              </div>
              <span className="text-sm font-bold text-orange-500 flex-shrink-0">{a.age}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Price */}
      <section className="bg-white rounded-2xl border shadow-sm p-6 mb-6">
        <h2 className="font-black text-gray-900 text-lg mb-4">💰 ราคาทำหมัน — ต่างกันที่ไหนบ้าง</h2>
        <p className="text-sm text-gray-700 mb-3">ราคาทำหมันสุนัขและแมวไม่มีอัตราตายตัว แต่ละคลินิกคิดไม่เท่ากัน ควรโทรถามราคารวมก่อนนัด โดยถามให้ชัดว่ารวมรายการเหล่านี้หรือไม่:</p>
        <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1 mb-3">
          <li>ค่าผ่าตัดและยาสลบ (ขึ้นกับเพศและน้ำหนักตัว)</li>
          <li>ตรวจเลือดก่อนผ่าตัด</li>
          <li>ยาแก้ปวด ยาปฏิชีวนะ และปลอกคอกันเลีย</li>
          <li>ค่านัดตัดไหม/ตรวจแผลหลังผ่าตัด</li>
        </ul>
        <p className="text-xs text-gray-500">กรมปศุสัตว์ (กองสวัสดิภาพสัตว์และสัตวแพทย์บริการ) เคยเปิดจองคิวทำหมันออนไลน์ ประกาศเมื่อ 26 ธ.ค. 2568 — เงื่อนไขและค่าใช้จ่ายดูที่ <a className="underline" href="https://vetservice.dld.go.th/index.php/th/news-head/prachasamphanth/peid-rab-lng-thabeiyn-cxng-khiw-thahman-xxnlin-laew-wan-ni" target="_blank" rel="noopener noreferrer">ประกาศต้นทาง</a></p>
      </section>

      {/* Recovery */}
      <section className="bg-white rounded-2xl border shadow-sm p-6 mb-6">
        <h2 className="font-black text-gray-900 text-lg mb-4">🏥 การดูแลหลังทำหมัน</h2>
        <ol className="space-y-2.5">
          {[
            '24-48 ชม.แรก: สังเกตอาการใกล้ชิด น้องอาจง่วง เดินเซ เป็นเรื่องปกติจากยาสลบ',
            'จำกัดการวิ่งและกระโดด 10-14 วัน ป้องกันแผลแยก',
            'ใส่ปลอกคอป้องกันเลีย (E-collar) ตลอดเวลาจนแผลหาย',
            'ตรวจแผลทุกวัน: ปกติ = ขอบชิด, ไม่บวม, ไม่มีของเหลวไหล',
            'กลับพบสัตวแพทย์ตามนัด (มักวัน 10-14 หลังผ่าตัด)',
          ].map((s, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
              <p className="text-sm text-gray-600 leading-relaxed">{s}</p>
            </li>
          ))}
        </ol>
        <div className="bg-red-50 rounded-xl p-3 mt-4 text-xs text-red-600">
          <strong>ไปหาหมอทันทีถ้า:</strong> แผลบวมแดงมาก, มีของเหลวขุ่น, น้องไม่กินอาหาร &gt;24 ชม., อาเจียนซ้ำ หรือซึมผิดปกติ
        </div>
      </section>

      <div className="flex flex-wrap gap-3 mb-6">
        <a href="/hospital/surgery" className="px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-xl text-sm hover:bg-blue-700 transition-colors">🏥 หาโรงพยาบาลที่มีผ่าตัด</a>
        <a href="/cost" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">💰 คำนวณค่าใช้จ่าย</a>
        <a href="/vaccine" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">💉 ตารางวัคซีน</a>
      </div>

      <RelatedGuides current="hospital" count={4} />
    </main>
  )
}
