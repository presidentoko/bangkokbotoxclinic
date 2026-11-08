import type { ReviewPrice, ReviewPriceService } from '@/lib/reviewPrices'

/**
 * What owners of this clinic said they paid, from reviews that name an amount
 * (lib/reviewPrices.ts). Each line links to the same item across every clinic
 * on /hospital/prices, which is the comparison an owner actually wants.
 */
export default function ReviewPrices({ items }: { items: Array<{ key: string; s: ReviewPriceService; r: ReviewPrice }> }) {
  return (
    <section className="mb-4 bg-white border rounded-xl p-4">
      <h2 className="text-base font-bold text-gray-900 mb-1">ราคาที่เจ้าของสัตว์เล่าในรีวิว</h2>
      <p className="text-xs text-gray-400 mb-3 leading-relaxed">
        จากรีวิว Google ที่ระบุจำนวนเงิน อ่านทีละรีวิว · เป็นราคา ณ วันที่รีวิว ไม่ใช่ราคาที่คลินิกประกาศ ควรสอบถามก่อนนัด
      </p>
      <ul className="divide-y divide-gray-100">
        {items.map(({ key, s, r }, i) => (
          <li key={i} className="py-2.5 first:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-gray-800">
                {s.label}
                <span className="font-normal text-xs text-gray-400"> · รีวิวปี {Number(r.date.slice(0, 4)) + 543}</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-gray-900 tabular-nums">{r.price.toLocaleString('th-TH')} บาท</span>
            </div>
            {r.note && <p className="text-xs text-gray-500 mt-0.5">{r.note}</p>}
            <blockquote className="text-xs text-gray-600 mt-1 pl-2 border-l-2 border-gray-200 leading-relaxed">{r.quote}</blockquote>
            {s.n > 1 && (
              <a href={`/hospital/prices#paid-${key}`} className="text-xs text-blue-600 hover:underline">
                เทียบกับอีก {s.n - 1} รีวิวจากคลินิกอื่น{s.median ? ` (มัธยฐาน ${s.median.toLocaleString('th-TH')} บาท)` : ''} →
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
