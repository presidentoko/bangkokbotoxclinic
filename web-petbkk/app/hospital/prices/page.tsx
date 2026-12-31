import type { Metadata } from 'next'
import { loadHospitals, hospitalSlug } from '@/lib/hospitals'
import { priceSources, PRICES_CHECKED, KIND_TH, formatPrice, PRICE_SERVICES, type PriceItem } from '@/lib/clinicPrices'
import { reviewPriceServices, billMismatches, REVIEWS_WITH_AMOUNT, REVIEW_PRICES_SINCE, MIN_FOR_MEDIAN } from '@/lib/reviewPrices'

/**
 * /hospital/prices — what clinics publish for the same treatment, side by side.
 *
 * The number Thai owners search for most and that no one publishes in one
 * place. Every figure here is from the clinic's own website, read by hand and
 * re-checked against the source page (petvet/clinic_prices.py --verify), and is
 * shown with what it includes, because the comparison is meaningless without
 * it: the lowest number in a row is often the one that leaves out the blood
 * test, the VAT and the hospital fee.
 */

const SITE = 'https://www.thailandpethub.com'

export const metadata: Metadata = {
  title: 'ราคาทำหมันแมว ทำหมันสุนัข วัคซีน — เทียบราคาประกาศกับราคาที่เจ้าของจ่ายจริง',
  description:
    'เทียบราคาทำหมันแมว ทำหมันสุนัข วัคซีน และตรวจสุขภาพ จากเว็บไซต์ของโรงพยาบาลสัตว์โดยตรง ' +
    'คู่กับราคาที่เจ้าของสัตว์เล่าในรีวิวว่าจ่ายจริง อ่านทีละรีวิว พร้อมระบุว่าราคารวมอะไร ไม่รวมอะไร',
  alternates: { canonical: `${SITE}/hospital/prices` },
}

const ORDER = [
  'neuter_cat_m', 'neuter_cat_f', 'neuter_dog_m', 'neuter_dog_f',
  'neuter_rabbit_m', 'neuter_rabbit_f',
  'vaccine_cat_combo', 'vaccine_dog_combo', 'vaccine_rabies', 'vaccine_first_year',
  'checkup', 'dental',
]

export default function PricesPage() {
  const byId = new Map(loadHospitals().map(h => [h.id, h]))
  const sources = priceSources()

  // One row per (source, item); the clinic link goes to the first published
  // branch the source covers.
  const rows: Record<string, Array<{ name: string; href: string | null; chain: boolean; branches: number; it: PriceItem }>> = {}
  for (const s of sources) {
    const live = s.clinics.filter(id => byId.has(id))
    const first = live[0] ? byId.get(live[0])! : null
    for (const it of s.items) {
      if (!ORDER.includes(it.service)) continue
      ;(rows[it.service] ??= []).push({
        name: s.name,
        href: first ? `/hospital/${hospitalSlug(first)}` : null,
        chain: s.chain,
        branches: live.length,
        it,
      })
    }
  }
  for (const k of Object.keys(rows)) rows[k].sort((a, b) => a.it.price - b.it.price)

  const covered = new Set(sources.flatMap(s => s.clinics.filter(id => byId.has(id)))).size

  // Owners' bills from reviews, beside the list prices above (lib/reviewPrices.ts).
  const paid = reviewPriceServices()
  const catF = paid.find(([k]) => k === 'neuter_cat_f')?.[1]
  const publishedCatF = rows.neuter_cat_f?.length
    ? [rows.neuter_cat_f[0].it.price, rows.neuter_cat_f[rows.neuter_cat_f.length - 1].it.price]
    : null
  const mismatch = billMismatches()
  const catFClinics = catF ? catF.items.filter(r => !byId.get(r.hospital)?.name_th.startsWith('โรงพยาบาล')).length : 0

  // Answer-first summary (Maltese-reviewed 2026-12-31): ranges come from the tables on this page.
  const rng = (k: string): [number, number, number] | null => {
    const r = rows[k]
    return r?.length ? [r[0].it.price, r[r.length - 1].it.price, r.length] : null
  }
  const dogM = rng('neuter_dog_m')
  const dogF = rng('neuter_dog_f')
  const dogReviews = paid.filter(([k]) => k.startsWith('neuter_dog')).map(([, v]) => v)
  const dogRevN = dogReviews.reduce((a, v) => a + v.n, 0)
  const dogRevMin = Math.min(...dogReviews.map(v => v.min))
  const dogRevMax = Math.max(...dogReviews.map(v => v.max))
  const th = (n: number) => n.toLocaleString('th-TH')
  const dogSummary = dogM && dogF && dogRevN > 0
  // Cat answer-first summary (DRAFT 2026-12-31, Thai pending Maltese review; ranges from the same tables)
  const catM = rng('neuter_cat_m')
  const catFr = rng('neuter_cat_f')
  const catSummary = !!(catM && catFr && catF?.median)
  const dogRevText = `${dogRevN} รีวิวที่ระบุราคาที่จ่ายจริง อยู่ที่ ${th(dogRevMin)}–${th(dogRevMax)} บาท`
  const FAQ = dogSummary ? [
    {
      q: 'ทำหมันสุนัขราคาเท่าไหร่?',
      a: `ราคาที่โรงพยาบาลสัตว์ประกาศบนเว็บ ตัวผู้เริ่มต้น ${th(dogM[0])} ถึง ${th(dogM[1])} บาท ตัวเมีย ${th(dogF[0])}–${th(dogF[1])} บาท ขึ้นอยู่กับน้ำหนักและสิ่งที่รวมในราคา ส่วนรีวิวของเจ้าของสัตว์ ${dogRevText} ควรสอบถามราคารวมกับสถานพยาบาลก่อนนัด`,
    },
    {
      q: 'ราคาทำหมันที่ประกาศรวมอะไรบ้าง?',
      a: 'บางแห่งรวมตรวจเลือดและดมยาสลบแล้ว บางแห่งไม่รวมการตรวจเลือดก่อนผ่าตัด ภาษีมูลค่าเพิ่ม (VAT 7%) หรือค่าบริการโรงพยาบาล ให้ดูช่อง “รวม” และ “ไม่รวม” ในตารางก่อนเทียบราคา',
    },
  ] : []

  if (catSummary && catM && catFr && catF?.median) {
    FAQ.push({
      q: 'ทำหมันแมวราคาเท่าไหร่?',
      a: `ราคาที่โรงพยาบาลสัตว์ประกาศบนเว็บ ตัวผู้ตั้งแต่ ${th(catM[0])} บาท ไปจนถึง ${th(catM[1])} บาทขึ้นไป ตัวเมีย ${th(catFr[0])}–${th(catFr[1])} บาท ขึ้นอยู่กับสิ่งที่รวมในราคา ส่วนเจ้าของแมวตัวเมีย ${catF.n} คนที่รีวิวว่าจ่ายจริง จ่ายอยู่ที่ ${th(catF.min)}–${th(catF.max)} บาท (ค่ากลาง ${th(catF.median)} บาท) โดยส่วนใหญ่ไปทำที่คลินิก ควรสอบถามราคารวมกับสถานพยาบาลก่อนนัด`,
    })
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: 'ค่าทำหมันแมว ค่าทำหมันสุนัข ค่าวัคซีน — ราคาที่ประกาศ และราคาที่เจ้าของจ่ายจริง',
        dateModified: PRICES_CHECKED,
        author: { '@type': 'Organization', name: 'ThailandPetHub', url: SITE },
        mainEntityOfPage: `${SITE}/hospital/prices`,
      },
      ...(FAQ.length ? [{
        '@type': 'FAQPage',
        mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      }] : []),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'หน้าหลัก', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'โรงพยาบาลสัตว์', item: `${SITE}/hospital` },
          { '@type': 'ListItem', position: 3, name: 'ราคา' },
        ],
      },
    ],
  }

  return (
    <main className="max-w-3xl mx-auto">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-xs text-gray-400 mb-4">
        <a href="/" className="hover:text-orange-600">หน้าหลัก</a>
        <span className="mx-1.5">›</span>
        <a href="/hospital" className="hover:text-orange-600">โรงพยาบาลสัตว์</a>
        <span className="mx-1.5">›</span>
        <span className="text-gray-600">ราคา</span>
      </nav>

      <h1 className="text-3xl font-black text-gray-900 leading-tight mb-4">
        ค่าทำหมัน ค่าวัคซีน ค่าตรวจสุขภาพ: ราคาที่โรงพยาบาลสัตว์ประกาศเอง
      </h1>
      {catSummary && catM && catFr && catF?.median && (
        <div className="bg-green-50 border border-green-100 rounded-2xl p-4 mb-4 text-sm text-green-900 leading-relaxed">
          <strong>สรุปสั้น:</strong> ค่าทำหมันแมวตัวผู้ที่โรงพยาบาลสัตว์ประกาศไว้บนเว็บ ตั้งแต่ {th(catM[0])} บาท ไปจนถึง {th(catM[1])} บาทขึ้นไป ({catM[2]} แห่ง)
          ตัวเมีย {th(catFr[0])}–{th(catFr[1])} บาท ({catFr[2]} แห่ง) ราคาขึ้นอยู่กับสิ่งที่รวมในราคา
          ส่วนเจ้าของแมวตัวเมีย {catF.n} คนที่รีวิวว่าจ่ายจริง จ่ายอยู่ที่ {th(catF.min)}–{th(catF.max)} บาท ค่ากลาง {th(catF.median)} บาท
          {' '}<a href="#paid" className="text-blue-600 hover:underline">ดูราคาจากรีวิว</a>
        </div>
      )}
      {dogSummary && (
        <div className="bg-green-50 border border-green-100 rounded-2xl p-4 mb-4 text-sm text-green-900 leading-relaxed">
          <strong>สรุปสั้น:</strong> ค่าทำหมันสุนัขตัวผู้ที่โรงพยาบาลสัตว์ประกาศบนเว็บ เริ่มต้น {th(dogM[0])} ถึง {th(dogM[1])} บาท ({dogM[2]} แห่ง)
          ตัวเมีย {th(dogF[0])}–{th(dogF[1])} บาท ({dogF[2]} แห่ง) ราคาขึ้นอยู่กับน้ำหนักและสิ่งที่รวมในราคา
          ส่วนจากรีวิวของเจ้าของสัตว์ {dogRevN} รีวิวที่ระบุราคาที่จ่ายจริง (ทั้งตัวผู้ ตัวเมีย และไม่ระบุเพศ) อยู่ที่ {th(dogRevMin)}–{th(dogRevMax)} บาท
          {' '}<a href="#paid" className="text-blue-600 hover:underline">ดูราคาจากรีวิว</a> · <a href="/neutering" className="text-blue-600 hover:underline">คู่มือทำหมัน</a>
        </div>
      )}
      <p className="text-gray-600 leading-relaxed mb-3">
        โรงพยาบาลสัตว์ในไทยส่วนใหญ่ไม่ประกาศราคา เราเปิดเว็บไซต์ของคลินิกทุกแห่งที่มีเว็บไซต์ของตัวเอง
        แล้วพบว่ามี <strong>{sources.length} แห่ง</strong> (ครอบคลุม {covered} สาขา) ที่ประกาศราคาไว้
        ทุกตัวเลขในหน้านี้อ่านจากหน้าเว็บนั้นโดยตรง และตรวจซ้ำกับหน้าต้นทางเมื่อ {PRICES_CHECKED}
        {' '}ด้านล่างมี <a href="#paid" className="text-blue-600 hover:underline">ราคาที่เจ้าของสัตว์เล่าในรีวิวว่าจ่ายจริง</a>
        {' '}ไว้เทียบกับคลินิกที่ไม่ประกาศราคา
      </p>
      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 mb-8 text-sm text-amber-900 leading-relaxed">
        <strong>อย่าเทียบแค่ตัวเลข</strong> — ราคาทำหมันแมวตัวผู้ 3,000 บาทที่ไม่รวมตรวจเลือด VAT และค่าโรงพยาบาล
        อาจแพงกว่า 4,300 บาทที่รวมทุกอย่างแล้ว เราจึงระบุ “รวม” และ “ไม่รวม” ไว้ใต้ทุกราคา
        ตามที่คลินิกเขียนไว้ และราคาเปลี่ยนได้ ควรสอบถามก่อนนัดเสมอ
      </div>

      {ORDER.filter(k => rows[k]?.length).map(k => (
        <section key={k} className="mb-8">
          <h2 className="text-lg font-bold text-gray-900 mb-2">{PRICE_SERVICES[k]}</h2>
          <ul className="bg-white border rounded-2xl divide-y">
            {rows[k].map((r, i) => (
              <li key={i} className="p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm">
                    {r.href ? (
                      <a href={r.href} className="font-semibold text-gray-900 hover:text-orange-600">{r.name}</a>
                    ) : (
                      <span className="font-semibold text-gray-900">{r.name}</span>
                    )}
                    {r.chain && r.branches > 1 && <span className="text-xs text-gray-400"> · เครือ {r.branches} สาขา</span>}
                    {r.it.note && <span className="text-xs text-gray-500"> · {r.it.note}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="text-sm font-bold text-gray-900 tabular-nums">{formatPrice(r.it)}</span>
                    {r.it.regular && <span className="block text-xs text-gray-400 line-through tabular-nums">{r.it.regular.toLocaleString('th-TH')} บาท</span>}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-gray-100 text-gray-600">{KIND_TH[r.it.kind]}</span>
                  {r.it.includes && <>รวม: {r.it.includes}</>}
                  {r.it.includes && r.it.excludes && ' · '}
                  {r.it.excludes && <span className="text-amber-700">ไม่รวม: {r.it.excludes}</span>}
                  {' '}
                  <a href={r.it.url} target="_blank" rel="noopener nofollow" className="text-blue-600 hover:underline">ที่มา</a>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section id="paid" className="mb-8">
        <h2 className="text-2xl font-black text-gray-900 mb-2">ราคาที่เจ้าของสัตว์จ่ายจริง: จากรีวิว</h2>
        <p className="text-gray-600 leading-relaxed mb-3">
          ราคาที่ประกาศคือราคาตั้ง ส่วนบิลคือสิ่งที่จ่ายจริง เราอ่านรีวิว Google ของคลินิกในฐานข้อมูลทุกรีวิวที่ระบุจำนวนเงิน
          ตั้งแต่ปี {Number(REVIEW_PRICES_SINCE.slice(0, 4)) + 543} ({REVIEWS_WITH_AMOUNT} รีวิว) แล้วจับคู่ตัวเลขกับรายการที่จ่ายทีละรีวิวโดยคน
          ได้ {paid.reduce((a, [, s]) => a + s.n, 0)} รายการที่เทียบกันได้ ตัวเลขที่บอกไม่ได้ว่าจ่ายค่าอะไร เช่น &ldquo;ค่ารักษาท้องเสีย 3,400&rdquo; ไม่ถูกนับ เพราะเทียบกับอะไรไม่ได้
        </p>
        {catF?.median && (
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-4 text-sm text-blue-900 leading-relaxed">
            <strong>ทำหมันแมวตัวเมีย:</strong> เจ้าของ {catF.n} คนเล่าว่าจ่าย {catF.min.toLocaleString('th-TH')}–{catF.max.toLocaleString('th-TH')} บาท
            ตรงกลางอยู่ที่ <strong>{catF.median.toLocaleString('th-TH')} บาท</strong>
            {publishedCatF && <> ส่วนราคาที่ประกาศบนเว็บด้านบนอยู่ที่ {publishedCatF[0].toLocaleString('th-TH')}–{publishedCatF[1].toLocaleString('th-TH')} บาท
            จาก {rows.neuter_cat_f.length} แห่ง ซึ่งเป็นโรงพยาบาลสัตว์และส่วนใหญ่รวมตรวจเลือด ยาสลบ หรือที่พักไว้แล้ว
            ขณะที่ราคาในรีวิว {catFClinics} จาก {catF.n} รีวิวมาจากคลินิก ไม่ใช่โรงพยาบาลสัตว์
            ราคาที่ค้นเจอบนเว็บจึงไม่ได้บอกว่าคลินิกทั่วไปคิดเท่าไร</>}
          </div>
        )}
        <div className="overflow-x-auto bg-white border rounded-2xl mb-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b">
                <th className="p-3 font-medium">รายการ</th>
                <th className="p-3 font-medium">รีวิว</th>
                <th className="p-3 font-medium">ที่จ่ายจริง</th>
                <th className="p-3 font-medium">มัธยฐาน</th>
              </tr>
            </thead>
            <tbody>
              {paid.map(([k, s]) => (
                <tr key={k} className="border-t border-gray-100">
                  <td className="p-3"><a href={`#paid-${k}`} className="text-gray-800 hover:text-orange-600">{s.label}</a></td>
                  <td className="p-3 tabular-nums">{s.n}</td>
                  <td className="p-3 tabular-nums">{s.min === s.max ? s.min.toLocaleString('th-TH') : `${s.min.toLocaleString('th-TH')}–${s.max.toLocaleString('th-TH')}`}</td>
                  <td className="p-3 tabular-nums font-semibold">{s.median ? s.median.toLocaleString('th-TH') : <span className="font-normal text-gray-400">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mb-5">
          มัธยฐานแสดงเฉพาะรายการที่มีอย่างน้อย {MIN_FOR_MEDIAN} รีวิว รายการที่น้อยกว่านั้นให้ดูทีละรีวิวด้านล่าง
          ราคาในรีวิวเป็นของคลินิกนั้น ณ วันที่รีวิว และแต่ละบิลรวมไม่เท่ากัน เราใส่สิ่งที่เจ้าของบอกว่ารวมไว้ใต้ราคา
        </p>

        {paid.map(([k, s]) => (
          <details key={k} id={`paid-${k}`} className="bg-white border rounded-2xl mb-3 group">
            <summary className="p-4 cursor-pointer flex justify-between gap-3 text-sm font-semibold text-gray-900">
              <span>{s.label} <span className="font-normal text-gray-500">· {s.n} รีวิว</span></span>
              <span className="text-gray-400 group-open:rotate-180 transition-transform">⌄</span>
            </summary>
            <ul className="divide-y border-t">
              {s.items.map((r, i) => {
                const h = byId.get(r.hospital)
                return (
                  <li key={i} className="p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm">
                        {h ? <a href={`/hospital/${hospitalSlug(h)}`} className="font-semibold text-gray-900 hover:text-orange-600">{h.name_th}</a> : null}
                        <span className="text-xs text-gray-400"> · {'★'.repeat(r.stars)} · {Number(r.date.slice(0, 4)) + 543}</span>
                      </span>
                      <span className="shrink-0 text-sm font-bold text-gray-900 tabular-nums">{r.price.toLocaleString('th-TH')} บาท</span>
                    </div>
                    {r.note && <p className="text-xs text-gray-500 mt-1">{r.note}</p>}
                    <blockquote className="text-xs text-gray-600 mt-1.5 pl-2 border-l-2 border-gray-200 leading-relaxed">{r.quote}</blockquote>
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </section>

      {mismatch.length > 0 && (
        <section className="bg-amber-50 border border-amber-100 rounded-2xl p-5 mb-8 text-sm text-amber-900 leading-relaxed">
          <h2 className="text-lg font-bold text-gray-900 mb-2">เรื่องที่เจ้าของบ่นมากกว่าราคาแพง: บิลไม่ตรงกับที่แจ้ง</h2>
          <p className="mb-3">
            ใน {REVIEWS_WITH_AMOUNT} รีวิวที่พูดถึงเงิน มี {mismatch.length} รีวิวที่ไม่ได้บ่นว่าแพง แต่บ่นว่าราคาที่แจ้งทางโทรศัพท์หรือ LINE
            ไม่ตรงกับใบเสร็จ หรือไม่ได้บอกก่อนว่ามีค่าอะไรบ้าง เช่น
          </p>
          <ul className="space-y-2 mb-4">
            {mismatch.slice(0, 4).map((m, i) => (
              <li key={i}>
                <blockquote className="pl-2 border-l-2 border-amber-300 text-amber-950">{m.quote}</blockquote>
                <span className="text-xs text-amber-700">รีวิว {m.stars} ดาว · {Number(m.date.slice(0, 4)) + 543}</span>
              </li>
            ))}
          </ul>
          <p className="font-semibold text-gray-900 mb-1">ถามก่อนตกลงรักษา</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>ราคานี้รวมค่าแพทย์ ค่ายา ค่าตรวจเลือด และ VAT แล้วหรือยัง</li>
            <li>ถ้าหมอแนะนำให้ตรวจหรือฉีดยาเพิ่มระหว่างทาง จะแจ้งราคาก่อนทำหรือไม่</li>
            <li>ค่าตัดไหม ค่าฝากอดอาหาร และค่านอกเวลาคิดแยกหรือไม่</li>
            <li>ถ้าต้องแอดมิต มัดจำเท่าไร และคิดรายวันอย่างไร</li>
          </ul>
        </section>
      )}

      {FAQ.length > 0 && (
        <section className="mb-8">
          <h2 className="text-2xl font-black text-gray-900 mb-3">คำถามที่พบบ่อย</h2>
          {FAQ.map(f => (
            <div key={f.q} className="mb-3">
              <h3 className="font-bold text-gray-900">{f.q}</h3>
              <p className="text-gray-600 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </section>
      )}

      <section className="bg-gray-50 border rounded-2xl p-5 mb-8 text-sm text-gray-600 leading-relaxed">
        <h2 className="text-base font-bold text-gray-900 mb-2">เก็บข้อมูลอย่างไร</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>เปิดเว็บไซต์ของคลินิกทุกแห่งในฐานข้อมูลที่มีเว็บไซต์ของตัวเอง ({'79'} โดเมน) รวมถึงหน้าที่ไม่ได้ลิงก์จากหน้าแรกแต่อยู่ในแผนผังเว็บไซต์</li>
          <li>อ่านทีละรายการโดยคน ไม่ใช่ดึงตัวเลขอัตโนมัติ เพราะต้องรู้ว่าราคานั้นเป็นโปรโมชั่น ราคาเริ่มต้น หรือรวมอะไรบ้าง</li>
          <li>ทุกครั้งที่อัปเดต ระบบเปิดหน้าต้นทางอีกครั้งและตรวจว่าตัวเลขยังอยู่ ถ้าคลินิกเปลี่ยนราคา ราคาเก่าจะไม่ค้างอยู่ที่นี่</li>
          <li>เครือโรงพยาบาลขนาดใหญ่หลายแห่งไม่ประกาศราคาเลย การที่คลินิกไม่อยู่ในหน้านี้ไม่ได้แปลว่าแพงหรือถูก</li>
        </ul>
        <p className="mt-3">
          คลินิกที่ต้องการให้ราคาของตนแสดงที่นี่ แจ้งเราได้ที่ <a href="/contact" className="text-blue-600 hover:underline">หน้าติดต่อ</a>
          {' '}— เราจะตรวจกับหน้าเว็บหรือเอกสารของคลินิกก่อนเผยแพร่
        </p>
      </section>

      <div className="flex flex-wrap gap-3 mb-6">
        <a href="/hospital" className="px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-xl text-sm hover:bg-blue-700">← โรงพยาบาลสัตว์ทั้งหมด</a>
        <a href="/hospital/report" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50">📊 รายงานรีวิว</a>
        <a href="/neutering" className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50">✂️ คู่มือทำหมัน</a>
      </div>
    </main>
  )
}
