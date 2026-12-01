import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { SearchResults } from "@/components/SearchResults";
import type { Metadata } from "next";

// 정적 셸 + 클라이언트 결과. Cloudflare Workers 정적 호스팅(2026-12-01)에선 요청마다
// 서버 렌더를 할 수 없다. 결과는 components/SearchResults 가 /search-index.json 에서 거른다.
// noindex 이고 robots.txt 에서도 막혀 있는 페이지라 검색 노출엔 영향이 없다.
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Search Golf Courses in Thailand",
  description: "Search Thailand golf courses, driving ranges, and resorts by name, district, or city.",
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <nav className="text-sm text-[var(--muted)] mb-6">
        <a href="/" className="hover:text-[var(--fg)]">Home</a>
        <span className="mx-2">›</span>
        <span>Search</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Search Golf Courses</h1>
      </header>

      <form action="/search" method="get" className="mb-8">
        <div className="flex gap-2 max-w-lg">
          <input
            type="text"
            name="query"
            placeholder="Course name, district, or city..."
            className="flex-1 border border-[var(--border)] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            autoFocus
          />
          <button
            type="submit"
            className="px-5 py-2.5 bg-emerald-700 text-white text-sm font-bold rounded-xl hover:bg-emerald-800 transition"
          >
            Search
          </button>
        </div>
      </form>

      <SearchResults />

      <BreadcrumbJsonLd items={[
        { name: "Home", url: "/" },
        { name: "Search", url: "/search" },
      ]} />
    </div>
  );
}
