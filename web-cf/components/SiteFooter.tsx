"use client";
// 사이트 푸터 — app/layout.tsx 에서 분리 (2026-11-17).
//
// 루트 레이아웃은 headers() 를 읽으면 전 페이지가 동적이 된다(2026-07-31 사고).
// 그래서 언어를 알 방법이 없어 /th 페이지에도 영어 푸터가 붙었다. SiteHeader 처럼
// usePathname 으로 언어를 정한다 — 프리렌더 때도 경로가 정해져 있어 정적 그대로다.
// 영어 출력은 레이아웃에 있던 마크업 그대로.
import { usePathname } from "next/navigation";
import { localePath } from "@/lib/localePath";

export function SiteFooter({ brand, focus, year }: { brand: string; focus: string; year: number }) {
  const pathname = usePathname() || "/";
  const th = pathname === "/th" || pathname.startsWith("/th/");
  if (th) return <ThFooter brand={brand} focus={focus} year={year} />;
  return (
        <footer className="border-t border-[var(--border)] mt-16 bg-white">
          <div className="max-w-5xl mx-auto px-4 py-8 text-sm text-[var(--muted)]">
            <div className="mb-6">
              <div className="flex flex-wrap gap-x-8 gap-y-3 mb-3">
                <a href="/about" className="hover:text-black">About</a>
                {/* /doctors 는 사이트맵에만 있고 사이트 안 어디에서도 링크되지
                    않는 고아였다 — 홈·클리닉·지역·서비스 페이지 전부에서 이
                    허브로 가는 링크가 0개였고, 그 아래 의사 페이지 900여 개도
                    같이 고립돼 있었다. 내부 링크 0개 + 사이트맵에만 존재는
                    구글이 "발견됨 – 색인되지 않음"으로 분류하는 전형적 형태다
                    (2026-08-06 감사). */}
                <a href="/doctors" className="hover:text-black">Doctors</a>
                <a href="/insights" className="hover:text-black">Market Insights</a>
                <a href="/contact" className="hover:text-black">Contact</a>
                {/* 2026-08-25: "For Clinics" 가 bangkoktopclinic.com(자매 사이트,
                    건강검진 가격 비교)으로 나가고 있었다. 이 사이트에는 /for-clinics
                    가 있고 그게 광고 상품을 파는 유일한 페이지다 — 광고주가 광고를
                    보려고 누르는 링크가 다른 도메인의 다른 주제로 새고 있었다.
                    자매 사이트 소개는 SisterSites 컴포넌트가 따로 하므로 여기서
                    중복으로 내보낼 이유도 없다. */}
                <a href="/for-clinics" className="hover:text-black">For Clinics</a>
                <a href="/sitemap.xml" className="hover:text-black">Sitemap</a>
                <a href="/llms.txt" className="hover:text-black">llms.txt</a>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 mb-4 text-xs">
                <span className="font-semibold text-[var(--fg)]">Legal:</span>
                <a href="/terms" className="hover:text-black">Terms</a>
                <a href="/privacy" className="hover:text-black">Privacy</a>
                <a href="/disclaimer" className="hover:text-black">Disclaimer</a>
                <a href="/methodology" className="hover:text-black">Methodology</a>
                {focus === "dental" && <a href="/prices" className="hover:text-black">Dental price guides</a>}
                <a href="/verify" className="hover:text-black">Is this clinic licensed?</a>
                <a href="/corrections" className="hover:text-black">Corrections</a>
              </div>
              <p className="text-xs leading-relaxed max-w-2xl">
                Independent review aggregation. Not affiliated with any clinic. Rankings, Trust Scores, and authenticity estimates are automated opinion based on public data — not statements of fact. Data sourced from public Google Maps listings, refreshed continuously. Sponsored slots are clearly labelled and never replace organic results.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--muted)]">
              <p>© {year} {brand} · Independent directory, not affiliated with any clinic.</p>
              <p className="opacity-70">Review data aggregated from publicly available sources including Google Maps. Rankings and scores are automated opinions, not statements of fact.</p>
            </div>
          </div>
        </footer>
  );
}

// 태국어 푸터. 링크 대상 대부분(/about, /doctors, /terms …)은 영어 전용 페이지라
// 경로는 그대로 두고, 그 사실을 라벨에 적지 않는다(푸터 링크마다 붙이면 시끄럽다).
// 태국어판이 있는 /prices 만 localePath 로 /th 를 붙인다.
function ThFooter({ brand, focus, year }: { brand: string; focus: string; year: number }) {
  return (
    <footer className="border-t border-[var(--border)] mt-16 bg-white">
      <div className="max-w-5xl mx-auto px-4 py-8 text-sm text-[var(--muted)]">
        <div className="mb-6">
          <div className="flex flex-wrap gap-x-8 gap-y-3 mb-3">
            <a href="/about" className="hover:text-black">เกี่ยวกับเรา</a>
            <a href="/doctors" className="hover:text-black">รายชื่อแพทย์</a>
            <a href="/insights" className="hover:text-black">ข้อมูลเชิงลึกตลาด</a>
            <a href="/contact" className="hover:text-black">ติดต่อเรา</a>
            <a href="/for-clinics" className="hover:text-black">สำหรับคลินิก</a>
            <a href="/sitemap.xml" className="hover:text-black">แผนผังเว็บไซต์</a>
            <a href="/llms.txt" className="hover:text-black">llms.txt</a>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mb-4 text-xs">
            <span className="font-semibold text-[var(--fg)]">ข้อกำหนด:</span>
            <a href="/terms" className="hover:text-black">เงื่อนไขการใช้งาน</a>
            <a href="/privacy" className="hover:text-black">นโยบายความเป็นส่วนตัว</a>
            <a href="/disclaimer" className="hover:text-black">ข้อจำกัดความรับผิดชอบ</a>
            <a href="/methodology" className="hover:text-black">วิธีคำนวณคะแนน</a>
            {focus === "dental" && <a href={localePath("th", "/prices")} className="hover:text-black">คู่มือราคาทำฟัน</a>}
            <a href="/verify" className="hover:text-black">ตรวจใบอนุญาตคลินิก</a>
            <a href="/corrections" className="hover:text-black">การแก้ไขข้อมูล</a>
          </div>
          <p className="text-xs leading-relaxed max-w-2xl">
            เว็บไซต์รวบรวมรีวิวอิสระ ไม่มีส่วนเกี่ยวข้องกับคลินิกใด อันดับ คะแนนความน่าเชื่อถือ และค่าประมาณความน่าเชื่อถือของรีวิวเป็นความเห็นที่คำนวณอัตโนมัติจากข้อมูลสาธารณะ ไม่ใช่ข้อเท็จจริง ข้อมูลมาจากหน้าคลินิกสาธารณะบน Google Maps และอัปเดตต่อเนื่อง ตำแหน่งโฆษณาติดป้ายชัดเจนและไม่แทนที่ผลการจัดอันดับปกติ
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--muted)]">
          <p>© {year} {brand} · ไดเรกทอรีอิสระ ไม่มีส่วนเกี่ยวข้องกับคลินิกใด</p>
          <p className="opacity-70">ข้อมูลรีวิวรวบรวมจากแหล่งสาธารณะ รวมถึง Google Maps อันดับและคะแนนเป็นความเห็นที่คำนวณอัตโนมัติ ไม่ใช่ข้อเท็จจริง</p>
        </div>
      </div>
    </footer>
  );
}
