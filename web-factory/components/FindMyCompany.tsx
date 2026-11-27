"use client";

// 공급사용 "내 회사 찾기". 결과마다 프로필 보기 + 바로 인수(claim).
// browse-index.json (약 3.6MB) 은 입력창에 처음 포커스할 때만 받는다.

import { useMemo, useRef, useState } from "react";

type Row = { id: string; name: string; city_label?: string; district?: string; dbd?: boolean };

const TXT = {
  en: { label: "Find your company", sub: "ค้นหาบริษัทของคุณ", ph: "Company name, in English or Thai", loading: "Loading directory…", dbd: " · DBD registry matched", view: "View profile", claim: "Claim — free", nf: "Not found.", req: "Request a free listing", nf2: " and we will add you.", reqHref: "/for-suppliers#free-listing" },
  th: { label: "ค้นหาบริษัทของคุณ", sub: "Find your company", ph: "ชื่อบริษัท ภาษาไทยหรืออังกฤษ", loading: "กำลังโหลดรายชื่อ…", dbd: " · ตรงกับทะเบียน DBD", view: "ดูโปรไฟล์", claim: "ยืนยันฟรี", nf: "ไม่พบบริษัท", req: "ขอลงรายชื่อฟรี", nf2: " แล้วเราจะเพิ่มให้", reqHref: "/th/for-suppliers#free-listing" },
};

export function FindMyCompany({ autoFocus = false, locale = "en" }: { autoFocus?: boolean; locale?: "en" | "th" }) {
  const t = TXT[locale];
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const started = useRef(false);

  function load() {
    if (started.current) return;
    started.current = true;
    setLoading(true);
    // 정적 색인 + 방금 승인돼 아직 빌드에 안 들어간 업체(/api/live-listings). 후자가 실패해도 검색은 된다.
    const live = fetch("/api/live-listings").then((r) => (r.ok ? r.json() : [])).catch(() => []);
    Promise.all([fetch("/browse-index.json").then((r) => r.json()), live])
      .then(([d, l]: [Row[], Row[]]) => {
        const seen = new Set(d.map((r) => r.id));
        setRows([...l.filter((r) => !seen.has(r.id)), ...d]);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }

  const hits = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!rows || term.length < 2) return [];
    const out: Row[] = [];
    for (const r of rows) {
      if (r.name.toLowerCase().includes(term)) {
        out.push(r);
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [rows, q]);

  const term = q.trim();

  return (
    <div>
      <label htmlFor="find-my-company" className="block text-sm font-bold text-stone-800 mb-1.5">
        {t.label} <span className="font-normal text-stone-500">· {t.sub}</span>
      </label>
      <input
        id="find-my-company"
        type="search"
        autoFocus={autoFocus}
        value={q}
        onFocus={load}
        onChange={(e) => { load(); setQ(e.target.value); }}
        placeholder={t.ph}
        className="w-full rounded-xl border-2 border-stone-300 focus:border-teal-600 outline-none px-4 py-3 text-base bg-white"
      />

      {loading && <p className="text-sm text-stone-500 mt-2">{t.loading}</p>}

      {hits.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-200 border border-stone-200 rounded-xl bg-white overflow-hidden">
          {hits.map((h) => (
            <li key={h.id} className="p-3 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-stone-900 truncate">{h.name}</p>
                <p className="text-xs text-stone-500">
                  {[h.district, h.city_label].filter(Boolean).join(", ")}
                  {h.dbd ? t.dbd : ""}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <a href={`/supplier/${h.id}`} className="text-sm font-bold px-3 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-50">
                  {t.view}
                </a>
                <a
                  href={`/claim?id=${encodeURIComponent(h.id)}&name=${encodeURIComponent(h.name)}`}
                  rel="nofollow"
                  className="text-sm font-bold px-3 py-1.5 rounded-lg bg-teal-700 text-white hover:bg-teal-800"
                >
                  {t.claim}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rows && term.length >= 2 && hits.length === 0 && (
        <p className="text-sm text-stone-600 mt-3">
          {t.nf} <a href={t.reqHref} className="underline font-bold">{t.req}</a>{t.nf2}
        </p>
      )}
    </div>
  );
}
