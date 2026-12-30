import type { MetadataRoute } from 'next'
import { loadFoods, foodSlug } from '@/lib/petfood'
import { isIndexableFood, isIndexableHospital, INDEXABLE_DISTRICT_PAGES, INDEXABLE_BRAND_PAGES, INDEXABLE_CITY_24H_PAGES, isIndexableCityHub } from '@/lib/indexing'
import { loadHospitals, hospitalSlug } from '@/lib/hospitals'
import { getIndexableDistricts } from '@/lib/districts'
import { CITY_META } from '@/lib/cityHub'
import { cities24h } from '@/lib/city24h'
import { BREEDS } from '@/lib/breeds'
import { allBrandStats } from '@/lib/brandStats'

const BASE = 'https://www.thailandpethub.com'

export const dynamic = 'force-static'

// `lastModified` is one of the few sitemap fields Google actually uses to
// schedule recrawls; without it a 1,500-URL sitemap gives it no reason to
// prioritise anything, which is how most of the detail pages ended up stuck on
// "Discovered - currently not indexed". Hospital records ship an empty
// `updated_at`, so those fall back to the build date.
const BUILD_DATE = new Date()

function parsedDate(raw: string | undefined): Date {
  if (!raw) return BUILD_DATE
  const d = new Date(raw)
  return isNaN(d.getTime()) ? BUILD_DATE : d
}

export default function sitemap(): MetadataRoute.Sitemap {
  const foods = loadFoods()
  const hospitals = loadHospitals()

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE,                               priority: 1.0,  changeFrequency: 'daily'   },
    { url: `${BASE}/food`,                     priority: 0.9,  changeFrequency: 'daily'   },
    { url: `${BASE}/food/dog`,                 priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/food/cat`,                 priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/food/best`,                priority: 0.8,  changeFrequency: 'weekly'  },
    { url: `${BASE}/food/senior`,              priority: 0.8,  changeFrequency: 'weekly'  },
    { url: `${BASE}/food/puppy`,               priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital`,                 priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital/24h`,             priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital/emergency`,       priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital/exotic`,          priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital/cat`,             priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/hospital/report`,          priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/hospital/prices`,          priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/english-speaking-vets`,    priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/hospital/license`,         priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/vet-license`,              priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/mri`,                      priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/adopt`,                    priority: 0.8,  changeFrequency: 'weekly'  },
    { url: `${BASE}/cost`,                     priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/tips`,                     priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/emergency`,                priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/ingredients`,              priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/toxic`,                    priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/age`,                      priority: 0.6,  changeFrequency: 'monthly' },
    { url: `${BASE}/vaccine`,                  priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/newpet`,                   priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/dental`,                   priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/deworming`,                priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/flea`,                     priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/grooming`,                 priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/microchip`,                priority: 0.7,  changeFrequency: 'yearly'  },
    { url: `${BASE}/training`,                 priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/insurance`,                priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/first-aid`,                priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/potty-training`,           priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/weight`,                   priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/cat-behavior`,             priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/neutering`,                priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/heartworm`,                priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/allergy`,                  priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/cat-boarding`,             priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/en/bring-dog-to-thailand`, priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/en/is-thailand-pet-friendly`, priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/travel`,                   priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/anxiety`,                  priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/kidney-disease`,           priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/raw-food`,                 priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/heatstroke`,               priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/dog-behavior`,             priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/breeds`,                   priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/guides`,                   priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/supplements`,              priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/cat-litter`,               priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/senior-care`,              priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/pregnancy`,                priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/diabetes`,                 priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/poison-plants`,            priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/apartment-pets`,           priority: 0.7,  changeFrequency: 'monthly' },
    { url: `${BASE}/kitten-care`,              priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/puppy-care`,               priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/leash-training`,           priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/cat-scratching`,           priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/ear-care`,                 priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/medicine-tips`,            priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/eye-care`,                 priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/diarrhea`,                 priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/not-eating`,               priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/symptoms`,                 priority: 0.9,  changeFrequency: 'weekly'  },
    { url: `${BASE}/breed-quiz`,               priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/urinary`,                  priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/vomiting`,                 priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/obesity`,                  priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/skin`,                     priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/food-quiz`,                priority: 0.8,  changeFrequency: 'monthly' },
    { url: `${BASE}/why-dogs-eat-grass`,       priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/cat-not-using-litter`,     priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/dog-barking`,              priority: 0.9,  changeFrequency: 'monthly' },
    { url: `${BASE}/checklist`,                priority: 0.7,  changeFrequency: 'weekly'  },
    { url: `${BASE}/contact`,                  priority: 0.5,  changeFrequency: 'yearly'  },
    { url: `${BASE}/about`,                    priority: 0.6,  changeFrequency: 'monthly' },
    { url: `${BASE}/privacy`,                  priority: 0.3,  changeFrequency: 'yearly'  },
    { url: `${BASE}/terms`,                    priority: 0.3,  changeFrequency: 'yearly'  },
    { url: `${BASE}/advertise`,                priority: 0.5,  changeFrequency: 'monthly' },
    { url: `${BASE}/for-clinics`,              priority: 0.5,  changeFrequency: 'monthly' },
  ]

  // Exactly the set the product page leaves indexable (lib/indexing.ts) — a
  // noindex URL in the sitemap spends crawl budget to be told to go away.
  // That set is currently empty by design; the category and hub pages below
  // still carry the catalogue into Search.
  const foodPages: MetadataRoute.Sitemap = foods
    .filter(f => isIndexableFood(f, foodSlug(f)))
    .map(f => ({
      url: `${BASE}/food/${foodSlug(f)}`,
      lastModified: parsedDate(f.updated_at),
      priority: f.ing_total > 0 ? 0.7 : 0.5,
      changeFrequency: 'weekly',
    }))

  const districtPages: MetadataRoute.Sitemap = (INDEXABLE_DISTRICT_PAGES ? getIndexableDistricts() : []).map(d => ({
    url: `${BASE}/hospital/area/${d.district.slug}`,
    lastModified: BUILD_DATE,
    changeFrequency: 'weekly' as const,
    // Above the individual clinic pages: these target the query class that
    // actually converts, and each one links onward to its clinics.
    priority: 0.85,
  }))

  const cityHubPages: MetadataRoute.Sitemap = Object.values(CITY_META).filter(c => isIndexableCityHub(c.slug)).map(c => ({
    url: `${BASE}/hospital/${c.slug}`,
    lastModified: BUILD_DATE,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }))

  // "โรงพยาบาลสัตว์ 24 ชั่วโมง <city>" — only the cities with enough clinics
  // open around the clock to be worth a page of their own (lib/city24h.tsx).
  const city24hPages: MetadataRoute.Sitemap = (INDEXABLE_CITY_24H_PAGES ? cities24h() : []).map(c => ({
    url: `${BASE}/hospital/${CITY_META[c].slug}/24h`,
    lastModified: BUILD_DATE,
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }))

  // Same rule as the product pages above: a noindex URL in the sitemap spends
  // crawl budget to be told to go away. 97 clinics have no licence, no hours,
  // no quotable review and no Search Console impression in three months.
  const hospitalPages: MetadataRoute.Sitemap = hospitals
    .filter(h => isIndexableHospital(h, hospitalSlug(h)))
    .map(h => ({
    url: `${BASE}/hospital/${hospitalSlug(h)}`,
    lastModified: parsedDate(h.updated_at),
    priority: 0.7,
    changeFrequency: 'weekly',
  }))

  const breedPages: MetadataRoute.Sitemap = BREEDS.map(b => ({
    url: `${BASE}/breeds/${b.slug}`,
    lastModified: BUILD_DATE,
    priority: 0.7,
    changeFrequency: 'monthly',
  }))

  // Brand pages: the whole range measured, only for brands past the data gate
  // in lib/brandStats.ts. These, not the product pages, are how the catalogue
  // asks to be indexed.
  const brandPages: MetadataRoute.Sitemap = (INDEXABLE_BRAND_PAGES ? allBrandStats() : []).map(b => ({
    url: `${BASE}/food/brand/${b.slug}`,
    lastModified: BUILD_DATE,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  return [
    ...staticPages.map(p => ({ lastModified: BUILD_DATE, ...p })),
    ...foodPages,
    ...brandPages,
    ...districtPages,
    ...cityHubPages,
    ...city24hPages,
    ...hospitalPages,
    ...breedPages,
  ]
}
