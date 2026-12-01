import type { Metadata } from 'next'
import { loadHospitals, hospitalSlug, districtLabel } from '@/lib/hospitals'
import { getLicense, LICENSE_CLASS } from '@/lib/licenses'
import { getSignals, SIGNAL_SOURCE } from '@/lib/hospitalSignals'
import { CITY_META } from '@/lib/cityHub'
import type { Hospital } from '@/lib/types'

/**
 * "หมอรักษาแมวเก่ง ๆ" and its spaced variant drew ~25 impressions a month at
 * position 49-56 with no page on the site written for them (GSC, Nov 2026).
 *
 * The answer here is the same kind as /hospital/exotic: not a claim about who
 * is good, but a count of where cat owners say they actually took their cat,
 * with their own words beside the number. Almost every clinic has some cat
 * mention, so the order (most mentions first) is what carries information.
 */

const SITE = 'https://www.thailandpethub.com'

const CITY_TH: Record<string, string> = {
  bangkok: 'กรุงเทพ',
  ...Object.fromEntries(Object.entries(CITY_META).map(([k, v]) => [k, v.th])),
}
const CITY_ORDER = ['bangkok', 'chiangmai', 'pattaya', 'phuket']
const PER_CITY: Record<string, number> = { bangkok: 30 }

/** Names that say the clinic sees cats only (checked by hand: two today). */
const CAT_ONLY = /โรงพยาบาลแมว|คลินิกแมว|คลีนิกแมว|cat hospital|cat clinic|feline/i

// Quotes are left out: the signal file keeps the longest quote whatever its
// tone, so the first clinic's line can be a complaint, which on a list titled
// "who cat owners went to" reads as an endorsement or a smear, neither intended.
interface CatClinic { h: Hospital; count: number }

function catClinics(): CatClinic[] {
  const out: CatClinic[] = []
  for (const h of loadHospitals()) {
    const cat = getSignals(h.id)?.animals?.cat
    if (!cat) continue
    out.push({ h, count: cat.count })
  }
  return out.sort((a, b) => b.count - a.count || (b.h.google_review_count ?? 0) - (a.h.google_review_count ?? 0))
}

const ALL = catClinics()
const MENTIONS = ALL.reduce((n, c) => n + c.count, 0)

export const metadata: Metadata = {
  title: { absolute: `หมอรักษาแมว คลินิกแมว กรุงเทพ เชียงใหม่ พัทยา ภูเก็ต — เรียงตามรีวิวเจ้าของแมว` },
  description:
    `หาหมอรักษาแมว: เรียงคลินิกและโรงพยาบาลสัตว์ตามจำนวนรีวิวที่เจ้าของแมวเขียนว่าพาแมวไปรักษาจริง (${MENTIONS.toLocaleString()} รีวิว, ${ALL.length} แห่ง) ` +
    'พร้อมคะแนน Google ใบอนุญาต และเขต กรุงเทพ เชียงใหม่ พัทยา ภูเก็ต',
  alternates: { canonical: `${SITE}/hospital/cat` },
  openGraph: {
    images: ['/opengraph-image'],
    title: 'หมอรักษาแมว — คลินิกที่เจ้าของแมวรีวิวถึงมากที่สุด',
    description: `${ALL.length} แห่ง เรียงตามจำนวนรีวิวของเจ้าของแมว`,
    url: `${SITE}/hospital/cat`,
  },
}

function Row({ c, rank }: { c: CatClinic; rank?: number }) {
  const { h } = c
  const lic = getLicense(h.id)
  const district = districtLabel(h)
  return (
    <li className="py-4 border-b border-gray-100 last:border-0">
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <a href={`/hospital/${hospitalSlug(h)}`} className="font-bold text-gray-900 hover:text-orange-600 leading-snug">
          {rank != null && <span className="text-gray-400 font-normal mr-1">{rank}.</span>}
          {h.name_th || h.name_en}
        </a>
        <span className="text-xs text-gray-400 shrink-0">🐱 {c.count} รีวิวพูดถึงแมว</span>
      </div>
      <p className="text-xs text-gray-500 mb-2">
        {CITY_TH[h.city] ?? ''}{district ? ` · ${district}` : ''}
        {h.google_rating != null && <> · ⭐ {h.google_rating.toFixed(1)}</>}
        {h.is_24h && <> · เปิด 24 ชม.</>}
        {lic?.license_class && LICENSE_CLASS[lic.license_class] && (
          <> · ใบอนุญาต{LICENSE_CLASS[lic.license_class].short}</>
        )}
      </p>
    </li>
  )
}

export default function CatVetPage() {
  const catOnly = ALL.filter(c => CAT_ONLY.test(`${c.h.name_th ?? ''} ${c.h.name_en ?? ''}`))
  const cities = CITY_ORDER.filter(k => ALL.some(c => c.h.city === k))

  const faq = [
    {
      q: 'หมอรักษาแมวเก่ง ๆ ในกรุงเทพ ไปที่ไหนดี?',
      a: `หน้านี้ไม่ได้ตัดสินว่าใครเก่งที่สุด แต่เรียงคลินิกตามจำนวนรีวิวที่เจ้าของแมวเขียนเองว่าพาแมวไปรักษาจริง เลือกจากรายการแล้วกดเข้าไปอ่านรีวิว ดูใบอนุญาต และโทรถามก่อนว่าวันที่จะไปมีสัตวแพทย์ที่ดูแลแมวลงตรวจหรือไม่`,
    },
    {
      q: 'มีโรงพยาบาลแมวโดยเฉพาะไหม?',
      a: catOnly.length
        ? `มีคลินิกที่ชื่อระบุว่ารักษาแมวโดยเฉพาะ ${catOnly.length} แห่งในข้อมูลของเรา: ${catOnly.map(c => c.h.name_th || c.h.name_en).join(', ')} ส่วนแห่งอื่นในรายการรับทั้งหมาและแมว`
        : 'ในข้อมูลของเรายังไม่พบคลินิกที่ชื่อระบุว่ารักษาแมวโดยเฉพาะ แห่งในรายการรับทั้งหมาและแมว',
    },
    {
      q: 'ตัวเลขข้างชื่อคืออะไร?',
      a: 'จำนวนรีวิวภาษาไทยใน Google Maps ที่เจ้าของเขียนถึงแมวของตัวเองที่คลินิกนั้น ไม่ใช่คะแนนความเก่ง และไม่ใช่คำรับรองจากคลินิก คลินิกที่อยู่ท้ายรายการหรือไม่อยู่ในรายการ แปลว่ามีคนเขียนถึงน้อย ไม่ได้แปลว่ารักษาแมวไม่ได้',
    },
    {
      q: 'แมวป่วยกลางดึก ไปที่ไหน?',
      a: 'ดูแห่งที่มีป้าย “เปิด 24 ชม.” ในรายการ หรือหน้าโรงพยาบาลสัตว์ 24 ชั่วโมง แล้วโทรแจ้งอาการระหว่างเดินทาง',
    },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'หน้าหลัก', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'โรงพยาบาลสัตว์', item: `${SITE}/hospital` },
          { '@type': 'ListItem', position: 3, name: 'หมอรักษาแมว' },
        ],
      },
      {
        '@type': 'ItemList',
        '@id': `${SITE}/hospital/cat#list`,
        name: 'คลินิกที่เจ้าของแมวรีวิวถึงมากที่สุด',
        numberOfItems: ALL.length,
        itemListElement: ALL.slice(0, 30).map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/hospital/${hospitalSlug(c.h)}`,
          name: c.h.name_th || c.h.name_en,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  }

  return (
    <main className="max-w-4xl mx-auto">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="text-xs text-gray-400 mb-4">
        <a href="/" className="hover:text-orange-600">หน้าหลัก</a>
        <span className="mx-1.5">›</span>
        <a href="/hospital" className="hover:text-orange-600">โรงพยาบาลสัตว์</a>
        <span className="mx-1.5">›</span>
        <span className="text-gray-600">หมอรักษาแมว</span>
      </nav>

      <h1 className="text-3xl font-black text-gray-900 mb-3">🐱 หมอรักษาแมว: คลินิกที่เจ้าของแมวรีวิวถึงมากที่สุด</h1>
      <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-2xl">
        เราอ่านรีวิวภาษาไทยที่เจ้าของเขียนเองใน Google Maps แล้วนับเฉพาะรีวิวที่พูดถึงแมว
        ได้ <strong>{MENTIONS.toLocaleString()} รีวิว</strong> จาก <strong>{ALL.length} แห่ง</strong>
        รายการด้านล่างเรียงจากแห่งที่มีเจ้าของแมวเขียนถึงมากที่สุด กดชื่อเพื่ออ่านรีวิว เวลาเปิด และเบอร์โทร
      </p>

      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 mb-8 text-sm text-amber-900 leading-relaxed">
        <strong>อ่านตัวเลขอย่างไร</strong> — เลขข้างชื่อคือจำนวนรีวิวที่พูดถึงแมว ไม่ใช่คะแนนความเก่ง
        คลินิกที่มีคนเขียนถึงน้อยไม่ได้แปลว่ารักษาแมวไม่ได้ <strong>โทรยืนยันก่อนเดินทางทุกครั้ง</strong>
      </div>

      {catOnly.length > 0 && (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-gray-900 mb-1">คลินิกที่ชื่อบอกว่ารักษาแมวโดยเฉพาะ</h2>
          <p className="text-sm text-gray-500 mb-3">ดูจากชื่อที่คลินิกใช้เอง</p>
          <ul className="bg-white border rounded-2xl px-4">
            {catOnly.map(c => <Row key={c.h.id} c={c} />)}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2 mb-8">
        {cities.map(k => (
          <a key={k} href={`#${k}`} className="px-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs font-semibold text-gray-600 hover:border-orange-200 hover:text-orange-600 transition-colors">
            {CITY_TH[k] ?? k} <span className="text-gray-400">{ALL.filter(c => c.h.city === k).length}</span>
          </a>
        ))}
      </div>

      {cities.map(k => {
        const full = ALL.filter(c => c.h.city === k)
        const list = full.slice(0, PER_CITY[k] ?? 15)
        return (
          <section key={k} id={k} className="mb-10 scroll-mt-4">
            <h2 className="text-xl font-bold text-gray-900 mb-3">
              หมอรักษาแมว {CITY_TH[k] ?? k}
              <span className="ml-2 text-sm font-normal text-gray-400">แสดง {list.length} จาก {full.length} แห่ง</span>
            </h2>
            <ul className="bg-white border rounded-2xl px-4">
              {list.map((c, i) => <Row key={c.h.id} c={c} rank={i + 1} />)}
            </ul>
          </section>
        )
      })}

      <section className="bg-white border rounded-2xl p-6 mb-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">คำถามที่พบบ่อย</h2>
        <div className="space-y-4 divide-y divide-gray-100">
          {faq.map((item, i) => (
            <div key={i} className={i > 0 ? 'pt-4' : ''}>
              <h3 className="font-semibold text-gray-800 mb-1">{item.q}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs text-gray-400 mb-6 leading-relaxed">
        ที่มา: {SIGNAL_SOURCE.source} · ประมวลผล {SIGNAL_SOURCE.built} · นับเฉพาะรีวิวที่เจ้าของเขียนเป็นภาษาไทย
      </p>

      <div className="flex flex-wrap gap-3">
        <a href="/hospital" className="px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-xl text-sm hover:bg-blue-700 transition-colors">← ดูโรงพยาบาลทั้งหมด</a>
        <a href="/hospital/24h" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">🕐 เปิด 24 ชั่วโมง</a>
        <a href="/kidney-disease" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">🩺 โรคไตในแมว</a>
        <a href="/hospital/exotic" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">🐰 สัตว์พิเศษ</a>
      </div>
    </main>
  )
}
