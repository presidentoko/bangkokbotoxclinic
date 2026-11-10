"use client";

import { useEffect, useState } from "react";
import type { PlanItem } from "@/lib/plan/store";
import { CATEGORY_COLORS } from "@/lib/plan/store";
import { localsScoreColor } from "@/lib/localsScoreColor";
import { placeHref } from "@/lib/placeIndexing";

// The shared plan lives entirely in the `d` query parameter (base64 JSON), so
// it is decoded in the browser: the page itself is a prerendered static file
// (Cloudflare static assets since 2026-11-08), which never sees the query.

function decodeBase64Utf8(d: string): string {
  let b64 = d.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function parsePlanItems(d: string): PlanItem[] {
  try {
    const data = JSON.parse(decodeBase64Utf8(d));
    if (!Array.isArray(data?.items)) return [];
    return data.items.filter(
      (it: unknown): it is PlanItem =>
        !!it && typeof it === "object" && (it as PlanItem).category in CATEGORY_COLORS
    );
  } catch {
    return [];
  }
}

export function SharedPlanView({ lang }: { lang: string }) {
  // null = not read yet (first paint, and the prerendered HTML).
  const [items, setItems] = useState<PlanItem[] | null>(null);

  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("d");
    const parsed = d ? parsePlanItems(d) : [];
    setItems(parsed);
    if (parsed.length > 0) {
      const names = parsed.slice(0, 4).map((it) => it.name).join(" → ");
      document.title = `Bangkok Day: ${names} — Thaigle`;
    }
  }, []);

  if (items === null) {
    return <div className="max-w-2xl mx-auto px-4 py-12 text-center text-sm text-[var(--muted)]">Loading plan…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <div className="text-4xl mb-3">📋</div>
        <h1 className="font-black text-xl mb-2">Plan not found</h1>
        <p className="text-sm text-[var(--muted)] mb-5">This plan link may be invalid or expired.</p>
        <a href="/activities" className="px-4 py-2.5 rounded-full bg-orange-500 text-white font-bold text-sm">
          Build your own →
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <span className="text-xs font-bold uppercase tracking-widest text-[var(--muted)] mb-1 block">Shared plan</span>
        <h1 className="text-2xl font-black mb-1">Bangkok Day — {items.length} stops</h1>
        <p className="text-sm text-[var(--muted)]">Verified by real reviews · No sponsored picks</p>
      </div>

      {/* Readonly timeline */}
      <div className="space-y-3 mb-8">
        {items.map((item, i) => {
          const colors = CATEGORY_COLORS[item.category];
          const scoreColor = localsScoreColor(item.localsScore);
          return (
            <div key={item.slug} className="flex gap-3 bg-white border border-[var(--border)] rounded-2xl p-4">
              <div className="text-xs font-black text-[var(--muted)] w-6 shrink-0 pt-0.5">{i + 1}</div>
              <div className="flex-1 min-w-0">
                <span
                  className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full mb-1"
                  style={{ background: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
                >
                  {item.category}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <a href={placeHref(lang, item.slug)} className="font-black text-sm hover:text-orange-700 truncate">
                    {item.name}
                  </a>
                  <span className="font-black text-sm shrink-0" style={{ color: scoreColor }}>
                    {item.localsScore}
                  </span>
                </div>
                {item.dataSays && (
                  <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">{item.dataSays}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Clone CTA */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200 text-center">
        <div className="font-black mb-1">Build your own plan</div>
        <p className="text-sm text-[var(--muted)] mb-3">Browse verified places, add to your timeline, optimize route.</p>
        <a
          href="/activities"
          className="inline-block px-5 py-2.5 rounded-full bg-orange-500 text-white font-bold text-sm hover:bg-orange-600 transition"
        >
          Start planning →
        </a>
      </div>
    </div>
  );
}
