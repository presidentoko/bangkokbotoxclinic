'use client'

import { useMemo, useState } from 'react'

export interface BadgeClinic {
  slug: string
  name: string
  license_no: string | null
  /** Has a share image at /share/<slug>.png (see scripts/build_clinic_shoutouts.py). */
  share: string[] | null
}

const ORIGIN = 'https://www.thailandpethub.com'

export default function BadgePicker({ clinics }: { clinics: BadgeClinic[] }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<BadgeClinic | null>(null)
  const [copied, setCopied] = useState(false)

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    return clinics.filter(c => c.name.toLowerCase().includes(s) || (c.license_no ?? '').includes(s)).slice(0, 12)
  }, [q, clinics])

  const code = picked?.license_no
    ? `<a href="${ORIGIN}/hospital/${picked.slug}" target="_blank"><img src="${ORIGIN}/badge/${picked.slug}" alt="${picked.name} — ThailandPetHub" width="240" height="68"></a>`
    : ''

  return (
    <div className="space-y-4">
      <input
        value={q}
        onChange={e => { setQ(e.target.value); setPicked(null); setCopied(false) }}
        placeholder="พิมพ์ชื่อคลินิก หรือเลขใบอนุญาต"
        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base"
      />
      {!picked && matches.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {matches.map(c => (
            <li key={c.slug}>
              <button onClick={() => setPicked(c)} className="w-full px-4 py-2 text-left hover:bg-gray-50">
                {c.name} {c.license_no && <span className="text-xs text-gray-500">· {c.license_no}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!picked && q.trim().length >= 2 && matches.length === 0 && (
        <p className="text-sm text-gray-600">
          ไม่พบชื่อนี้ในรายการที่จับคู่กับทะเบียนได้ — ไม่ได้แปลว่าคลินิกไม่มีใบอนุญาต ชื่อที่จดทะเบียนมักต่างจากชื่อป้าย
          ส่งเลขใบอนุญาตมาที่ <a href="/contact" className="underline">หน้าติดต่อ</a> แล้วเราจะเพิ่มให้
        </p>
      )}
      {picked && (
        <div className="space-y-3 rounded-lg border bg-gray-50 p-4">
          {picked.share && (
            <div className="space-y-2">
              <p className="font-semibold">ภาพสำหรับโพสต์บนเพจคลินิก</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/share/${picked.slug}.png`} alt={picked.name} width={540} height={540} className="w-full max-w-sm rounded-lg border" />
              <ul className="list-disc pl-5 text-sm text-gray-700">
                {picked.share.map(t => <li key={t}>{t}</li>)}
              </ul>
              <a href={`/share/${picked.slug}.png`} download className="inline-block rounded-lg bg-green-600 px-4 py-2 text-white">ดาวน์โหลดภาพ</a>
            </div>
          )}
          {picked.license_no && <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/badge/${picked.slug}`} alt="" width={240} height={68} />
          <textarea readOnly value={code} rows={4} className="w-full rounded border p-2 font-mono text-xs" />
          <button
            onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}) }}
            className="rounded-lg bg-green-600 px-4 py-2 text-white"
          >
            {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
          </button>
          </>}
          <p className="text-xs text-gray-600">
            Facebook / LINE: ใช้ลิงก์นี้แทน — {ORIGIN}/hospital/{picked.slug}
          </p>
        </div>
      )}
    </div>
  )
}
