import type { Metadata } from "next";
import Link from "next/link";

// 2026-12-22 감사: 404 페이지 title 이 홈 제목 그대로 나갔다.
export const metadata: Metadata = {
  title: { absolute: "Page not found" },
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="max-w-2xl mx-auto px-4 py-20 text-center">
      <h1 className="text-2xl font-bold mb-3">Page not found</h1>
      <p className="text-gray-600 mb-6">This page does not exist or has moved.</p>
      <Link href="/" className="underline">Back to home</Link>
    </main>
  );
}
