"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CONCERN_KEYS, FLAG_PENALTY, checkInci, type CheckDbEntry, type ConcernKey } from "@/lib/ingredient-check";

const LABEL: Record<ConcernKey, { th: string; en: string }> = {
  acne: { th: "สิว", en: "Acne" },
  whitening: { th: "ผิวกระจ่างใส", en: "Brightening" },
  antiaging: { th: "ริ้วรอย", en: "Anti-aging" },
  pores: { th: "รูขุมขน", en: "Pores" },
  oilcontrol: { th: "ควบคุมความมัน", en: "Oil control" },
  sensitive: { th: "ผิวแพ้ง่าย", en: "Sensitive skin" },
};

const SAMPLE = "Aqua, Glycerin, Niacinamide, Butylene Glycol, Panthenol, Phenoxyethanol, Hyaluronic Acid, Parfum";

// A score at the floor means "no relevant active found", not "bad".
const FLOOR = 10;

export function IngredientCheck({ db, locale }: { db: CheckDbEntry[]; locale: "th" | "en" }) {
  const th = locale === "th";
  const [text, setText] = useState("");
  const [done, setDone] = useState("");
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => (done.trim() ? checkInci(done, db) : null), [done, db]);
  const ranked = useMemo(
    () => (result ? [...CONCERN_KEYS].sort((a, b) => result.scores[b] - result.scores[a]) : []),
    [result]
  );
  const top = result && ranked.length && result.scores[ranked[0]] > FLOOR ? ranked[0] : null;

  function summary() {
    if (!result) return "";
    const lines = ranked.map((c) => `${th ? LABEL[c].th : LABEL[c].en}: ${Math.round(result.scores[c])}/100`);
    return `${th ? "คะแนนส่วนผสม (bangkokfillers.com/th/check)" : "Ingredient score (bangkokfillers.com/en/check)"}\n${lines.join("\n")}`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard can be blocked; the numbers are on screen anyway */
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="inci" className="block text-sm font-semibold text-neutral-800">
          {th ? "วางรายการส่วนผสมจากหลังขวด" : "Paste the ingredient list from the back of the bottle"}
        </label>
        <textarea
          id="inci"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={SAMPLE}
          className="w-full rounded-2xl border border-[#efe1db] bg-white px-4 py-3 text-sm text-neutral-800 shadow-sm shadow-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDone(text)}
            disabled={!text.trim()}
            className="rounded-full bg-rose-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {th ? "ตรวจส่วนผสม" : "Check ingredients"}
          </button>
          <button
            type="button"
            onClick={() => {
              setText(SAMPLE);
              setDone(SAMPLE);
            }}
            className="rounded-full border border-[#efe1db] bg-white px-5 py-2 text-sm text-neutral-600 transition-colors hover:border-rose-300"
          >
            {th ? "ลองตัวอย่าง" : "Try an example"}
          </button>
        </div>
      </div>

      {result && result.entries.length > 0 && (
        <section aria-live="polite" className="space-y-5">
          {result.matched.length === 0 ? (
            <p className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 text-sm text-neutral-600">
              {th
                ? `ไม่พบสารออกฤทธิ์ที่เรารู้จักในรายการนี้ (อ่านได้ ${result.entries.length} รายการ) ลองตรวจว่าวางเป็นชื่อ INCI ภาษาอังกฤษ คั่นด้วยจุลภาค`
                : `We found none of the actives we track in this list (${result.entries.length} entries read). Check that it is the English INCI list, separated by commas.`}
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <h2 className="font-serif-display text-lg font-semibold text-neutral-900">
                  {th ? "คะแนนส่วนผสมตามปัญหาผิว" : "Ingredient score by concern"}
                </h2>
                {ranked.map((c) => {
                  const v = result.scores[c];
                  return (
                    <div key={c} className="flex items-center gap-3 text-sm">
                      <span className="w-32 shrink-0 text-neutral-700">{th ? LABEL[c].th : LABEL[c].en}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f6ece7]">
                        <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.round(v)}%` }} />
                      </div>
                      <span className="w-14 text-right tabular-nums text-neutral-800">{Math.round(v)}/100</span>
                    </div>
                  );
                })}
                <p className="text-xs text-[#8a7a76] leading-relaxed">
                  {th
                    ? result.flags.length
                      ? `ถ้าไม่พบสารออกฤทธิ์ที่ตรงกับปัญหา คะแนนเริ่มที่ 10 แล้วหัก ${FLAG_PENALTY * result.flags.length} จากสารที่ต้องระวังในรายการนี้ — คะแนนต่ำไม่ได้แปลว่าสินค้าไม่ดี`
                      : "คะแนน 10 = ไม่พบสารออกฤทธิ์ที่ตรงกับปัญหานั้น ไม่ได้แปลว่าสินค้าไม่ดี"
                    : result.flags.length
                      ? `With no matching active, a concern starts at 10 and loses ${FLAG_PENALTY * result.flags.length} for the flagged ingredients in this list — a low score does not mean the product is bad.`
                      : "A score of 10 means no matching active was found for that concern, not that the product is bad."}
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="font-serif-display text-lg font-semibold text-neutral-900">
                  {th ? "สารที่เราจับได้" : "Actives we recognised"}
                </h2>
                <ul className="space-y-1.5 text-sm">
                  {result.matched
                    .filter((m) => Object.values(m.concern_efficacy).some((x) => x > 0) || m.safety_flags.length > 0)
                    .map((m) => {
                      const below = result.belowLine.includes(m.inci);
                      return (
                        <li key={m.inci} className="rounded-xl border border-[#efe1db] bg-white px-4 py-2.5">
                          <span className="font-medium text-neutral-800">{m.inci}</span>
                          {th && m.th_name ? <span className="text-neutral-500"> · {m.th_name}</span> : null}
                          <span className="text-neutral-500">
                            {" "}
                            · {th ? "ลำดับที่" : "position"} {m.position + 1}
                          </span>
                          {below && (
                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              {th ? "อยู่หลังเส้น 1% — นับน้ำหนักครึ่งเดียว" : "after the 1% line — counted at half weight"}
                            </span>
                          )}
                          {m.safety_flags.map((f) => (
                            <span key={f} className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              ⚠ {f}
                            </span>
                          ))}
                        </li>
                      );
                    })}
                </ul>
                <p className="text-xs text-[#8a7a76] leading-relaxed">
                  {th
                    ? `เส้น 1% คือสารตัวแรกที่ปกติใช้ไม่เกิน 1% (เช่น สารกันเสีย) ในรายการนี้อยู่ที่ลำดับ ${result.line + 1} ลำดับส่วนผสมเรียงจากมากไปน้อยจนถึงเส้นนี้ หลังจากนั้นเรียงตามอำเภอใจ`
                    : `The 1% line is the first ingredient normally used at 1% or less (such as a preservative); here it falls at position ${result.line + 1}. Order reflects concentration down to that line, and is free after it.`}
                </p>
              </div>

              {(result.hasFragrance || result.irritantForSensitive) && (
                <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {th
                    ? "รายการนี้มีน้ำหอมหรือสารที่ผิวแพ้ง่ายมักระคายเคือง จึงไม่เหมาะจะเป็นตัวเลือกแรกของผิวแพ้ง่าย"
                    : "This list has fragrance or an ingredient that sensitive skin often reacts to, so it is not a first pick for sensitive skin."}
                </p>
              )}

              {result.unmatched.length > 0 && (
                <p className="text-xs text-[#8a7a76] leading-relaxed">
                  {th
                    ? `อ่านได้ ${result.entries.length} รายการ จับคู่กับพจนานุกรมสารเด่นของเรา ${result.matched.length} รายการ อีก ${result.unmatched.length} รายการ (ส่วนใหญ่เป็นตัวทำละลาย อิมัลซิไฟเออร์ สารกันเสีย) เราไม่ได้ให้คะแนน — ไม่รู้จัก ไม่ได้แปลว่าไม่ดี`
                    : `${result.entries.length} entries read, ${result.matched.length} matched our dictionary of notable ingredients. The other ${result.unmatched.length} (mostly solvents, emulsifiers and preservatives) are not scored — unrecognised does not mean bad.`}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={copy}
                  className="rounded-full border border-[#efe1db] bg-white px-4 py-2 text-sm text-neutral-700 transition-colors hover:border-rose-300"
                >
                  {copied ? (th ? "คัดลอกแล้ว" : "Copied") : th ? "คัดลอกผลไปแชร์" : "Copy result to share"}
                </button>
                {top && (
                  <Link href={`/${locale}/${top}`} className="text-sm font-medium text-rose-500 hover:underline">
                    {th ? `ดูอันดับสินค้าสำหรับ${LABEL[top].th}` : `See top products for ${LABEL[top].en.toLowerCase()}`} →
                  </Link>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
