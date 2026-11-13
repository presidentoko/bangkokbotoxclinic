'use client'
import { useState } from 'react'

/**
 * Shown when a food search finds nothing. Brand requests used to arrive only
 * as social-media comments ("Maxima? Ostech?"); this sends the same request
 * to the Telegram inbox through /api/contact, with the search text attached.
 */
export default function BrandRequestButton({ query }: { query: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const q = query.trim()
  if (!q) return null

  async function send() {
    setState('sending')
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: 'ขอเพิ่มแบรนด์ (ค้นหาไม่พบ)',
          message: `ขอเพิ่มอาหาร: ${q.slice(0, 200)}\nหน้า: ${location.pathname}${location.search}`,
        }),
      })
      setState(r.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <p className="mt-5 text-sm text-green-700">
        ได้รับคำขอ &ldquo;{q}&rdquo; แล้ว — เราจะเพิ่มพร้อมรายการส่วนผสมและเกรดเมื่อหาฉลากจริงได้
      </p>
    )
  }

  return (
    <div className="mt-5">
      <button
        onClick={send}
        disabled={state === 'sending'}
        className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 disabled:opacity-60 min-h-[44px]"
      >
        {state === 'sending' ? 'กำลังส่ง…' : `ขอให้เพิ่ม “${q.length > 30 ? q.slice(0, 30) + '…' : q}”`}
      </button>
      {state === 'error' && (
        <p className="mt-2 text-xs text-red-500">ส่งไม่สำเร็จ ลองอีกครั้ง หรือแจ้งที่หน้า <a href="/contact" className="underline">ติดต่อเรา</a></p>
      )}
    </div>
  )
}
