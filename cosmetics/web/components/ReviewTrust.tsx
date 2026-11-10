import Link from "next/link";
import type { Product } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import { isPriceStale, priceAsOfLabel } from "@/lib/priceFreshness";
import { trustRows } from "@/lib/review-trust";

const TONE: Record<string, string> = {
  ok: "bg-emerald-400",
  note: "bg-amber-400",
  neutral: "bg-neutral-300",
};

/**
 * "Can I trust these stars?" — four plain facts about one product, each with
 * its source. Facts only: it never calls a review or a seller fake, because we
 * hold no review text to say so (see lib/review-trust.ts).
 */
export function ReviewTrust({ p, locale }: { p: Product; locale: Locale }) {
  const th = locale === "th";
  const rows = trustRows(p, {
    stale: isPriceStale(p),
    priceLabelTh: priceAsOfLabel(p, "th"),
    priceLabelEn: priceAsOfLabel(p, "en"),
  });
  if (!rows.length) return null;
  return (
    <section className="space-y-3" aria-labelledby="review-trust-h">
      <h2 id="review-trust-h" className="font-serif-display text-lg font-semibold text-neutral-800">
        {th ? "ดาวรีวิวนี้เชื่อได้แค่ไหน" : "How far can these stars be trusted"}
      </h2>
      <ul className="rounded-2xl border border-[#efe1db] bg-white px-5 py-4 shadow-sm shadow-rose-100 space-y-3">
        {rows.map((r) => (
          <li key={r.key} className="flex gap-3 text-sm leading-relaxed text-neutral-700">
            <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE[r.tone]}`} />
            <span>{th ? r.th : r.en}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-[#8a7a76]">
        <Link href={`/${locale}/review-trust`} className="underline decoration-dotted hover:text-rose-500">
          {th ? "ทำไมดาวอย่างเดียวไม่พอ และเรากรองอย่างไร" : "Why stars alone are not enough, and how we check"}
        </Link>
      </p>
    </section>
  );
}
