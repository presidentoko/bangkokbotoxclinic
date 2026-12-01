"use client";

// /search 의 결과 목록. 2026-12-01 Cloudflare Workers 정적 호스팅으로 옮기면서
// 서버 렌더(force-dynamic)를 쓸 수 없게 됐다 — 쿼리를 URL 에서 읽고, 홈 검색창이
// 이미 쓰는 /search-index.json 을 받아 브라우저에서 거른다. 매칭 규칙은 예전 서버
// 렌더와 같다(이름·지역·도시, 2글자 이상, 최대 60개). 주소는 색인에 없어서 빠졌다.

import { useEffect, useState } from "react";
import type { SearchableEntity } from "@/components/SearchBar";

export function SearchResults() {
  const [rawQ, setRawQ] = useState<string | null>(null);
  const [index, setIndex] = useState<SearchableEntity[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const q = (sp.get("query") ?? sp.get("q") ?? "").trim();
    setRawQ(q);
    const input = document.querySelector<HTMLInputElement>('input[name="query"]');
    if (input && q) input.value = q;
    if (q.length < 2) return;
    fetch("/search-index.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setIndex(Array.isArray(d) ? d : []))
      .catch(() => setFailed(true));
  }, []);

  if (rawQ === null) return null;

  if (!rawQ) {
    return (
      <div className="text-[var(--muted)] text-sm space-y-2">
        <p>Search across Thailand&apos;s golf courses, driving ranges, and resorts.</p>
        <p>Try: <a href="/search?query=Bangkok" className="underline hover:text-[var(--fg)]">Bangkok</a> · <a href="/search?query=Phuket" className="underline hover:text-[var(--fg)]">Phuket</a> · <a href="/search?query=Alpine" className="underline hover:text-[var(--fg)]">Alpine</a></p>
      </div>
    );
  }
  if (rawQ.length < 2) return null;
  if (failed) {
    return <p className="text-sm text-[var(--muted)]">Search is unavailable right now. Please try again.</p>;
  }
  if (!index) return <p className="text-sm text-[var(--muted)]">Searching…</p>;

  const q = rawQ.toLowerCase();
  const results = index.filter((c) =>
    c.name.toLowerCase().includes(q) ||
    (c.district && c.district.toLowerCase().includes(q)) ||
    (c.city_label && c.city_label.toLowerCase().includes(q))
  ).slice(0, 60);

  if (results.length === 0) {
    return (
      <div className="p-8 text-center border border-[var(--border)] rounded-2xl text-[var(--muted)]">
        <p className="font-medium mb-1">No results for &ldquo;{rawQ}&rdquo;</p>
        <p className="text-sm">Try a shorter search term, course name, or district.</p>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-[var(--muted)] mb-4">{results.length} course{results.length !== 1 ? "s" : ""} found for &ldquo;{rawQ}&rdquo;</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {results.map((c) => (
          <li key={c.id}>
            <a href={`/course/${c.id}`} className="block p-4 border border-[var(--border)] rounded-xl hover:border-emerald-600 transition">
              <span className="font-semibold">{c.name}</span>
              <span className="block text-sm text-[var(--muted)]">
                {[c.district, c.city_label].filter(Boolean).join(", ")}
                {c.rating ? ` · ★${c.rating}` : ""}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
