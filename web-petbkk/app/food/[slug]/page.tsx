import { notFound } from 'next/navigation'
import { getFoodBySlug, loadFoods, getFoodGrade, foodSlug } from '@/lib/petfood'
import { getBetterAlternatives, getComparableFoods, isPrescriptionDiet } from '@/lib/alternatives'
import { isIndexableFood } from '@/lib/indexing'
import { aafcoStatus, AAFCO_LABEL } from '@/lib/aafco'
import { foodKind } from '@/lib/foodKind'
import { getBrandStats } from '@/lib/brandStats'
import { toSlug } from '@/lib/slugify'
import { affiliateUrl } from '@/lib/affiliate'
import { getFoodReviews } from '@/lib/petreviews'
import GradeBar from '@/components/GradeBar'
import IngredientGroups from '@/components/IngredientGroups'
import SimilarFoods from '@/components/SimilarFoods'
import BetterAlternatives from '@/components/BetterAlternatives'
import ShareCard from '@/components/ShareCard'
import TrackRecentFood from '@/components/TrackRecentFood'
import PantipReviews from '@/components/PantipReviews'
import AdSlot from '@/components/AdSlot'
import type { Metadata } from 'next'
import type { FoodGrade, PetFood } from '@/lib/types'

export const dynamicParams = false

export function generateStaticParams() {
  return loadFoods().map(f => ({ slug: foodSlug(f) }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const food = getFoodBySlug(slug)
  if (!food) return { title: 'ไม่พบสินค้า' }
  const grade = getFoodGrade(food)
  const name = food.name_th || food.name_en
  // Indexable only when the page says something checkable about the product —
  // see lib/indexing.ts for why a price alone stopped being enough.
  const indexable = isIndexableFood(food, slug)
  const hasPanel = food.ing_total > 0
  return {
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    // The root layout's title template already appends "| ThailandPetHub";
    // hardcoding a second brand here produced "… | PetBKK | ThailandPetHub",
    // which pushed the product name out of the truncated SERP title.
    title: `${food.brand} ${food.name_en}${grade ? ` — เกรด ${grade}` : ''}`,
    // Promising an ingredient check on a page that has no panel is the kind of
    // mismatch between snippet and page that teaches users to skip the result.
    description: hasPanel
      ? `ตรวจสอบส่วนประกอบ ${name} พร้อมเกรดคุณภาพ เปรียบเทียบโปรตีน ไขมัน และส่วนประกอบแต่ละชนิด`
      : `${food.brand} ${name} — ข้อมูลโภชนาการตามฉลาก ราคา และสินค้าที่ใกล้เคียงกันในไทย`,
    alternates: {
      canonical: `https://www.thailandpethub.com/food/${slug}`,
    },
    openGraph: {
      title: `${food.brand} ${name}${grade ? ` — เกรด ${grade}` : ''}`,
      description: `ตรวจสอบส่วนประกอบ ${name} พร้อมเกรดคุณภาพ`,
      url: `https://www.thailandpethub.com/food/${slug}`,
      type: 'website',
    },
  }
}

function FoodProductJsonLd({ food, grade, slug }: { food: PetFood; grade: FoodGrade | null; slug: string }) {
  const gradeScore: Partial<Record<FoodGrade, number>> = { A: 5, B: 4, C: 3, D: 2, F: 1 }
  const ratingValue = grade ? gradeScore[grade] ?? 3 : 3
  const animalTh = food.animal === 'dog' ? 'สุนัข' : 'แมว'
  const stageTh: Record<string, string> = { puppy: 'ลูก', adult: 'ผู้ใหญ่', senior: 'สูงวัย' }
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${food.brand} ${food.name_en}`,
    description: `อาหาร${animalTh}วัย${stageTh[food.life_stage] ?? food.life_stage} ${food.name_th || food.name_en} วิเคราะห์ส่วนประกอบโดย ThailandPetHub`,
    brand: { '@type': 'Brand', name: food.brand },
    url: `https://www.thailandpethub.com/food/${slug}`,
    ...(food.price_thb > 0 && {
      offers: {
        '@type': 'Offer',
        priceCurrency: 'THB',
        price: food.price_thb.toString(),
        availability: 'https://schema.org/InStock',
      },
    }),
    // This used to be an `aggregateRating` with `reviewCount: 1`. There are no
    // user reviews behind it — the value is this site's own ingredient grade —
    // and Google's review-snippet policy treats a self-assigned score published
    // as an aggregate of reviews as spammy structured markup, which is a manual
    // action risk across all 986 product pages.
    //
    // The same fact is legitimate as a single editorial `review` authored by the
    // publisher, which is what it actually is.
    ...(grade && {
      review: {
        '@type': 'Review',
        author: { '@type': 'Organization', name: 'ThailandPetHub' },
        reviewRating: {
          '@type': 'Rating',
          ratingValue,
          bestRating: 5,
          worstRating: 1,
        },
        reviewBody: `เกรด ${grade} จากการวิเคราะห์ส่วนประกอบที่ระบุบนฉลาก โดยให้น้ำหนักกับลำดับและชนิดของแหล่งโปรตีน`,
      },
    }),
    ...(food.protein_dm > 0 || food.fat_dm > 0 ? {
      additionalProperty: [
        food.protein_dm > 0 ? { '@type': 'PropertyValue', name: 'โปรตีน (dry matter)', value: `${food.protein_dm.toFixed(1)}%` } : null,
        food.fat_dm > 0 ? { '@type': 'PropertyValue', name: 'ไขมัน (dry matter)', value: `${food.fat_dm.toFixed(1)}%` } : null,
        // `weight_kg` is 1.0 on all 986 records because the scraper defaulted it,
        // so this published "น้ำหนักบรรจุ: 1 กก." as structured data on every
        // product page. Only a pack size read off a real retail listing is a fact.
        food.weight_verified && food.weight_kg > 0 ? { '@type': 'PropertyValue', name: 'น้ำหนักบรรจุ', value: `${food.weight_kg} กก.` } : null,
        food.price_per_kg > 0 ? { '@type': 'PropertyValue', name: 'ราคาต่อกิโลกรัม', value: `${Math.round(food.price_per_kg)} บาท` } : null,
      ].filter(Boolean),
    } : {}),
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
}

function BreadcrumbJsonLd({ name }: { name: string }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'หน้าหลัก', item: 'https://www.thailandpethub.com' },
      { '@type': 'ListItem', position: 2, name: 'อาหารสัตว์เลี้ยง', item: 'https://www.thailandpethub.com/food' },
      { '@type': 'ListItem', position: 3, name },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
}

function FoodFaqJsonLd({ food, grade }: { food: PetFood; grade: FoodGrade | null }) {
  const name = food.name_th || food.name_en
  const animalTh = food.animal === 'dog' ? 'สุนัข' : 'แมว'
  const stageTh: Record<string, string> = { puppy: 'ลูก', adult: 'ผู้ใหญ่', senior: 'สูงวัย' }
  const topIngredients = food.ingredients.slice(0, 5).map(i => i.name).join(', ')

  const gradeReasons: Partial<Record<FoodGrade, string>> = {
    A: `ส่วนประกอบคุณภาพสูง ${food.green_count} รายการ ไม่มีสารที่เป็นอันตราย เหมาะเป็นอาหารหลัก`,
    B: `ส่วนประกอบดี ${food.green_count} รายการ มีส่วนที่ควรระวัง ${food.yellow_count} รายการ คุณภาพดี`,
    C: `มีส่วนประกอบดี ${food.green_count} ระวัง ${food.yellow_count} และไม่ดี ${food.red_count} รายการ ควรพิจารณาทางเลือกอื่น`,
    D: `มีส่วนประกอบที่ไม่ดี ${food.red_count} และอันตราย ${food.black_count} รายการ ไม่แนะนำเป็นอาหารหลัก`,
    F: `มีส่วนประกอบที่เป็นอันตราย ${food.black_count} รายการ ไม่แนะนำ`,
  }

  // Only questions the data can actually answer. The template used to emit all
  // three on every page, so ~1,400 products carried an FAQ — and FAQPage markup
  // — whose answers were "no ingredient data" and "not enough data to grade".
  // A question answered with "we don't know" is filler, and filler repeated
  // across a thousand pages is the pattern scaled-content systems look for.
  const aafco = aafcoStatus(food)
  const faqs: { q: string; a: string }[] = []
  if (food.ingredients.length > 0) {
    faqs.push({
      q: `${name} มีส่วนผสมอะไรบ้าง?`,
      a: `ส่วนผสมหลักของ ${name} ได้แก่ ${topIngredients}${food.ingredients.length > 5 ? ` และอีก ${food.ingredients.length - 5} รายการ` : ''}`,
    })
  }
  if (grade && gradeReasons[grade]) {
    faqs.push({ q: `${name} ได้เกรด ${grade} เพราะอะไร?`, a: gradeReasons[grade]! })
  }
  if (aafco === 'meets' || aafco === 'below') {
    faqs.push({
      q: `${name} มีโปรตีนและไขมันถึงเกณฑ์ขั้นต่ำ AAFCO ไหม?`,
      a: aafco === 'meets'
        ? `ถึง — โปรตีน ${food.protein_dm}% และไขมัน ${food.fat_dm}% (คิดแบบ dry matter) ไม่ต่ำกว่าขั้นต่ำ AAFCO สำหรับ${animalTh}วัย${stageTh[food.life_stage] ?? food.life_stage}`
        : `ไม่ถึง — โปรตีน ${food.protein_dm}% และไขมัน ${food.fat_dm}% (คิดแบบ dry matter) มีค่าอย่างน้อยหนึ่งตัวต่ำกว่าขั้นต่ำ AAFCO สำหรับ${animalTh}วัย${stageTh[food.life_stage] ?? food.life_stage}`,
    })
  }
  if (faqs.length === 0) return null

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <section className="mb-4 bg-white border rounded-xl p-4">
        <h2 className="text-base font-bold text-gray-900 mb-3">คำถามที่พบบ่อย</h2>
        <div className="space-y-3 divide-y divide-gray-100">
          {faqs.map((f, i) => (
            <div key={i} className={i > 0 ? 'pt-3' : ''}>
              <p className="font-semibold text-sm text-gray-800 mb-1">{f.q}</p>
              <p className="text-sm text-gray-600 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

function getConditionLinks(food: PetFood): { href: string; label: string }[] {
  const links: { href: string; label: string }[] = []
  if (food.life_stage === 'puppy') {
    links.push(food.animal === 'cat'
      ? { href: '/kitten-care', label: '🐱 เลี้ยงลูกแมว' }
      : { href: '/puppy-care', label: '🐶 เลี้ยงลูกสุนัข' })
  } else if (food.life_stage === 'senior') {
    links.push({ href: '/senior-care', label: '👴 น้องสูงวัย' })
  }
  links.push(food.animal === 'cat'
    ? { href: '/cat-behavior', label: '🐱 พฤติกรรมแมว' }
    : { href: '/dog-behavior', label: '🐕 พฤติกรรมสุนัข' })
  links.push({ href: '/allergy', label: '🤧 แพ้อาหาร' })
  links.push({ href: '/obesity', label: '⚖️ น้องอ้วน' })
  return links
}

const GRADE_CONFIG: Record<FoodGrade, { color: string; bgCls: string; label: string }> = {
  A: { color: '#16a34a', bgCls: 'bg-green-500',  label: 'ดีเยี่ยม' },
  B: { color: '#65a30d', bgCls: 'bg-lime-500',   label: 'ดี' },
  C: { color: '#ca8a04', bgCls: 'bg-yellow-500', label: 'ปานกลาง' },
  D: { color: '#ea580c', bgCls: 'bg-orange-500', label: 'ระวัง' },
  F: { color: '#dc2626', bgCls: 'bg-red-500',    label: 'อันตราย' },
}

export default async function FoodDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const food = getFoodBySlug(slug)
  if (!food) notFound()

  const grade = getFoodGrade(food)
  const gradeCfg = grade ? GRADE_CONFIG[grade] : null
  const brandPage = getBrandStats(toSlug(food.brand))
  const similar = getComparableFoods(food)
  const alternatives = getBetterAlternatives(food)
  const prescription = isPrescriptionDiet(food)
  const kind = foodKind(food)
  // Moisture alone (retail listings often carry just that) is not an analysis.
  const hasNutrition = food.protein_pct > 0 || food.fat_pct > 0
  const total = food.green_count + food.yellow_count + food.red_count + food.black_count
  const pantipReview = getFoodReviews(food.id)
  const conditionLinks = getConditionLinks(food)

  return (
    <main className="max-w-2xl mx-auto">
      <FoodProductJsonLd food={food} grade={grade} slug={slug} />
      <TrackRecentFood foodId={food.id} />

      {/* Breadcrumb */}
      <nav aria-label="breadcrumb" className="text-xs text-gray-400 mb-6">
        <a href="/" className="hover:text-orange-600 transition-colors">หน้าหลัก</a>
        <span className="mx-1.5">›</span>
        <a href={`/food/${food.animal}`} className="hover:text-orange-600 transition-colors">
          {food.animal === 'cat' ? 'อาหารแมว' : 'อาหารสุนัข'}
        </a>
        <span className="mx-1.5">›</span>
        {brandPage
          ? <a href={`/food/brand/${brandPage.slug}`} className="hover:text-orange-600 transition-colors">{food.brand}</a>
          : <span className="text-gray-600">{food.brand}</span>}
      </nav>

      {/* Header card */}
      <div className="bg-white rounded-2xl border p-6 mb-4">
        <p className="text-sm text-gray-500 mb-1">
          {/* A product page is out of the index; its brand page is the measured
              one worth passing the link to (lib/brandStats.ts). */}
          {brandPage
            ? <a href={`/food/brand/${brandPage.slug}`} className="hover:text-orange-600 underline decoration-dotted">{food.brand} · ทุก {brandPage.foods.length} สูตร</a>
            : food.brand}
        </p>
        <h1 className="text-2xl font-bold mb-4">{food.name_th || food.name_en}</h1>

        <div className="flex items-center gap-5 mb-4">
          {grade && gradeCfg ? (
            <div className={`w-16 h-16 rounded-full ${gradeCfg.bgCls} flex items-center justify-center text-white text-3xl font-black flex-shrink-0`}>
              {grade}
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 text-sm flex-shrink-0">
              ?
            </div>
          )}
          <div>
            {grade && gradeCfg ? (
              <>
                <p className="font-bold text-lg" style={{ color: gradeCfg.color }}>เกรด {grade} · {gradeCfg.label}</p>
                <p className="text-sm text-gray-500">
                  จัดระดับจากส่วนผสม {total} รายการ
                  {food.ing_total > total ? ` (จากทั้งหมด ${food.ing_total} รายการบนฉลาก)` : ''}
                  {' · '}ส่วนผสมคุณภาพดี {food.green_count} รายการ
                </p>
              </>
            ) : (
              <div>
                <p className="text-sm font-medium text-gray-600">ยังไม่ให้เกรดอาหารตัวนี้</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {food.ing_total > 0
                    ? 'อ่านฉลากได้ไม่ครบพอที่จะให้เกรดอย่างมั่นใจ'
                    : 'ยังไม่มีข้อมูลส่วนประกอบจากผู้ผลิต'}
                </p>
              </div>
            )}
          </div>
        </div>

        {total > 0 && (
          <GradeBar
            green={food.green_count}
            yellow={food.yellow_count}
            red={food.red_count}
            black={food.black_count}
            size="lg"
          />
        )}

        {/* Buy CTA — mirrors the bottom-of-page one so the affiliate link is above the fold */}
        {food.buy_url && (
          <a
            href={affiliateUrl(food.buy_url, food.id)}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="mt-4 w-full text-center bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-6 rounded-2xl transition-colors shadow-sm text-sm block"
          >
            🛒 ซื้อราคาถูกสุด
          </a>
        )}

        {/* Share section */}
        <div className="mt-4 bg-gray-50 rounded-2xl p-4 border border-gray-100">
          <ShareCard food={food} />
        </div>
      </div>

      {/* Nutrition section — a table of four dashes says nothing, so a label
          with no guaranteed analysis gets one honest line instead. */}
      {!hasNutrition ? (
        <section className="mb-4 bg-white border rounded-xl p-4">
          <h2 className="text-base font-bold text-gray-900 mb-1">คุณค่าทางโภชนาการ</h2>
          <p className="text-sm text-gray-600">
            ผู้ขายไม่ได้เปิดเผยค่าวิเคราะห์โภชนาการ (โปรตีน ไขมัน ใยอาหาร ความชื้น) ของสินค้านี้
            เราจึงไม่แสดงตัวเลขและไม่ประเมินเกณฑ์ AAFCO
          </p>
          {kind === 'treat' && (
            <p className="mt-2 text-xs text-gray-500">{AAFCO_LABEL.not_applicable}</p>
          )}
        </section>
      ) : (
      <section className="mb-4 bg-white border rounded-xl p-4">
        <h2 className="text-base font-bold text-gray-900 mb-3">คุณค่าทางโภชนาการ</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2">รายการ</th>
                <th className="pb-2">ตามฉลาก</th>
                <th className="pb-2">Dry Matter</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {/* 0 means the label never listed the value — "0%" would read as a real claim. */}
              <tr><td className="py-2">โปรตีน</td><td>{food.protein_pct > 0 ? `${food.protein_pct}%` : <span className="text-gray-400">—</span>}</td><td className="font-medium">{food.protein_dm > 0 ? `${food.protein_dm}%` : <span className="text-gray-400">—</span>}</td></tr>
              <tr><td className="py-2">ไขมัน</td><td>{food.fat_pct > 0 ? `${food.fat_pct}%` : <span className="text-gray-400">—</span>}</td><td className="font-medium">{food.fat_dm > 0 ? `${food.fat_dm}%` : <span className="text-gray-400">—</span>}</td></tr>
              <tr><td className="py-2">ใยอาหาร</td><td>{food.fiber_pct > 0 ? `${food.fiber_pct}%` : <span className="text-gray-400">—</span>}</td><td className="text-gray-400">—</td></tr>
              <tr><td className="py-2">ความชื้น</td><td>{food.moisture_pct > 0 ? `${food.moisture_pct}%` : <span className="text-gray-400">—</span>}</td><td className="text-gray-400">—</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm font-medium">{AAFCO_LABEL[aafcoStatus(food)]}</p>
        {(aafcoStatus(food) === 'meets' || aafcoStatus(food) === 'below') && (
          <p className="mt-1 text-xs text-gray-400">
            เทียบค่า dry matter กับขั้นต่ำ AAFCO ของ{food.animal === 'cat' ? 'แมว' : 'สุนัข'}
            วัย{food.life_stage === 'puppy' ? 'กำลังโต' : 'โต'} — ไม่ใช่การรับรองจาก AAFCO
          </p>
        )}
      </section>
      )}

      <AdSlot slot="1234567895" format="inline" />

      {/* Ingredients section */}
      {food.ingredients.length > 0 && (
        <section className="mb-4">
          <h2 className="text-base font-bold text-gray-900 mb-3">ส่วนประกอบ ({food.ingredients.length} รายการ)</h2>
          <IngredientGroups ingredients={food.ingredients} />
          <p className="mt-3 text-xs text-gray-400 leading-relaxed">
            เกรดคำนวณจากลำดับและชนิดของส่วนผสมที่ระบุบนฉลาก โดยนับเฉพาะส่วนผสมที่ระบุแหล่งที่มาชัดเจน
            วิตามินและแร่ธาตุไม่ถูกนำมาคิดเกรด และจะไม่ให้เกรดหากอ่านฉลากได้ไม่ถึงครึ่ง
            {' · '}
            <a href="/ingredients" className="text-orange-600 hover:underline">ดูวิธีอ่านฉลากอาหารสัตว์</a>
          </p>
        </section>
      )}

      {/* The upgrade path — placed right after the panel, where the grade has
          just been explained and the visitor otherwise has nowhere to go.
          A therapeutic diet gets an explanation instead of suggestions: its
          grade is low because restricting protein or phosphorus is the point,
          and swapping it is a veterinary decision, not a shopping one. */}
      {prescription ? (
        <section className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <h2 className="text-base font-bold text-amber-900 mb-1">
            อาหารประกอบการรักษาโรค — ไม่แนะนำให้เปลี่ยนเอง
          </h2>
          <p className="text-sm text-amber-800 leading-relaxed">
            อาหารสูตรนี้ใช้ประกอบการรักษาโรค สูตรถูกออกแบบมาให้จำกัดสารอาหารบางอย่าง
            เช่น โปรตีนหรือฟอสฟอรัส ซึ่งเป็นส่วนหนึ่งของการรักษา
            เกรดส่วนประกอบจึงไม่ได้บอกว่าอาหารตัวนี้ดีหรือไม่ดีสำหรับน้องที่ป่วย
            หากต้องการเปลี่ยนอาหาร กรุณาปรึกษาสัตวแพทย์ก่อนเสมอ
          </p>
          <a href="/hospital" className="mt-2 inline-block text-xs font-semibold text-amber-900 hover:underline">
            ค้นหาโรงพยาบาลสัตว์ใกล้คุณ →
          </a>
        </section>
      ) : (
        <BetterAlternatives alternatives={alternatives} currentGrade={grade} />
      )}

      {/* Pantip reviews */}
      {pantipReview && <PantipReviews review={pantipReview} />}

      {/* Similar foods */}
      {similar.length > 0 && (
        <div className="mb-4">
          <SimilarFoods foods={similar} />
        </div>
      )}

      <FoodFaqJsonLd food={food} grade={grade} />

      {/* Buy button */}
      {food.buy_url && (
        <a
          href={affiliateUrl(food.buy_url, food.id)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="w-full text-center bg-orange-500 hover:bg-orange-600 text-white font-bold py-3.5 px-6 rounded-2xl transition-colors shadow-sm text-base block"
        >
          🛒 ซื้อราคาถูกสุด
        </a>
      )}

      {/* Related conditions */}
      <div className="flex flex-wrap gap-2 mt-6">
        {conditionLinks.map(l => (
          <a key={l.href} href={l.href}
            className="px-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs font-semibold text-gray-600 hover:border-orange-200 hover:text-orange-600 transition-colors">
            {l.label}
          </a>
        ))}
      </div>

      {/* No generic RelatedGuides rail: it printed the same four guides on every
          product page. The condition links above are chosen for this product. */}

      <BreadcrumbJsonLd name={food.name_th || food.name_en} />
    </main>
  )
}
