import type { Restaurant } from "@/lib/types";
import { platformFlag } from "@/lib/insights";
import Link from "next/link";

/** 식당 페이지 맨 위: 구글과 현지 평점이 유의하게 갈릴 때만 나온다. */
export function SplitBadge({ r }: { r: Restaurant }) {
  const x = platformFlag(r);
  if (!x) return null;
  const higher = x.gap > 0 ? "Google" : "Wongnai";
  return (
    <div className="mt-3 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-sm">
      <strong className="text-orange-700">Scores split:</strong>
      <span>
        Google {x.google.toFixed(1)}★ ({x.googleN.toLocaleString("en-US")}) vs Wongnai {x.local.toFixed(1)}★ (
        {x.localN.toLocaleString("en-US")}) — {higher} is {Math.abs(x.gap).toFixed(1)}★ higher.
      </span>
      <Link prefetch={false} href="/insights/google-vs-wongnai" className="underline text-orange-700">why?</Link>
    </div>
  );
}
