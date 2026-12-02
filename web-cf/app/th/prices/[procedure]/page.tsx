// /th/prices/[procedure] — 치과 가격 가이드 태국어판 (2026-11-17).
//
// app/prices/[procedure]/page.tsx 를 그대로 옮겼다: 같은 데이터(GUIDES·guideData),
// 같은 generateStaticParams·dynamicParams=false(정적 프리렌더 — CF Worker Free 10ms
// CPU 한도라 요청당 계산을 두지 않는다). 숫자는 전부 데이터에서, 문장은
// lib/dentalPriceGuideTh.ts 에서. 영어판에 없는 주장은 넣지 않는다.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadMasterDb, clinicPath } from "@/lib/data";
import { applySiteFilter, getSiteConfig } from "@/lib/site";
import { BreadcrumbJsonLd, FaqJsonLd } from "@/components/JsonLd";
import { FaqSection } from "@/components/FaqSection";
import { GUIDES, findGuide, guideData, baht, type GuideGroup, type GuideItem } from "@/lib/dentalPriceGuide";
import {
  guideTh, sourceLabelTh, ladderSentenceTh, groupLabelTh, groupTh, subTh, dateLabelTh, monthYearTh,
} from "@/lib/dentalPriceGuideTh";
import { thDistrict } from "@/lib/th-labels";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ procedure: g.slug }));
}

function capturedSpan(from: string, to: string, fmt: (iso: string) => string): string {
  return from === to || fmt(from) === fmt(to) ? fmt(to) : `${fmt(from)}–${fmt(to)}`;
}

function titleFor(slug: string) {
  const cfg = findGuide(slug);
  if (!cfg) return null;
  const { proc } = guideData(cfg);
  const th = guideTh(cfg);
  return { cfg, th, proc, title: `${th.title} (${proc.captured_to.slice(0, 4)}): เทียบราคาที่ประกาศ ${proc.n_packages} รายการ` };
}

export async function generateMetadata({ params }: { params: Promise<{ procedure: string }> }): Promise<Metadata> {
  const { procedure } = await params;
  const t = titleFor(procedure);
  if (!t || getSiteConfig().focus !== "dental") return { title: "ไม่พบหน้านี้", robots: { index: false } };
  const { headline } = guideData(t.cfg);
  const lead = headline
    ? `${t.th.short}ในกรุงเทพฯ: ${baht(headline.min)}–${baht(headline.max)} สำหรับ ${groupLabelTh(headline, "")}. `
    : "";
  const description = `${lead}เปรียบเทียบจากราคาที่ประกาศ ${t.proc.n_packages} รายการ ของ ${t.proc.n_clinics} คลินิกในกรุงเทพฯ และปริมณฑล (${sourceLabelTh(t.proc)}) เก็บข้อมูล ${capturedSpan(t.proc.captured_from, t.proc.captured_to, monthYearTh)}`;
  return {
    title: t.title,
    description,
    alternates: {
      canonical: `/th/prices/${t.cfg.slug}`,
      languages: { en: `/prices/${t.cfg.slug}`, th: `/th/prices/${t.cfg.slug}`, "x-default": `/prices/${t.cfg.slug}` },
    },
    openGraph: { siteName: getSiteConfig().brand, locale: "th_TH", title: t.title, description },
  };
}

function GroupRow({ g, procedure }: { g: GuideGroup; procedure: string }) {
  return (
    <tr className="border-t border-[var(--border)]">
      <td className="py-2 pr-3 font-medium">{groupLabelTh(g, procedure)}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{g.n}</td>
      <td className="py-2 pr-3 text-right tabular-nums">{baht(g.min)}</td>
      <td className="py-2 pr-3 text-right tabular-nums font-semibold">{g.median != null ? baht(g.median) : "—"}</td>
      <td className="py-2 pr-3 text-right tabular-nums text-[var(--muted)]">
        {g.p25 != null && g.p75 != null ? `${baht(g.p25)}–${baht(g.p75)}` : "—"}
      </td>
      <td className="py-2 text-right tabular-nums">{baht(g.max)}</td>
    </tr>
  );
}

export default async function ThPriceGuidePage({ params }: { params: Promise<{ procedure: string }> }) {
  const { procedure } = await params;
  const t = titleFor(procedure);
  if (!t || getSiteConfig().focus !== "dental") notFound();
  const { cfg, th, proc, title } = t;
  const { headline } = guideData(cfg);

  const db = await loadMasterDb();
  const scoped = applySiteFilter(db.clinics, getSiteConfig());
  const byId = new Map(scoped.map((c) => [c.id, c]));
  const ladder = ladderSentenceTh(cfg, proc);
  const faqs = th.faqs(proc, headline);
  const shown = proc.items.slice(0, 25);
  const rest = proc.items.slice(25);

  const renderRow = (r: GuideItem, i: number) => {
    const c = byId.get(r.clinic_id);
    return (
      <tr key={i} className="border-t border-[var(--border)] align-top">
        <td className="py-2 pr-3 text-right tabular-nums font-semibold whitespace-nowrap">
          {baht(r.price)}
          {r.listed != null && proc.source !== "HDmall" && <span className="font-normal text-[var(--muted)]">–{baht(r.listed)}</span>}
        </td>
        <td className="py-2 pr-3">
          {c ? (
            <a href={clinicPath(db.clinics, c, "th")} className="font-medium hover:underline">{r.clinic}</a>
          ) : (
            <span className="font-medium">{r.clinic}</span>
          )}
          {r.district && <span className="text-xs text-[var(--muted)]"> · {thDistrict(r.district)}</span>}
        </td>
        <td className="py-2 pr-3 text-xs text-[var(--muted)]">{groupTh(r.group)}{r.sub ? ` · ${subTh(r.sub)}` : ""}</td>
        <td className="py-2 text-xs">
          {r.url ? <a href={r.url} rel="nofollow noopener" target="_blank" className="underline text-[var(--muted)]">{r.source}</a> : null}
        </td>
      </tr>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <BreadcrumbJsonLd
        items={[
          { name: "หน้าแรก", url: "/th" },
          { name: "คู่มือราคา", url: "/th/prices" },
          { name: th.title, url: `/th/prices/${cfg.slug}` },
        ]}
      />
      <FaqJsonLd faqs={faqs} />

      <nav className="text-sm text-[var(--muted)] mb-4">
        <a href="/th" className="hover:text-[var(--fg)]">หน้าแรก</a>
        <span className="mx-2">›</span>
        <a href="/th/prices" className="hover:text-[var(--fg)]">คู่มือราคา</a>
        <span className="mx-2">›</span>
        <span>{th.short}</span>
      </nav>

      <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">{title}</h1>
      <p className="text-[var(--muted)] mb-6 max-w-2xl">
        เราเปรียบเทียบราคา {proc.n_packages} รายการ ที่คลินิกทันตกรรมในกรุงเทพฯ และปริมณฑล {proc.n_clinics} แห่งประกาศไว้ สำหรับ{th.scope} ราคาเป็นราคาที่ประกาศจาก{sourceLabelTh(proc)} เก็บข้อมูล {capturedSpan(proc.captured_from, proc.captured_to, dateLabelTh)} แสดงเป็นเงินบาท {th.unit}
      </p>

      {headline && (
        <section className="rounded-xl border border-[var(--border)] bg-white p-5 mb-8" aria-label="ราคาหลัก">
          <div className="text-xs uppercase tracking-widest text-[var(--muted)] mb-1">
            {groupLabelTh(headline, "")} · {headline.n} รายการ
          </div>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <div>
              <span className="text-3xl font-bold tabular-nums">{headline.median != null ? baht(headline.median) : baht(headline.min)}</span>
              <span className="text-sm text-[var(--muted)] ml-2">{headline.median != null ? "ราคากลาง" : "ราคาต่ำสุด"}</span>
            </div>
            <div className="text-sm text-[var(--muted)] tabular-nums">
              ต่ำสุด {baht(headline.min)} · สูงสุด {baht(headline.max)}
              {headline.p25 != null && headline.p75 != null && <> · ครึ่งกลาง {baht(headline.p25)}–{baht(headline.p75)}</>}
            </div>
          </div>
        </section>
      )}

      <section className="mb-8" aria-label="ราคาแยกตามกลุ่ม">
        <h2 className="text-xl font-bold mb-3">{th.groupBy}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <th className="font-semibold pb-2 pr-3">กลุ่ม</th>
                <th className="font-semibold pb-2 pr-3 text-right">จำนวนรายการ</th>
                <th className="font-semibold pb-2 pr-3 text-right">ต่ำสุด</th>
                <th className="font-semibold pb-2 pr-3 text-right">ราคากลาง</th>
                <th className="font-semibold pb-2 pr-3 text-right">ครึ่งกลาง</th>
                <th className="font-semibold pb-2 text-right">สูงสุด</th>
              </tr>
            </thead>
            <tbody>
              {proc.groups.map((g) => (
                <GroupRow key={`${g.group}|${g.sub}`} g={g} procedure={cfg.procedure} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--muted)] mt-3">
          &ldquo;ราคากลาง&rdquo; คือค่ามัธยฐาน และ &ldquo;ครึ่งกลาง&rdquo; คือช่วงเปอร์เซ็นไทล์ที่ 25–75 แสดงเฉพาะกลุ่มที่มีอย่างน้อย 3 รายการ{" "}
          {th.caveat}
        </p>
        {ladder && <p className="text-sm mt-3">{ladder}</p>}
      </section>

      <section className="mb-8" aria-label="รายการทั้งหมด">
        <h2 className="text-xl font-bold mb-3">ทุกรายการ เรียงจากถูกที่สุด</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <th className="font-semibold pb-2 pr-3 text-right">ราคา</th>
                <th className="font-semibold pb-2 pr-3">คลินิก</th>
                <th className="font-semibold pb-2 pr-3">ประเภท</th>
                <th className="font-semibold pb-2">ที่มา</th>
              </tr>
            </thead>
            <tbody>{shown.map(renderRow)}</tbody>
          </table>
          {rest.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-[var(--accent)] font-semibold">ดูอีก {rest.length} รายการ</summary>
              <table className="w-full text-sm mt-2">
                <tbody>{rest.map(renderRow)}</tbody>
              </table>
            </details>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-white p-5 mb-8 text-sm leading-relaxed" aria-label="ที่มาของตัวเลข">
        <h2 className="text-base font-bold mb-2">ตัวเลขเหล่านี้มาจากไหน</h2>
        <ul className="list-disc pl-5 space-y-1 text-[var(--muted)]">
          <li>
            {proc.source === "HDmall"
              ? <>ที่มา: ราคาแพ็กเกจที่คลินิกประกาศบน HDmall เก็บข้อมูล {capturedSpan(proc.captured_from, proc.captured_to, dateLabelTh)} มีเฉพาะคลินิกที่ลงประกาศบน HDmall จึงไม่ใช่ทุกคลินิกในเมือง</>
              : <>ที่มา: ตารางราคาที่คลินิกเผยแพร่บนเว็บไซต์ของตัวเอง เก็บข้อมูล {capturedSpan(proc.captured_from, proc.captured_to, dateLabelTh)} มีเฉพาะคลินิกที่เผยแพร่ตารางราคา จึงไม่ใช่ทุกคลินิกในเมือง</>}
          </li>
          <li>เป็นราคาที่ประกาศ ไม่ใช่ใบเสนอราคา โปรโมชันอาจเปลี่ยนราคา และค่าใช้จ่ายสุดท้ายขึ้นกับผลการตรวจ</li>
          <li>เราเทียบแบบเดียวกัน: หนึ่งกลุ่มต่อหนึ่งประเภทการรักษา ไม่รวมค่าตรวจ เอกซเรย์ และค่าปรึกษา และรายการที่ซ้ำกันจากคลินิกเดียวกันนับครั้งเดียว</li>
          <li>&ldquo;กรุงเทพฯ และปริมณฑล&rdquo; หมายถึงคลินิกที่ไดเรกทอรีของเราจัดไว้ในกรุงเทพฯ ซึ่งรวมบางอำเภอของนนทบุรี ปทุมธานี และสมุทรปราการ</li>
          <li>สองสาขาของเครือเดียวกันนับเป็นคนละคลินิก</li>
          <li>เป็นข้อมูลทั่วไป ไม่ใช่คำแนะนำทางทันตกรรม ควรปรึกษาทันตแพทย์ที่มีใบอนุญาตว่าคุณต้องรักษาอะไร</li>
        </ul>
        <p className="mt-3">
          {/* /methodology·/disclaimer 는 영어 전용 페이지다(태국어판 없음). */}
          <a href="/methodology" className="underline">วิธีคำนวณฉบับเต็ม (ภาษาอังกฤษ)</a> · <a href="/disclaimer" className="underline">ข้อจำกัดความรับผิดชอบทางการแพทย์ (ภาษาอังกฤษ)</a>
        </p>
      </section>

      <div className="mb-8">
        <FaqSection faqs={faqs} lang="th" />
      </div>

      <section aria-label="คู่มือราคาอื่น">
        <h2 className="text-base font-bold mb-2">คู่มือราคาทำฟันอื่นๆ</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {GUIDES.filter((g) => g.slug !== cfg.slug).map((g) => (
            <li key={g.slug}>
              <a href={`/th/prices/${g.slug}`} className="inline-block rounded-full border border-[var(--border)] bg-white px-3 py-1.5 hover:border-[var(--accent)]">{guideTh(g).title}</a>
            </li>
          ))}
          <li>
            <a href="/th/c/dental" className="inline-block rounded-full border border-[var(--border)] bg-white px-3 py-1.5 hover:border-[var(--accent)]">คลินิกทันตกรรมที่ดีที่สุดในกรุงเทพฯ</a>
          </li>
        </ul>
      </section>
    </div>
  );
}
