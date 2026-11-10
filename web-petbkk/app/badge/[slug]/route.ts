import { loadHospitals, hospitalSlug, getHospitalBySlug } from '@/lib/hospitals'
import { getLicense } from '@/lib/licenses'

/**
 * The badge a licensed clinic can put on its own website or Facebook page.
 *
 * It says one thing we can stand behind: this clinic's name was found in the
 * DLD licence register, with the number. It does not say "recommended", "top"
 * or "verified by us" — we did not inspect anything, and a badge that implies
 * an endorsement is the kind of claim the 2026-09 demotion punished.
 *
 * Only clinics with a licence match get a badge URL; everything else 404s at
 * build time (dynamicParams = false), so the badge cannot be put on a clinic
 * we know nothing about.
 */
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return loadHospitals()
    .filter(h => getLicense(h.id))
    .map(h => ({ slug: hospitalSlug(h) }))
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const h = getHospitalBySlug(slug)
  const lic = h ? getLicense(h.id) : null
  if (!h || !lic) return new Response('Not found', { status: 404 })

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="68" viewBox="0 0 240 68" role="img" aria-label="พบในทะเบียนสถานพยาบาลสัตว์ กรมปศุสัตว์ เลขที่ ${esc(lic.license_no)}">
  <rect x="0.5" y="0.5" width="239" height="67" rx="10" fill="#ffffff" stroke="#16a34a"/>
  <circle cx="30" cy="34" r="17" fill="#16a34a"/>
  <path d="M21.5 34.5l6 6 11-12" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="56" y="23" font-family="'Noto Sans Thai','Leelawadee UI',Tahoma,sans-serif" font-size="12.5" font-weight="700" fill="#14532d">พบในทะเบียนกรมปศุสัตว์</text>
  <text x="56" y="40" font-family="'Noto Sans Thai','Leelawadee UI',Tahoma,sans-serif" font-size="11" fill="#374151">ใบอนุญาตเลขที่ ${esc(lic.license_no)}</text>
  <text x="56" y="56" font-family="'Noto Sans Thai','Leelawadee UI',Tahoma,sans-serif" font-size="10" fill="#6b7280">ตรวจสอบได้ที่ ThailandPetHub</text>
</svg>`

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
    },
  })
}
