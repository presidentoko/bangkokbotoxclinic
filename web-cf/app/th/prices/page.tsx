// /th/prices — 치과 가격 가이드 목록 태국어판 (2026-11-17).
// app/prices/page.tsx 와 같은 데이터·같은 구조. 문구만 태국어(lib/dentalPriceGuideTh.ts).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteConfig } from "@/lib/site";
import { GUIDES, guideData, baht } from "@/lib/dentalPriceGuide";
import { guideTh, sourceLabelTh, groupLabelTh } from "@/lib/dentalPriceGuideTh";

export const metadata: Metadata = {
  title: "ราคาทำฟันในกรุงเทพฯ: รากฟันเทียม วีเนียร์ ฟอกสีฟัน Invisalign",
  description: "ราคาที่คลินิกทันตกรรมในกรุงเทพฯ ประกาศไว้สำหรับรากฟันเทียม วีเนียร์ ฟอกสีฟัน และ Invisalign เปรียบเทียบจากราคาที่เผยแพร่จริง",
  alternates: {
    canonical: "/th/prices",
    languages: { en: "/prices", th: "/th/prices", "x-default": "/prices" },
  },
};

export default function ThPricesIndex() {
  if (getSiteConfig().focus !== "dental") notFound();
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/th" className="hover:text-[var(--fg)]">หน้าแรก</a>
        <span className="mx-2">›</span>
        <span>คู่มือราคา</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">คู่มือราคาทำฟันในกรุงเทพฯ</h1>
      <p className="text-[var(--muted)] mb-8 max-w-2xl">
        ราคาที่คลินิกทันตกรรมในกรุงเทพฯ ประกาศไว้บน HDmall หรือบนเว็บไซต์ของคลินิกเอง จัดกลุ่มให้เทียบแบบเดียวกันได้ แต่ละคู่มือระบุว่าราคามาจากไหนและเก็บข้อมูลเมื่อไหร่
      </p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => {
          const { proc, headline } = guideData(g);
          const th = guideTh(g);
          return (
            <li key={g.slug}>
              <a href={`/th/prices/${g.slug}`} className="block h-full rounded-xl border border-[var(--border)] bg-white p-4 hover:border-[var(--accent)] transition">
                <div className="font-bold mb-1">{th.title}</div>
                <div className="text-xs text-[var(--muted)] mb-3">{proc.n_packages} รายการ · {proc.n_clinics} คลินิก · {sourceLabelTh(proc)}</div>
                {headline && (
                  <div className="text-sm tabular-nums">
                    {groupLabelTh(headline, "")}: {baht(headline.min)}–{baht(headline.max)}
                  </div>
                )}
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-sm">
        <a href="/th/c/dental" className="underline">คลินิกทันตกรรมในกรุงเทพฯ ตามคะแนนความน่าเชื่อถือ →</a>
      </p>
    </div>
  );
}
