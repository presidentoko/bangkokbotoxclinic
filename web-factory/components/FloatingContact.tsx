"use client";

// 모든 페이지 오른쪽 아래의 작은 문의 버튼 (2026-11-10).
// 이메일 주소는 /about 에만 노출하고, 나머지는 이 버튼 → 문의 폼으로 보낸다.
// ShortlistTray(z-40, 하단 전체폭)가 열리면 그 아래로 가려지도록 z-30.

import { usePathname } from "next/navigation";

const LABEL: Record<string, string> = { en: "Contact", ko: "문의", th: "ติดต่อเรา" };

export function FloatingContact() {
  const path = usePathname() || "/";
  if (path.startsWith("/contact") || path.startsWith("/claim") || /^\/(ko|th)\/contact/.test(path)) return null;
  const locale = path.startsWith("/ko") ? "ko" : path.startsWith("/th") ? "th" : "en";
  const href = locale === "en" ? "/contact" : `/${locale}/contact`;
  return (
    <a
      href={href}
      className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold pl-3.5 pr-4 py-2.5 shadow-lg shadow-black/20"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      {LABEL[locale]}
    </a>
  );
}
