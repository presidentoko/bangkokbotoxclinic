// 업종 중앙값 대비 재무 위치. 서버 컴포넌트 — JS 를 보내지 않는다.
// 데이터와 기준은 lib/industryFinance.ts 주석 참고.

import type { FinanceBenchmark, Metric } from "@/lib/industryFinance";

function fmtThb(v: number): string {
  if (v >= 1_000_000_000) return `฿${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `฿${(v / 1_000_000).toFixed(v >= 100_000_000 ? 0 : 1)}M`;
  if (v >= 1_000) return `฿${(v / 1_000).toFixed(0)}K`;
  return `฿${v.toFixed(0)}`;
}

function fmt(m: Metric, v: number): string {
  if (m.key === "margin") return `${v.toFixed(1)}%`;
  if (m.key === "age") return `${Math.round(v)} yrs`;
  return fmtThb(v);
}

function position(p: number): { text: string; cls: string } {
  if (p >= 100) return { text: "Highest in group", cls: "bg-emerald-100 text-emerald-900" };
  if (p >= 75) return { text: `Top ${Math.max(1, 100 - p)}%`, cls: "bg-emerald-100 text-emerald-900" };
  if (p >= 50) return { text: "Above median", cls: "bg-emerald-50 text-emerald-800" };
  if (p >= 25) return { text: "Below median", cls: "bg-stone-100 text-stone-700" };
  return { text: "Bottom quarter", cls: "bg-stone-100 text-stone-600" };
}

export function FinancialBenchmark({ b }: { b: FinanceBenchmark }) {
  return (
    <section className="bg-white border border-stone-200 rounded-2xl p-5">
      <div className="flex items-baseline justify-between mb-1 flex-wrap gap-2">
        <h3 className="text-base font-bold text-stone-900 font-display">
          Compared with the industry
        </h3>
        <span className="text-xs text-stone-500 font-mono-data">
          {b.label} · {b.peers} registry-matched companies
        </span>
      </div>
      <p className="text-xs text-stone-500 mb-4">
        From the latest DBD filing. Industry figures are medians of companies with an exact registry name match.
      </p>

      <div className="grid sm:grid-cols-2 gap-3">
        {b.metrics.map((m) => {
          const pos = position(m.percentile);
          return (
            <div key={m.key} className="border border-stone-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wide text-stone-500">{m.label}</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${pos.cls}`}>{pos.text}</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold text-stone-900 font-mono-data">{fmt(m, m.me)}</span>
                <span className="text-sm text-stone-500">
                  industry median <span className="font-mono-data text-stone-700">{fmt(m, m.median)}</span>
                </span>
              </div>
              <div className="mt-3 h-1.5 bg-stone-100 rounded-full relative" aria-hidden>
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-stone-400" />
                <div
                  className="absolute -top-1 w-3.5 h-3.5 rounded-full bg-teal-700 border-2 border-white shadow"
                  style={{ left: `calc(${Math.min(98, Math.max(2, m.percentile))}% - 7px)` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-stone-400 mt-1.5 font-mono-data">
                <span>lowest</span><span>median</span><span>highest</span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-stone-500 mt-4">
        Full industry table:{" "}
        <a href="/blog/thai-manufacturer-finances-by-industry-2026" className="underline hover:text-stone-900">
          Thai manufacturer finances by industry
        </a>
      </p>
    </section>
  );
}
